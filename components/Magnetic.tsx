"use client";

import { useEffect } from "react";

/**
 * Restrained magnetism on the primary calls to action: the button leans a few
 * pixels towards the pointer and springs back. Fine pointers only, and off
 * entirely under reduced motion.
 */
export default function useMagnetic(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    const targets = () => [...document.querySelectorAll<HTMLElement>("[data-magnetic]")];
    let raf = 0;
    const state = new Map<HTMLElement, { x: number; y: number; tx: number; ty: number }>();

    const move = (e: PointerEvent) => {
      for (const el of targets()) {
        const r = el.getBoundingClientRect();
        const cx = r.left + r.width / 2;
        const cy = r.top + r.height / 2;
        const d = Math.hypot(e.clientX - cx, e.clientY - cy);
        const reach = Math.max(r.width, r.height) * 0.9;
        const pull = d < reach ? 1 - d / reach : 0;
        const s = state.get(el) ?? { x: 0, y: 0, tx: 0, ty: 0 };
        s.tx = (e.clientX - cx) * 0.26 * pull;
        s.ty = (e.clientY - cy) * 0.34 * pull;
        state.set(el, s);
      }
      if (!raf) raf = requestAnimationFrame(tick);
    };
    const tick = () => {
      let busy = false;
      state.forEach((s, el) => {
        s.x += (s.tx - s.x) * 0.18;
        s.y += (s.ty - s.y) * 0.18;
        if (Math.abs(s.tx - s.x) + Math.abs(s.ty - s.y) > 0.1) busy = true;
        el.style.translate = `${s.x.toFixed(2)}px ${s.y.toFixed(2)}px`;
      });
      raf = busy ? requestAnimationFrame(tick) : 0;
    };
    window.addEventListener("pointermove", move, { passive: true });
    return () => {
      window.removeEventListener("pointermove", move);
      cancelAnimationFrame(raf);
      state.forEach((_, el) => (el.style.translate = ""));
    };
  }, [enabled]);
}
