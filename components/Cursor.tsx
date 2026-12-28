"use client";

import { useEffect, useRef } from "react";

/** A small creamy dot on fine pointers only. Never replaces focus states. */
export default function Cursor({ label }: { label: string | null }) {
  const el = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = el.current;
    if (!node) return;
    let x = window.innerWidth / 2;
    let y = window.innerHeight / 2;
    let cx = x;
    let cy = y;
    let raf = 0;
    const move = (e: PointerEvent) => {
      node.style.opacity = "1";
      x = e.clientX;
      y = e.clientY;
      if (!raf) raf = requestAnimationFrame(tick);
    };
    const tick = () => {
      cx += (x - cx) * 0.24;
      cy += (y - cy) * 0.24;
      node.style.transform = `translate(${cx}px, ${cy}px) translate(-50%, -50%)`;
      raf = Math.abs(x - cx) + Math.abs(y - cy) > 0.4 ? requestAnimationFrame(tick) : 0;
    };
    window.addEventListener("pointermove", move, { passive: true });
    return () => {
      window.removeEventListener("pointermove", move);
      cancelAnimationFrame(raf);
    };
  }, []);
  return (
    <div className={`cursor${label ? " big" : ""}`} ref={el} aria-hidden>
      <span>{label}</span>
    </div>
  );
}
