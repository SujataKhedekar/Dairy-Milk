"use client";

import { useEffect, useRef, useState } from "react";
import { PRODUCTS, byId, type FlavourId } from "@/data/products";
import { useExperience } from "./ctx";

/** The brand droplet, reused as the card's wax seal. */
const Mark = () => (
  <svg viewBox="0 0 48 48" fill="none" aria-hidden>
    <path d="M24 9c3 5 8 7.2 8 13.2A8 8 0 0 1 16 22.2C16 16.2 21 14 24 9Z" fill="var(--flav-deep)" />
    <path d="M14 36c3.4 2.2 6.8 3.3 10 3.3s6.6-1.1 10-3.3" stroke="var(--flav-deep)" strokeWidth="3" strokeLinecap="round" />
  </svg>
);

/** Openers, so nobody has to face an empty box. */
const PICKS = [
  { tag: "Thank you", text: "Thank you for everything." },
  { tag: "Birthday", text: "Happy birthday — have the whole bar." },
  { tag: "Thinking of you", text: "Thinking of you today." },
  { tag: "Just because", text: "No reason. Just because it is you." },
];

const DEFAULT_MESSAGE = "A little chocolate moment for you.";

/** The seal and the foil rule, drawn the same way on screen and on canvas. */
const SEAL_R = 64;

/* The card's foot on the 750px canvas: the two lines (26px and 19px of type at
   a 1.5 line box, 9px apart) and the 8% margin below them. .greet-card lays out
   the same two rows, so the message gets the same middle. */
