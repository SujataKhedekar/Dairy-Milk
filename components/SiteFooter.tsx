"use client";

import { useRef, useState } from "react";
import { BRAND_URL, PRODUCTS, SITE_URL, type FlavourId } from "@/data/products";
import { play } from "@/lib/sound";
import { useExperience } from "./ctx";
import { WrapperSprite } from "./Sprite";

/**
 * Melted chocolate running off the section above and pooling in the footer.
 * Each drop is a bulb hung off the band: the control points sit wider than the
 * mouth so the curve swells on the way down instead of reading as a scallop.
 */
const BAND = 26;
const DROPS: ReadonlyArray<readonly [x: number, half: number, depth: number]> = [
  [52, 16, 62], [104, 11, 34], [168, 22, 96], [236, 13, 44], [300, 18, 70],
  [360, 10, 28], [430, 24, 112], [500, 12, 40], [560, 16, 58], [628, 20, 84],
  [700, 11, 32], [760, 15, 54], [828, 23, 100], [896, 12, 38], [958, 17, 66],
  [1024, 10, 28], [1090, 21, 90], [1152, 13, 46],
];
const DRIP = (() => {
  let d = `M0,0 H1200 V${BAND}`;
  for (let i = DROPS.length - 1; i >= 0; i--) {
    const [x, half, depth] = DROPS[i];
    const y = BAND + depth;
    d += ` L${x + half},${BAND} C${x + half * 1.4},${y} ${x - half * 1.4},${y} ${x - half},${BAND}`;
  }
  return `${d} L0,${BAND} Z`;
})();

const BUILT = [
  "Next.js & React",
  "Three.js on WebGL",
  "Lenis smooth scroll",
  "Web Audio, synthesised",
  "No trackers, no cookies",
];

