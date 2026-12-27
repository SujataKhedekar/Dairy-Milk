"use client";

import { useEffect, useRef, useState } from "react";
import { PRODUCTS } from "@/data/products";
import { useExperience } from "./ctx";

const Arrow = ({ back = false }: { back?: boolean }) => (
  <svg viewBox="0 0 24 24" fill="none" aria-hidden style={{ transform: back ? "scaleX(-1)" : undefined }}>
    <path d="M4 12h15M13 6l6 6-6 6" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/**
 * The hero. The headline deliberately sits *under* the WebGL canvas so the
 * chocolate passes in front of the words, and the whole arc is a hit area:
 * drag it, flick it, tap a neighbouring bar, or use the arrow keys.
 */
export default function Hero({
  heroRef,
  arcRef,
  revealRef,
  entered,
}: {
  heroRef: React.RefObject<HTMLElement | null>;
  arcRef: React.RefObject<HTMLDivElement | null>;
  revealRef: React.RefObject<HTMLDivElement | null>;
  entered: boolean;
}) {
  const { active, goTo, step, autoplay, setAutoplay, cursorLabel } = useExperience();
  const p = PRODUCTS[active];
  const [shown, setShown] = useState(active);
  const [dir, setDir] = useState(1);
  const prev = useRef(active);

  useEffect(() => {
    if (prev.current === active) return;
    const d = active - prev.current;
    setDir(d === -4 ? 1 : d === 4 ? -1 : d > 0 ? 1 : -1);
    prev.current = active;
    setShown(active);
  }, [active]);

  const headline = PRODUCTS[shown];
  let n = 0;

  return (
    <section
      id="hero"
      ref={heroRef as React.RefObject<HTMLElement>}
      className={`hero${entered ? " in" : ""}`}
      aria-label="Dairy Milk flavours"
    >
      <div className="reveal" ref={revealRef} aria-hidden />
      <div className="hero-glow" aria-hidden />
      <div className="hero-vignette" aria-hidden />

      <h1 className="hero-title disp" aria-live="polite" key={shown}>
        <span className="sr-only">{headline.name}</span>
        {headline.display.map((word, wi) => (
          <span className="ln" key={wi} aria-hidden>
            {[...word].map((ch, ci) => {
              const i = n++;
              return (
                <span
                  className="ltr"
                  key={ci}
                  style={{
                    animation: `ltrIn .62s var(--rise) both`,
                    animationDelay: `${i * 0.026}s`,
                    ["--d" as string]: dir > 0 ? "110%" : "-110%",
                  }}
                >
                  {ch === " " ? "\u00A0" : ch}
                </span>
              );
            })}
          </span>
        ))}
      </h1>

      <div className="hero-counter disp" aria-hidden>
        <span className="n" key={shown}>
          {String(shown + 1).padStart(2, "0")}
        </span>
      </div>

      {/* The drag surface. pan-y keeps vertical scrolling native on touch. */}
      <div
        className="arc"
        ref={arcRef}
        role="group"
        aria-label="Flavour carousel. Use the left and right arrow keys to change flavour."
      />

      <div className="arrows">
        <button className="round flat" type="button" aria-label="Previous flavour" onClick={() => step(-1)}>
          <Arrow back />
        </button>
        <div className="dots" role="tablist" aria-label="Choose a flavour">
          {PRODUCTS.map((f, i) => (
            <button
              key={f.id}
              className="dot"
              role="tab"
              aria-current={i === active}
              aria-label={f.name}
              onClick={() => goTo(i, true)}
              type="button"
            />
          ))}
        </div>
        <button className="round" type="button" aria-label="Next flavour" onClick={() => step(1)}>
          <Arrow />
        </button>
        <button
          className="round flat"
          type="button"
          aria-pressed={autoplay}
          aria-label={autoplay ? "Pause the carousel" : "Play the carousel"}
          onClick={() => setAutoplay(!autoplay)}
        >
          {autoplay ? (
            <svg viewBox="0 0 24 24" aria-hidden>
              <rect x="8" y="6" width="3" height="12" rx="1.4" fill="currentColor" />
              <rect x="13" y="6" width="3" height="12" rx="1.4" fill="currentColor" />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" aria-hidden>
              <path d="M9 6.5 18 12l-9 5.5V6.5Z" fill="currentColor" />
            </svg>
          )}
        </button>
      </div>

      <div className="hero-foot">
        <p className="hero-lede">
          Five delicious ways to find your favourite chocolate moment.
          <strong style={{ fontWeight: 700, display: "block", marginTop: 10 }}>{p.line}</strong>
        </p>
        <div className="hero-cta">
          <a
            className="btn"
            data-magnetic
            href="#flavours"
            onMouseEnter={() => cursorLabel("Explore")}
            onMouseLeave={() => cursorLabel(null)}
          >
            Explore the flavours
          </a>
          <a
            className="btn ghost"
            data-magnetic
            href="#unwrap"
            onMouseEnter={() => cursorLabel("Unwrap")}
            onMouseLeave={() => cursorLabel(null)}
          >
            Scroll to unwrap
          </a>
        </div>
      </div>

    </section>
  );
}
