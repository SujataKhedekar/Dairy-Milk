"use client";

import { useEffect, useRef, useState } from "react";
import { PRODUCTS, byId, type FlavourId } from "@/data/products";
import { useExperience } from "./ctx";

/**
 * A chocolate greeting, drawn locally on a canvas. Nothing is uploaded, and
 * the shareable link carries only the flavour — never the message.
 */
export default function ShareJoy() {
  const { active, reduced, cursorLabel } = useExperience();
  const [name, setName] = useState("");
  const [note, setNote] = useState("");
  const [flav, setFlav] = useState<FlavourId>(PRODUCTS[active].id);
  const [status, setStatus] = useState("");
  const sqA = useRef<HTMLDivElement>(null);
  const sqB = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLDivElement>(null);

  const p = byId(flav);
  const message = note.trim() || "A little chocolate moment for you.";
  const to = name.trim();

  // The two squares drift together as the pointer crosses them.
  useEffect(() => {
    const el = field.current;
    if (!el || reduced) return;
    let raf = 0;
    let tx = 0;
    let cur = 0;
    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5;
      const y = (e.clientY - r.top) / r.height - 0.5;
      const near = Math.max(0, 1 - Math.hypot(x, y) * 2.1);
      tx = near;
      if (!raf) raf = requestAnimationFrame(tick);
      if (sqA.current) sqA.current.style.setProperty("--ty", `${y * 18}px`);
      if (sqB.current) sqB.current.style.setProperty("--ty", `${-y * 18}px`);
    };
    const tick = () => {
      cur += (tx - cur) * 0.12;
      const gap = 1 - cur * 0.62;
      if (sqA.current) sqA.current.style.transform = `translate(calc(-50% - ${gap * 70}px), calc(-50% + var(--ty, 0px))) rotate(${-6 * gap}deg)`;
      if (sqB.current) sqB.current.style.transform = `translate(calc(-50% + ${gap * 70}px), calc(-50% + var(--ty, 0px))) rotate(${6 * gap}deg)`;
      raf = Math.abs(tx - cur) > 0.001 ? requestAnimationFrame(tick) : 0;
    };
    tick();
    el.addEventListener("pointermove", move);
    return () => {
      el.removeEventListener("pointermove", move);
      cancelAnimationFrame(raf);
    };
  }, [reduced]);

  const render = () => {
    const W = 1200;
    const H = 750;
    const cv = document.createElement("canvas");
    cv.width = W;
    cv.height = H;
    const c = cv.getContext("2d")!;
    const g = c.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, p.bg);
    g.addColorStop(1, p.deep);
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);
    const halo = c.createRadialGradient(W * 0.5, H * 0.42, 0, W * 0.5, H * 0.42, W * 0.6);
    halo.addColorStop(0, `${p.accent}55`);
    halo.addColorStop(1, "rgba(0,0,0,0)");
    c.fillStyle = halo;
    c.fillRect(0, 0, W, H);
    c.strokeStyle = "rgba(231,191,104,.55)";
    c.lineWidth = 3;
    c.strokeRect(34, 34, W - 68, H - 68);

    c.textAlign = "center";
    c.fillStyle = "#E7BF68";
    c.font = "600 24px ui-sans-serif, system-ui, sans-serif";
    c.letterSpacing = "8px";
    c.fillText(to ? `FOR ${to.toUpperCase()}` : "FOR SOMEONE GOOD", W / 2, 180);
    c.letterSpacing = "0px";

    c.fillStyle = "#FFFDF8";
    const size = message.length > 70 ? 54 : message.length > 42 ? 64 : 74;
    c.font = `800 ${size}px ui-sans-serif, system-ui, sans-serif`;
    const words = message.split(/\s+/);
    const lines: string[] = [];
    let line = "";
    for (const w of words) {
      const test = line ? `${line} ${w}` : w;
      if (c.measureText(test).width > W - 220 && line) {
        lines.push(line);
        line = w;
      } else line = test;
    }
    if (line) lines.push(line);
    lines.slice(0, 4).forEach((l, i) => c.fillText(l, W / 2, 300 + i * (size + 12)));

    c.fillStyle = "rgba(255,253,248,.82)";
    c.font = "500 26px ui-sans-serif, system-ui, sans-serif";
    c.fillText(`${p.name} · their kind of chocolate`, W / 2, H - 112);
    c.fillStyle = "rgba(255,253,248,.5)";
    c.font = "500 19px ui-sans-serif, system-ui, sans-serif";
    c.fillText("An independent Cadbury Dairy Milk concept", W / 2, H - 70);
    return cv;
  };

  const download = () => {
    const cv = render();
    cv.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `a-little-chocolate-moment${to ? `-for-${to.toLowerCase().replace(/\W+/g, "-")}` : ""}.png`;
      // Some browsers ignore a click on an anchor that is not in the document.
      a.style.display = "none";
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 2000);
      setStatus("Greeting downloaded.");
    }, "image/png");
  };

  const share = async () => {
    const cv = render();
    cv.toBlob(async (blob) => {
      if (!blob) return;
      const file = new File([blob], "chocolate-moment.png", { type: "image/png" });
      const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
      if (nav.share && nav.canShare?.({ files: [file] })) {
        try {
          await nav.share({ files: [file], title: "A little chocolate moment" });
          setStatus("Shared.");
        } catch {
          setStatus("Sharing cancelled.");
        }
      } else {
        download();
      }
    }, "image/png");
  };

  const copyLink = async () => {
    // Only the flavour travels in the link; the message stays on this device.
    const url = `${location.origin}${location.pathname}?flavour=${flav}#share`;
    try {
      await navigator.clipboard.writeText(url);
      setStatus("Link copied. Your message stays on this device.");
    } catch {
      setStatus(url);
    }
  };

  return (
    <section id="share" aria-labelledby="share-h">
      <div className="share-wrap">
        <div>
          <div className="two-squares" ref={field} aria-hidden>
            <div className="sq" ref={sqA} style={{ left: "50%" }} />
            <div className="sq" ref={sqB} style={{ left: "50%" }} />
          </div>
          <h2 className="sec-head disp" id="share-h" style={{ fontSize: "clamp(36px, calc(72 * var(--w)), 82px)" }}>
            Some chocolate
            <br />
            is meant to be shared.
          </h2>
          <p className="sec-lede" style={{ opacity: 0.85 }}>
            Make a little chocolate greeting and send it to someone. It is drawn here on your
            own device — nothing is uploaded.
          </p>

          <div className="greet-form">
            <div className="field">
              <label htmlFor="g-name">Who is it for</label>
              <input id="g-name" value={name} maxLength={24} onChange={(e) => setName(e.target.value)} placeholder="Their first name" />
            </div>
            <div className="field">
              <label htmlFor="g-note">Your message</label>
              <textarea id="g-note" value={note} rows={2} maxLength={120} onChange={(e) => setNote(e.target.value)} placeholder="A little chocolate moment for you." />
            </div>
            <div className="field">
              <label htmlFor="g-flav">Their favourite</label>
              <select id="g-flav" value={flav} onChange={(e) => setFlav(e.target.value as FlavourId)}>
                {PRODUCTS.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="greet-actions">
              <button className="btn" type="button" onClick={download} onMouseEnter={() => cursorLabel("Share")} onMouseLeave={() => cursorLabel(null)}>
                Download greeting
              </button>
              <button className="btn ghost" type="button" onClick={share}>
                Share
              </button>
              <button className="btn ghost" type="button" onClick={copyLink}>
                Copy link
              </button>
            </div>
            <p role="status" aria-live="polite" style={{ fontSize: 13, opacity: 0.8, minHeight: "1.3em", margin: 0 }}>
              {status}
            </p>
          </div>
        </div>

        <div className="greet-card" ref={card} style={{ ["--flav" as string]: p.bg, ["--flav-deep" as string]: p.deep }}>
          <span className="gn">{to ? `For ${to}` : "For someone good"}</span>
          <span className="gm">{message}</span>
          <span className="gf">{p.name}</span>
        </div>
      </div>
    </section>
  );
}
