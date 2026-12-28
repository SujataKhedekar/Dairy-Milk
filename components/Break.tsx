"use client";

/**
 * The chocolate break. The slab itself is WebGL; this section owns the hit
 * area that feeds the raycaster and the copy that sits over it. Scrolling past
 * without touching anything is a perfectly good way through.
 */
export default function Break({
  secRef,
  boxRef,
  hitRef,
}: {
  secRef: React.RefObject<HTMLElement | null>;
  boxRef: React.RefObject<HTMLDivElement | null>;
  hitRef: React.RefObject<HTMLDivElement | null>;
}) {
  return (
    <section id="break" ref={secRef as React.RefObject<HTMLElement>} className="pin-sec" style={{ height: "160svh" }} aria-label="Break a piece">
      <div className="pin">
        <div className="spot" aria-hidden style={{ opacity: 0.4 }} />
        <div
          className="anchor-box"
          ref={boxRef}
          style={{ left: "var(--bar-x, 66%)", top: "var(--bar-y, 55%)", width: "min(70vw, 940px)", aspectRatio: "986 / 289", transform: "translate(-50%,-50%)" }}
        />
        <div ref={hitRef} style={{ position: "absolute", inset: 0 }} />
        <h2 className="sr-only">Go on, break a piece</h2>
      </div>
    </section>
  );
}
