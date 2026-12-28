"use client";

import { MILK_BOX, cssCrop } from "@/lib/atlas";

/**
 * Milk and ingredients. The ribbon and the ingredient wave are WebGL; the
 * washes here are the supplied milk plate, used as the transition overlay the
 * asset kit intends it for.
 */
export default function MilkSection({
  secRef,
  boxRef,
  washRef,
}: {
  secRef: React.RefObject<HTMLElement | null>;
  boxRef: React.RefObject<HTMLDivElement | null>;
  washRef: React.RefObject<HTMLDivElement | null>;
}) {
  return (
    <section id="milk" ref={secRef as React.RefObject<HTMLElement>} className="pin-sec" style={{ height: "255svh" }} aria-label="Every little delicious detail">
      <div className="pin">
        <div
          className="milk-wash"
          ref={washRef}
          aria-hidden
          style={{ ...cssCrop(MILK_BOX, "milk"), backgroundSize: "cover" }}
        />
        <div className="spot" aria-hidden style={{ opacity: 0.55 }} />
        <div
          className="anchor-box"
          ref={boxRef}
          style={{ left: "var(--bar-x, 58%)", top: "var(--bar-y, 54%)", width: "min(58vw, 730px)", aspectRatio: "986 / 289", transform: "translate(-50%,-50%)" }}
        />
        <h2 className="sr-only">Every little delicious detail</h2>
      </div>
    </section>
  );
}
