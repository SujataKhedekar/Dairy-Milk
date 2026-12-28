"use client";

import { WrapperSprite } from "./Sprite";
import { PRODUCTS } from "@/data/products";
import { useExperience } from "./ctx";

const Arrow = ({ back = false }: { back?: boolean }) => (
  <svg viewBox="0 0 24 24" fill="none" aria-hidden style={{ transform: back ? "scaleX(-1)" : undefined }}>
    <path d="M4 12h15M13 6l6 6-6 6" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/**
 * The artwork sits behind the WebGL traveller until its textures are ready.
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
  const { active, goTo, step, autoplay, setAutoplay, reduced } = useExperience();
  const p = PRODUCTS[active];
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

      {/* Remove the low-alpha matte surrounding the droplets on the supplied plate. */}
      <svg width="0" height="0" aria-hidden>
        <defs>
          <filter id="milk-alpha">
            <feComponentTransfer>
              <feFuncA type="linear" slope="1.55" intercept="-0.55" />
            </feComponentTransfer>
          </filter>
        </defs>
      </svg>
      <WrapperSprite id={p.id} className="hero-art" />

      {/* The flavour name sits under the canvas on purpose, so the carousel
          passes in front of the word rather than beside it. */}
      <h1 className="flav-title disp" aria-live="polite" key={p.id}>
        <span className="sr-only">{p.name}</span>
        {p.display.map((word, wi) => (
          <span className="ln" key={wi} aria-hidden>
            {[...word].map((ch, ci) => (
              <span
                className="ltr"
                key={ci}
                style={{ animationDelay: `${(wi * 6 + ci) * 0.026}s` }}
              >
                {ch === " " ? "\u00A0" : ch}
              </span>
            ))}
          </span>
        ))}
      </h1>

      <p className="flav-count disp" aria-hidden>
        {String(active + 1).padStart(2, "0")}
      </p>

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
        <div className="dots" role="group" aria-label="Choose a flavour">
          {PRODUCTS.map((f, i) => (
            <button
              key={f.id}
              className="dot"
              title={f.line}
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
          hidden={reduced}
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
          <strong>{p.line}</strong>
        </p>
        <div className="hero-cta">
          <a className="btn" data-magnetic href="#flavours">
            Explore the flavours <Arrow />
          </a>
          <a className="btn ghost" href="#unwrap">
            Scroll to unwrap
          </a>
        </div>
      </div>
    </section>
  );
}