export default function SiteFooter({ toTop, reduced }: { toTop: () => void; reduced: boolean }) {
  const { active, goTo, cart, openDrawer, sound, cursorLabel } = useExperience();
  const chip = useRef<HTMLSpanElement>(null);
  const [peek, setPeek] = useState<FlavourId | null>(null);

  // Nothing is ever blank: with no pointer on the shelf the footer shows the
  // bar the rest of the page is currently on.
  const shown = PRODUCTS.find((p) => p.id === peek) ?? PRODUCTS[active];

  /** A single square of chocolate rides back up with the page. */
  const goUp = () => {
    toTop();
    if (reduced || !chip.current) return;
    const r = chip.current.getBoundingClientRect();
    const f = document.createElement("i");
    f.className = "chipsq";
    Object.assign(f.style, {
      position: "fixed",
      left: `${r.left}px`,
      top: `${r.top}px`,
      width: `${r.width}px`,
      height: `${r.height}px`,
      zIndex: "80",
      pointerEvents: "none",
    });
    document.body.appendChild(f);
    f.animate(
      [
        { transform: "translateY(0) rotate(0deg) scale(1)", opacity: 1 },
        { transform: `translateY(${-r.top * 0.55}px) rotate(-120deg) scale(1.6)`, opacity: 1, offset: 0.55 },
        { transform: `translateY(${-r.top - 60}px) rotate(-240deg) scale(0.5)`, opacity: 0 },
      ],
      { duration: 1100, easing: "cubic-bezier(.4,0,.2,1)" },
    ).onfinish = () => f.remove();
  };

  return (
    <footer className="site" style={{ ["--peek" as string]: shown.accent, ["--peek-deep" as string]: shown.deep }}>
      <svg className="foot-drip" viewBox="0 0 1200 142" preserveAspectRatio="none" aria-hidden focusable="false">
        <path d={DRIP} />
      </svg>

      <div className="foot-top">
        <div className="foot-mark">
          <p className="foot-word disp">
            Until the
            <br />
            <em>next square.</em>
          </p>
          <p className="foot-blurb">
            An independent, non-commercial design concept built around Cadbury Dairy Milk.
          </p>
          <div className="foot-acts">
            <button
              className="to-top"
              type="button"
              onClick={goUp}
              onPointerEnter={() => cursorLabel("Up")}
              onMouseLeave={() => cursorLabel(null)}
            >
              <span className="chipsq" ref={chip} aria-hidden />
              Back to the top
            </button>
            <button
              className="foot-bag"
              type="button"
              onClick={() => {
                openDrawer();
                play("click", sound);
              }}
              onPointerEnter={() => cursorLabel("Open")}
              onMouseLeave={() => cursorLabel(null)}
            >
              {cart.length > 0 && <b>{cart.length}</b>}
              {cart.length === 0
                ? "Your collection is empty"
                : cart.length === 1
                  ? "bar in your collection"
                  : "bars in your collection"}
            </button>
          </div>
        </div>

        {/* The shelf: five squares of one bar, one per flavour. Hovering a
            square brings that wrapper into the pane beside it; choosing one
            sends the whole page back to the flavour grid on that bar. */}
        <div className="foot-shelf">
          <div className="shelf-pane" aria-hidden>
            <WrapperSprite id={shown.id} className="shelf-pk" key={shown.id} />
            <div className="shelf-copy">
              <strong>{shown.name}</strong>
              <em>{shown.line}</em>
              <span>{shown.size}</span>
            </div>
          </div>
          <ul className="shelf-bar" aria-label="Jump to a bar in the flavour grid">
            {PRODUCTS.map((p, i) => (
              <li key={p.id}>
                <a
                  href="#flavours"
                  className={`shelf-sq${p.id === shown.id ? " on" : ""}`}
                  style={{ ["--a" as string]: p.accent, ["--b" as string]: p.bg }}
                  onPointerEnter={() => {
                    setPeek(p.id);
                    cursorLabel("Go");
                  }}
                  onPointerLeave={() => setPeek(null)}
                  onMouseLeave={() => cursorLabel(null)}
                  onFocus={() => setPeek(p.id)}
                  onBlur={() => setPeek(null)}
                  onClick={() => {
                    goTo(i, true);
                    play("click", sound);
                  }}
                >
                  <span className="sr-only">{p.name}</span>
                  <i aria-hidden />
                </a>
              </li>
            ))}
          </ul>
          <p className="shelf-cap" aria-hidden>
            Five squares, five bars — take your pick
          </p>
        </div>
      </div>

      <div className="foot-grid">
        <div>
          <h3>Explore</h3>
          <ul className="foot-links">
            <li><a href="#hero">Discover</a></li>
            <li><a href="#unwrap">What&apos;s inside</a></li>
            <li><a href="#flavours">Flavours</a></li>
            <li><a href="#box">Build your box</a></li>
            <li><a href="#share">Share a little joy</a></li>
          </ul>
        </div>
        <div>
          <h3>The bars</h3>
          <ul className="foot-links bars">
            {PRODUCTS.map((p) => (
              <li key={p.id}>
                <a
                  href={p.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ ["--a" as string]: p.accent }}
                  onPointerEnter={() => setPeek(p.id)}
                  onPointerLeave={() => setPeek(null)}
                  onFocus={() => setPeek(p.id)}
                  onBlur={() => setPeek(null)}
                >
                  <i aria-hidden />
                  {p.name}
                </a>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h3>Official</h3>
          <ul className="foot-links out">
            <li><a href={BRAND_URL} target="_blank" rel="noopener noreferrer">Cadbury Dairy Milk</a></li>
            <li><a href={SITE_URL} target="_blank" rel="noopener noreferrer">cadbury.co.uk</a></li>
            <li><a href="https://www.cadbury.co.uk/recipes/" target="_blank" rel="noopener noreferrer">Recipes</a></li>
          </ul>
        </div>
        <div>
          <h3>Built with</h3>
          <ul className="foot-built">
            {BUILT.map((b) => (
              <li key={b}>{b}</li>
            ))}
          </ul>
        </div>
      </div>

      <div className="foot-ticker" aria-hidden>
        <div className="tick-row">
          {[0, 1].map((n) => (
            <span className="tick-set" key={n}>
              {["A world of Dairy Milk", "An independent concept", "Made of milk chocolate", "Scroll back for another square"].map((t) => (
                <span className="tick-item disp" key={t}>
                  {t}
                  <i className="tick-sq" />
                </span>
              ))}
            </span>
          ))}
        </div>
      </div>
{/* 
      <p className="disclaimer">
        This is an independent concept and portfolio piece. It is not affiliated with, endorsed by
        or connected to Cadbury or Mondelēz International. Cadbury, Dairy Milk and Oreo are
        trademarks of their respective owners. Packaging artwork shown here is AI-generated
        concept illustration supplied with the brief, not approved brand artwork. Nothing on this
        page is for sale, no order can be placed, and nutrition, ingredient and allergen
        information is deliberately not reproduced — follow the product links for the official
        details.
      </p> */}
    </footer>
  );
}
