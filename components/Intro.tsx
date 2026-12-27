"use client";

import { useEffect, useRef, useState } from "react";
import { INGREDIENT_BOX, MILK_BOX, loadSheet, type Box } from "@/lib/atlas";
import { clamp, easeOut, easeOutQuint, seeded } from "@/lib/math";

/**
 * The first three and a half seconds. A drop of milk falls, breaks on a
 * chocolate square, and the splash throws the pieces past the camera before
 * the mark settles. It is drawn on its own 2D canvas from the supplied milk
 * and ingredient plates, so there is no video to wait for — and it is
 * skippable from the first frame.
 */
export default function Intro({ onDone, reduced }: { onDone: () => void; reduced: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [stamp, setStamp] = useState(false);
  const [gone, setGone] = useState(false);
  const finished = useRef(false);

  const finish = () => {
    if (finished.current) return;
    finished.current = true;
    setGone(true);
    window.setTimeout(onDone, 420);
  };

  useEffect(() => {
    if (reduced) {
      finished.current = true;
      onDone();
      return;
    }
    let raf = 0;
    let stop = false;
    const cv = canvas.current;
    if (!cv) return;
    const ctx = cv.getContext("2d");
    if (!ctx) {
      finish();
      return;
    }

    const size = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      cv.width = Math.floor(window.innerWidth * dpr);
      cv.height = Math.floor(window.innerHeight * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    size();
    window.addEventListener("resize", size);

    const rnd = seeded(0x0ca0);
    const flyers = Array.from({ length: 16 }, () => ({
      a: rnd() * Math.PI * 2,
      r: 0.1 + rnd() * 0.5,
      s: 0.4 + rnd() * 0.9,
      spin: (rnd() - 0.5) * 5,
      kind: rnd(),
      delay: rnd() * 0.26,
    }));

    let milkImg: HTMLImageElement | null = null;
    let ingImg: HTMLImageElement | null = null;
    const failsafe = window.setTimeout(finish, 9000);
    let t0 = 0;

    const draw = (now: number) => {
      if (stop) return;
      if (!t0) t0 = now;
      const t = (now - t0) / 1000;
      const w = window.innerWidth;
      const h = window.innerHeight;
      ctx.clearRect(0, 0, w, h);

      const cx = w / 2;
      const cy = h * 0.54;

      // 0.0 - 1.2 : the drop appears and falls.
      const fall = clamp((t - 0.55) / 0.68);
      const dropY = h * 0.1 + (cy - h * 0.1) * easeOutQuint(fall) * (fall < 1 ? 1 : 1);
      const dropAlive = t < 1.26;
      const impact = clamp((t - 1.2) / 0.82);
      const burst = clamp((t - 1.86) / 0.95);
      const clear = clamp((t - 2.75) / 0.6);

      // The chocolate square the drop lands on.
      if (ingImg) {
        const sq = INGREDIENT_BOX.chocolate as Box;
        const base = Math.min(w, h) * 0.17;
        const pop = 1 + Math.sin(clamp(impact * 3) * Math.PI) * 0.16;
        const sz = base * pop * (1 + burst * 2.6);
        ctx.save();
        ctx.globalAlpha = clamp(t / 0.5) * (1 - clamp((burst - 0.4) / 0.6)) * (1 - clear * 0.9);
        ctx.translate(cx, cy + burst * h * 0.12);
        ctx.rotate(-0.12 + burst * 0.5);
        ctx.drawImage(ingImg, sq[0], sq[1], sq[2], sq[3], -sz / 2, -sz / 2, sz, sz);
        ctx.restore();
      }

      // The falling drop: a bright bead with a soft glow.
      if (dropAlive && t > 0.08) {
        const a = clamp(t / 0.45) * (1 - clamp((t - 1.08) / 0.2));
        const r = Math.min(w, h) * (0.016 + 0.006 * Math.sin(t * 9));
        const g = ctx.createRadialGradient(cx, dropY, 0, cx, dropY, r * 5);
        g.addColorStop(0, `rgba(255,253,248,${0.95 * a})`);
        g.addColorStop(0.3, `rgba(255,250,240,${0.35 * a})`);
        g.addColorStop(1, "rgba(255,250,240,0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cx, dropY, r * 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = `rgba(255,253,248,${a})`;
        ctx.beginPath();
        ctx.ellipse(cx, dropY, r * 0.72, r * (1 + fall * 0.55), 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // 1.2 - 2.0 : the splash, straight off the supplied milk plate.
      if (milkImg && impact > 0) {
        const k = easeOut(impact);
        const sw = Math.max(w, h) * (0.5 + k * 1.5);
        const sh = (sw * MILK_BOX[3]) / MILK_BOX[2];
        ctx.save();
        ctx.globalCompositeOperation = "screen";
        ctx.globalAlpha = Math.sin(clamp(impact * 1.12) * Math.PI) * 0.95 * (1 - clear);
        ctx.translate(cx, cy);
        ctx.rotate(-0.3 + k * 0.35);
        ctx.drawImage(milkImg, -sw / 2, -sh / 2, sw, sh);
        ctx.restore();
      }

      // 2.0 - 2.8 : chunks, crumbs and droplets past the camera.
      if (ingImg && burst > 0) {
        const names: Box[] = [
          INGREDIENT_BOX.broken as Box,
          INGREDIENT_BOX.chocolate as Box,
          INGREDIENT_BOX.shavings as Box,
        ];
        for (const f of flyers) {
          const s = clamp((burst - f.delay) / (1 - f.delay));
          if (s <= 0) continue;
          const d = easeOut(s) * Math.max(w, h) * (0.55 + f.r);
          const x = cx + Math.cos(f.a) * d;
          const y = cy + Math.sin(f.a) * d * 0.8;
          const sz = Math.min(w, h) * 0.1 * f.s * (0.3 + s * 2.4);
          const box = names[Math.floor(f.kind * names.length) % names.length];
          ctx.save();
          ctx.globalAlpha = Math.sin(Math.PI * clamp(s * 1.05)) * 0.95;
          ctx.translate(x, y);
          ctx.rotate(f.spin * s);
          ctx.drawImage(ingImg, box[0], box[1], box[2], box[3], -sz / 2, -sz / 2, sz, sz);
          ctx.restore();
        }
      }

      if (t > 2.72 && !stamp) setStamp(true);
      if (t > 3.55) {
        finish();
        return;
      }
      raf = requestAnimationFrame(draw);
    };

    Promise.all([loadSheet("milk"), loadSheet("ingredients")])
      .then(([m, i]) => {
        milkImg = m;
        ingImg = i;
      })
      .catch(() => undefined)
      .finally(() => {
        if (!stop) raf = requestAnimationFrame(draw);
      });

    return () => {
      stop = true;
      cancelAnimationFrame(raf);
      window.clearTimeout(failsafe);
      window.removeEventListener("resize", size);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduced]);

  if (reduced) return null;

  return (
    <div className={`intro${gone ? " gone" : ""}`} aria-hidden={gone}>
      <canvas ref={canvas} />
      <div className={`intro-stamp${stamp ? " on" : ""}`}>
        <span className="stamp-mark">
          <svg viewBox="0 0 48 48" fill="none" aria-hidden>
            <path
              d="M24 7c3.4 5.6 9 8.2 9 15.2C33 29.3 29 34 24 34s-9-4.7-9-11.8C15 15.2 20.6 12.6 24 7Z"
              fill="currentColor"
            />
            <path d="M12 38c4 2.6 8 3.9 12 3.9S32 40.6 36 38" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
          </svg>
        </span>
        <span className="stamp-word">A World of Dairy Milk</span>
        <span className="stamp-sub">An independent concept</span>
      </div>
      <button className="skip" onClick={finish} type="button">
        Skip intro
      </button>
    </div>
  );
}
