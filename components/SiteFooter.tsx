"use client";

import { useRef } from "react";
import { BRAND_URL, PRODUCTS, SITE_URL } from "@/data/products";

export default function SiteFooter({ toTop, reduced }: { toTop: () => void; reduced: boolean }) {
  const chip = useRef<HTMLSpanElement>(null);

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
    <footer className="site">
      <div className="foot-grid">
        <div>
          <p className="disp" style={{ fontSize: "clamp(26px,calc(40 * var(--w)),46px)", margin: "0 0 10px" }}>
            A World of
            <br />
            Dairy Milk
          </p>
          <p style={{ opacity: 0.7, fontSize: 14, maxWidth: "34ch", lineHeight: 1.6 }}>
            An independent, non-commercial design concept built around Cadbury Dairy Milk.
          </p>
          <button className="to-top" type="button" onClick={goUp}>
            <span className="chipsq" ref={chip} aria-hidden />
            Back to the top
          </button>
        </div>
        <div>
          <h3>Explore</h3>
          <ul>
            <li><a href="#hero">Discover</a></li>
            <li><a href="#unwrap">What&apos;s inside</a></li>
            <li><a href="#flavours">Flavours</a></li>
            <li><a href="#box">Build your box</a></li>
            <li><a href="#share">Share a little joy</a></li>
          </ul>
        </div>
        <div>
          <h3>The bars</h3>
          <ul>
            {PRODUCTS.map((p) => (
              <li key={p.id}>
                <a href={p.url} target="_blank" rel="noopener noreferrer">
                  {p.name}
                </a>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h3>Official</h3>
          <ul>
            <li><a href={BRAND_URL} target="_blank" rel="noopener noreferrer">Cadbury Dairy Milk</a></li>
            <li><a href={SITE_URL} target="_blank" rel="noopener noreferrer">cadbury.co.uk</a></li>
            <li><a href="https://www.cadbury.co.uk/recipes/" target="_blank" rel="noopener noreferrer">Recipes</a></li>
          </ul>
        </div>
      </div>
      <p className="disclaimer">
        This is an independent concept and portfolio piece. It is not affiliated with, endorsed by
        or connected to Cadbury or Mondelēz International. Cadbury, Dairy Milk and Oreo are
        trademarks of their respective owners. Packaging artwork shown here is AI-generated
        concept illustration supplied with the brief, not approved brand artwork. Nothing on this
        page is for sale, no order can be placed, and nutrition, ingredient and allergen
        information is deliberately not reproduced — follow the product links for the official
        details.
      </p>
    </footer>
  );
}