const FOOT_H = 26 * 1.5 + 9 + 19 * 1.5;
const BOTTOM_H = 750 * 0.08;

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
  const message = note.trim() || DEFAULT_MESSAGE;
  const to = name.trim();
  // The canvas steps the message down as it lengthens; the preview has to step
  // with it, so both read one number: cqw of the card, x12 on the 1200px canvas.
  const gmCqw = message.length > 70 ? 4.5 : message.length > 42 ? 5.33 : 6.17;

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

  // The card tilts towards the pointer and catches a highlight where it is.
  // Coarse pointers get none of this: a tap would tilt the card and leave it.
  useEffect(() => {
    const el = card.current;
    if (!el || reduced) return;
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)");
    if (!fine.matches) return;
    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width;
      const y = (e.clientY - r.top) / r.height;
      el.classList.add("tilting");
      el.style.setProperty("--rx", `${(0.5 - y) * 9}`);
      el.style.setProperty("--ry", `${(x - 0.5) * 11}`);
      el.style.setProperty("--mx", `${x * 100}%`);
      el.style.setProperty("--my", `${y * 100}%`);
    };
    const rest = () => {
      el.classList.remove("tilting");
      el.style.setProperty("--rx", "0");
      el.style.setProperty("--ry", "0");
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerleave", rest);
    return () => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerleave", rest);
    };
  }, [reduced]);

  /**
   * Draws the card the page is showing: same gradient, foil rule, chunk
   * emboss, seal and type, so the file is what the preview promised.
   */
  const render = async () => {
    // The display face is loaded by the page; without this the first card out
    // can fall back to a system serif.
    await document.fonts.ready.catch(() => {});
    const W = 1200;
    const H = 750;
    const R = 34;
    const body = card.current?.querySelector<HTMLElement>(".gm");
    const disp = body ? getComputedStyle(body).fontFamily : "ui-serif, Georgia, serif";
    const sans = getComputedStyle(document.body).fontFamily;

    const cv = document.createElement("canvas");
    cv.width = W;
    cv.height = H;
    const c = cv.getContext("2d")!;

    // Rounded, like the card on screen; the corners stay transparent.
    c.save();
    c.beginPath();
    c.roundRect(0, 0, W, H, R);
    c.clip();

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

    // The chunk emboss: five by three, which comes out square on a 1.6:1 card,
    // kept inside the foil rule and weighted to the foot, where it reads as the
    // surface of a bar instead of a grid.
    const cols = 5;
    const rows = 3;
    const groove = (d: number, w: number, rgb: string, alpha: number) => {
      // Mirrors the mask on .gcard-chunks: nothing above 63%, half strength at
      // 82%, and never quite full even at the foot.
      const fade = c.createLinearGradient(0, H * 0.63, 0, H);
      fade.addColorStop(0, `rgba(${rgb},0)`);
      fade.addColorStop(0.5, `rgba(${rgb},0.5)`);
      fade.addColorStop(1, `rgba(${rgb},0.85)`);
      c.save();
      c.beginPath();
      c.roundRect(34, 34, W - 68, H - 68, 18);
      c.clip();
      c.beginPath();
      for (let i = 1; i < cols; i++) c.rect(Math.round((W / cols) * i) + d, 0, w, H);
      for (let i = 1; i < rows; i++) c.rect(0, Math.round((H / rows) * i) + d, W, w);
      c.clip();
      c.globalAlpha = alpha;
      c.fillStyle = fade;
      c.fillRect(0, 0, W, H);
      c.restore();
    };
    // Dark channel, lit edge, then the shoulder the CSS gradient falls away
    // over: three passes, because a canvas rect has no soft side.
    groove(0, 3, "0,0,0", 0.34);
    groove(3, 2, "255,255,255", 0.13);
    groove(5, 4, "255,255,255", 0.05);

    // Foil rule and its two corner marks.
    c.strokeStyle = "rgba(231,191,104,.55)";
    c.lineWidth = 3;
    c.beginPath();
    c.roundRect(34, 34, W - 68, H - 68, 18);
    c.stroke();
    c.fillStyle = "rgba(231,191,104,.85)";
    for (const [x, y] of [[34, 34], [W - 34, 34]]) {
      c.save();
      c.translate(x, y);
      c.rotate(Math.PI / 4);
      c.fillRect(-5, -5, 10, 10);
      c.restore();
    }

    c.textAlign = "center";
    c.fillStyle = "#E7BF68";
    c.font = `600 24px ${sans}`;
    c.letterSpacing = "6px";
    c.fillText(to ? `FOR ${to.toUpperCase()}` : "FOR SOMEONE GOOD", W / 2, 180);
    c.letterSpacing = "0px";

    c.fillStyle = "#FFFDF8";
    const size = Math.round(gmCqw * 12);
    c.font = `800 ${size}px ${disp}`;
    const words = message.split(/\s+/);
    const lines: string[] = [];
    let line = "";
    for (const w of words) {
      const test = line ? `${line} ${w}` : w;
      if (c.measureText(test).width > W - 260 && line) {
        lines.push(line);
        line = w;
      } else line = test;
    }
    if (line) lines.push(line);
    // Centred in the same middle row the card gives it: under the 24% eyebrow
    // row, over the foot lines and the bottom margin.
    const shown = lines.slice(0, 4);
    const lineH = size * 1.04;
    const top = H * 0.24 + (H * 0.76 - FOOT_H - BOTTOM_H - shown.length * lineH) / 2;
    shown.forEach((l, i) => c.fillText(l, W / 2, top + i * lineH + size * 0.78));

    c.fillStyle = "rgba(255,253,248,.82)";
    c.font = `500 26px ${sans}`;
    c.fillText(`${p.name} · their kind of chocolate`, W / 2, H - 112);
    c.fillStyle = "rgba(255,253,248,.5)";
    c.font = `500 19px ${sans}`;
    c.fillText("An independent Cadbury Dairy Milk concept", W / 2, H - 70);

    // The seal, pressed into the lower right.
    const cx = W - 128;
    const cy = H - 128;
    c.save();
    c.translate(cx, cy);
    c.rotate((-8 * Math.PI) / 180);
    const metal = c.createRadialGradient(-SEAL_R * 0.3, -SEAL_R * 0.4, 2, 0, 0, SEAL_R);
    metal.addColorStop(0, "#F6DCA2");
    metal.addColorStop(0.52, "#E7BF68");
    metal.addColorStop(1, "#B98C3C");
    c.beginPath();
    c.arc(0, 0, SEAL_R, 0, Math.PI * 2);
    c.fillStyle = metal;
    c.fill();
    c.lineWidth = 2;
    c.strokeStyle = "rgba(255,255,255,.35)";
    c.stroke();
    const mark = new Path2D("M24 9c3 5 8 7.2 8 13.2A8 8 0 0 1 16 22.2C16 16.2 21 14 24 9Z");
    const smile = new Path2D("M14 36c3.4 2.2 6.8 3.3 10 3.3s6.6-1.1 10-3.3");
    const s = (SEAL_R * 1.4) / 48;
    c.translate((-48 * s) / 2, (-48 * s) / 2);
    c.scale(s, s);
    c.fillStyle = p.deep;
    c.fill(mark);
    c.strokeStyle = p.deep;
    c.lineWidth = 3;
    c.lineCap = "round";
    c.stroke(smile);
    c.restore();

    c.restore();
    return cv;
  };

  const download = async () => {
    const cv = await render();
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
    const cv = await render();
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
        void download();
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
            Joy is better
            <br />
            <em>shared.</em>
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
              <textarea id="g-note" value={note} rows={2} maxLength={120} onChange={(e) => setNote(e.target.value)} placeholder={DEFAULT_MESSAGE} />
              <div className="picks" role="group" aria-label="Message starters">
                {PICKS.map((x) => (
                  <button
                    key={x.tag}
                    className="pick"
                    type="button"
                    aria-pressed={note.trim() === x.text}
                    onClick={() => setNote(note.trim() === x.text ? "" : x.text)}
                  >
                    {x.tag}
                  </button>
                ))}
              </div>
            </div>

            <fieldset className="field swatch-field">
              <legend>Their favourite</legend>
              <div className="swatch-row">
                {PRODUCTS.map((x) => (
                  <label
                    key={x.id}
                    className="swatch"
                    style={{ ["--sw" as string]: x.bg, ["--sw-deep" as string]: x.deep, ["--sw-accent" as string]: x.accent }}
                  >
                    <input
                      type="radio"
                      name="g-flav"
                      value={x.id}
                      checked={flav === x.id}
                      onChange={() => setFlav(x.id)}
                    />
                    <span className="swatch-dot" aria-hidden />
                    <span>{x.display.join(" ")}</span>
                  </label>
                ))}
              </div>
            </fieldset>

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

        <div className="greet-stage">
          <div
            className="greet-card"
            ref={card}
            style={{
              ["--flav" as string]: p.bg,
              ["--flav-deep" as string]: p.deep,
              ["--accent" as string]: p.accent,
              ["--card-bg" as string]: p.bg,
              ["--card-deep" as string]: p.deep,
              ["--card-accent" as string]: p.accent,
            }}
          >
            <div className="gcard-chunks" aria-hidden />
            <div className="gcard-foil" aria-hidden />
            <span className="gn">{to ? `For ${to}` : "For someone good"}</span>
            <span className="gm" style={{ fontSize: `max(20px, ${gmCqw}cqw)` }}>
              {message}
            </span>
            <span className="gcard-foot">
              <span className="gf">
                {p.name}
                <i> · their kind of chocolate</i>
              </span>
              <span className="gsig">An independent Cadbury Dairy Milk concept</span>
            </span>
            <span className="gcard-seal" aria-hidden>
              <Mark />
            </span>
            <div className="gcard-sheen" aria-hidden />
          </div>
          <p className="greet-hint">Drawn on your device. This is the card that downloads.</p>
        </div>
      </div>
    </section>
  );
}
