"use client";

import { PRODUCTS } from "@/data/products";

export const UNWRAP_STAGES = [
  {
    num: "Stage 01",
    head: ["That familiar", "purple."],
    cap: "Foil, folds and a crimp at each end. You know it before you read it.",
  },
  {
    num: "Stage 02",
    head: ["Turn it", "around."],
    cap: "Plain purple on the back. Everything worth knowing is on the panel.",
  },
  {
    num: "Stage 03",
    head: ["Let's unwrap", "something special."],
    cap: "The seal gives, the foil folds back, and the bar underneath catches the light.",
  },
  {
    num: "Stage 04",
    head: ["Six by three,", "bevelled."],
    cap: "Eighteen chunks, each one moulded with the same soft swirl.",
  },
];

const icons = [
  "M12 3c2.5 4 6 5.6 6 10a6 6 0 1 1-12 0c0-4.4 3.5-6 6-10Z",
  "M4 12h16M4 7h16M4 17h16",
  "M12 20s-7-4.4-7-9a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 4.6-7 9-7 9Z",
  "M13 2 5 13h5l-1 9 8-11h-5l1-9Z",
];

/**
 * Four acts, pinned. Nothing here is scrubbed by React — the section only
 * supplies the box the 3D bar flies to and the copy that fades between acts.
 */
export default function Unwrap({
  secRef,
  boxRef,
}: {
  secRef: React.RefObject<HTMLElement | null>;
  boxRef: React.RefObject<HTMLDivElement | null>;
}) {
  return (
    <section id="unwrap" ref={secRef as React.RefObject<HTMLElement>} className="pin-sec" style={{ height: "380vh" }} aria-label="Scroll to unwrap">
      <div className="pin">
        <div className="spot" aria-hidden />
        {/* The 3D bar is drawn into this box's rectangle. */}
        <div className="anchor-box" ref={boxRef} style={{ left: "var(--bar-x, 62%)", top: "var(--bar-y, 50%)", width: "min(52vw, 620px)", aspectRatio: "986 / 289", transform: "translate(-50%,-50%)" }} />
        <h2 className="sr-only">Let&apos;s unwrap something special</h2>
        <ul className="sr-only">
          {UNWRAP_STAGES.map((s) => (
            <li key={s.num}>
              {s.num}: {s.head.join(" ")} {s.cap}
            </li>
          ))}
        </ul>
        <p className="sr-only">
          {PRODUCTS.map((p) => `${p.name}, ${p.size}. ${p.makeup}`).join(" ")}
        </p>
      </div>
    </section>
  );
}

export { icons as stageIcons };
