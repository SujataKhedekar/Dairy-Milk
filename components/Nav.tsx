"use client";

import { useEffect, useRef, useState } from "react";
import { useExperience } from "./ctx";

const LINKS = [
  { id: "hero", label: "Discover" },
  { id: "unwrap", label: "What's inside" },
  { id: "flavours", label: "Flavours" },
  { id: "box", label: "Build your box" },
];

const Mark = () => (
  <svg viewBox="0 0 48 48" fill="none" aria-hidden>
    <path d="M24 9c3 5 8 7.2 8 13.2A8 8 0 0 1 16 22.2C16 16.2 21 14 24 9Z" fill="var(--flav)" />
    <path d="M14 36c3.4 2.2 6.8 3.3 10 3.3s6.6-1.1 10-3.3" stroke="var(--flav)" strokeWidth="3" strokeLinecap="round" />
  </svg>
);

export default function Nav({
  navRef,
  entered,
  onCream,
  activeLink,
  cartCount,
  badgePop,
}: {
  navRef: React.RefObject<HTMLElement | null>;
  entered: boolean;
  onCream: boolean;
  activeLink: string;
  cartCount: number;
  badgePop: boolean;
}) {
  const { sound, setSound, openDrawer, basketRef, cursorLabel } = useExperience();
  const pill = useRef<HTMLDivElement>(null);
  const [hi, setHi] = useState({ left: 0, width: 0 });

  // Measured a frame late, and again on resize: making a link bold changes its
  // width, so reading the position in the same commit can be a few pixels out.
  useEffect(() => {
    let raf = 0;
    const measure = () => {
      const el = pill.current?.querySelector<HTMLElement>(`a[data-id="${activeLink}"]`);
      if (!el || !pill.current) return;
      const a = el.getBoundingClientRect();
      const b = pill.current.getBoundingClientRect();
      setHi({ left: a.left - b.left, width: a.width });
    };
    raf = requestAnimationFrame(measure);
    // Re-measure as the weight change settles, and whenever the pill resizes.
    const timers = [120, 420].map((t) => window.setTimeout(measure, t));
    const ro = new ResizeObserver(measure);
    if (pill.current) ro.observe(pill.current);
    window.addEventListener("resize", measure);
    document.fonts?.ready?.then(measure).catch(() => undefined);
    return () => {
      cancelAnimationFrame(raf);
      timers.forEach(window.clearTimeout);
      ro.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [activeLink]);

  return (
    <>
    {/* The pill lives outside the header: the header is transformed for its
        entrance, and a transformed ancestor would trap a fixed child inside it. */}
    <nav className={`pill${entered ? " in" : ""}${onCream ? " on-cream" : ""}`} ref={pill} aria-label="Sections">
      <span className="pill-hi" style={{ left: hi.left, width: hi.width }} aria-hidden />
      {LINKS.map((l) => (
        <a key={l.id} href={`#${l.id}`} data-id={l.id} aria-current={activeLink === l.id}>
          {l.label}
        </a>
      ))}
    </nav>
    <header className={`nav${entered ? " in" : ""}${onCream ? " on-cream" : ""}`} ref={navRef as React.RefObject<HTMLElement>}>
      <a className="brand" href="#hero">
        <span className="brand-mark">
          <Mark />
        </span>
        <span>
          <span className="brand-word">A World of Dairy Milk</span>
          <span className="brand-sub">Concept</span>
        </span>
      </a>

      <div className="nav-right">
        <button
          className="chip hide-sm"
          type="button"
          aria-pressed={sound}
          onClick={() => setSound(!sound)}
          title={sound ? "Turn sound off" : "Turn sound on"}
        >
          <svg viewBox="0 0 24 24" fill="none" aria-hidden>
            <path d="M5 9v6h3.5L13 19V5L8.5 9H5Z" fill="currentColor" />
            {sound ? (
              <path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            ) : (
              <path d="M16.5 9.5l5 5m0-5l-5 5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            )}
          </svg>
          <span>{sound ? "Sound on" : "Sound off"}</span>
        </button>

        <button
          className="chip solid"
          type="button"
          ref={basketRef}
          onClick={openDrawer}
          onMouseEnter={() => cursorLabel("Open")}
          onMouseLeave={() => cursorLabel(null)}
          aria-label={`Your collection, ${cartCount} ${cartCount === 1 ? "item" : "items"}`}
        >
          <svg viewBox="0 0 24 24" fill="none" aria-hidden>
            <path d="M4 8h16l-1.3 11.2a2 2 0 0 1-2 1.8H7.3a2 2 0 0 1-2-1.8L4 8Z" stroke="currentColor" strokeWidth="1.8" />
            <path d="M8.5 8a3.5 3.5 0 1 1 7 0" stroke="currentColor" strokeWidth="1.8" />
          </svg>
          <span className={`basket-badge${badgePop ? " pop" : ""}`}>{cartCount}</span>
        </button>
      </div>
    </header>
    </>
  );
}
