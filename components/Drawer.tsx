"use client";

import { useEffect, useRef } from "react";
import { byId } from "@/data/products";
import type { CartLine } from "./ctx";
import { WrapperSprite } from "./Sprite";

/** Accessible dialog: focus moves in, Escape closes, focus returns. */
function useDialog(onClose: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    const node = ref.current;
    node?.querySelector<HTMLElement>("button, a, input, select, textarea")?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key !== "Tab" || !node) return;
      const items = [...node.querySelectorAll<HTMLElement>('button, a[href], input, select, textarea, [tabindex]:not([tabindex="-1"])')].filter(
        (el) => el.offsetParent !== null,
      );
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("keydown", key);
      prev?.focus?.();
    };
  }, [onClose]);
  return ref;
}

export function CollectionDrawer({
  lines,
  onClose,
  onRemove,
}: {
  lines: CartLine[];
  onClose: () => void;
  onRemove: (key: string) => void;
}) {
  const ref = useDialog(onClose);
  return (
    <>
      <button className="scrim" onClick={onClose} aria-label="Close your collection" />
      <div className="drawer" role="dialog" aria-modal="true" aria-label="Your collection" ref={ref}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <h2>Your collection</h2>
          <button className="modal-close" type="button" onClick={onClose} aria-label="Close" style={{ position: "static" }}>
            ×
          </button>
        </div>
        {lines.length === 0 ? (
          <p className="empty">Nothing picked yet. Add a bar from the flavours, or build a box of three.</p>
        ) : (
          <div>
            {lines.map((l) => {
              const ids = l.kind === "box" ? l.items ?? [] : [l.id];
              return (
                <div className="row" key={l.key}>
                  <WrapperSprite id={ids[0]} className="sp" style={{ height: "auto" }} />
                  <div style={{ flex: 1 }}>
                    <strong>{l.kind === "box" ? "A little box of joy" : byId(l.id).name}</strong>
                    <span style={{ fontSize: 13, opacity: 0.7, display: "block" }}>
                      {l.kind === "box" ? ids.map((i) => byId(i).display.join(" ")).join(" · ") : byId(l.id).size}
                    </span>
                    <a href={byId(ids[0]).url} target="_blank" rel="noopener noreferrer">
                      View on cadbury.co.uk ↗
                    </a>
                  </div>
                  <button
                    className="modal-close"
                    style={{ position: "static", width: 30, height: 30 }}
                    type="button"
                    onClick={() => onRemove(l.key)}
                    aria-label={`Remove ${l.kind === "box" ? "box" : byId(l.id).name}`}
                  >
                    ×
                  </button>
                </div>
              );
            })}
          </div>
        )}
        <p style={{ fontSize: 12.5, opacity: 0.65, lineHeight: 1.6, marginTop: "auto" }}>
          A concept collection. Nothing is sold here — the links go to the official Cadbury UK
          product pages.
        </p>
      </div>
    </>
  );
}

export function DetailModal({ id, onClose }: { id: string; onClose: () => void }) {
  const ref = useDialog(onClose);
  const p = byId(id as Parameters<typeof byId>[0]);
  return (
    <>
      <button className="scrim" onClick={onClose} aria-label="Close product details" />
      <div className="modal">
        <div className="modal-card" role="dialog" aria-modal="true" aria-labelledby="detail-h" ref={ref}>
          <button className="modal-close" type="button" onClick={onClose} aria-label="Close">
            ×
          </button>
          <p style={{ margin: 0, fontSize: 12, letterSpacing: ".18em", textTransform: "uppercase", opacity: 0.6 }}>{p.size}</p>
          <h2 id="detail-h">{p.name}</h2>
          <WrapperSprite id={p.id} className="modal-bar" label={`${p.name} wrapper`} />
          <p style={{ fontSize: 16, lineHeight: 1.55, margin: "0 0 6px" }}>{p.sensory}</p>
          <p style={{ fontSize: 15, lineHeight: 1.55, opacity: 0.8, margin: 0 }}>{p.makeup}</p>
          <ul style={{ listStyle: "none", padding: 0, margin: "18px 0", display: "grid", gap: 8 }}>
            {p.facts.map((f) => (
              <li key={f} style={{ fontSize: 14.5, display: "flex", gap: 10 }}>
                <span aria-hidden style={{ color: "var(--royal)" }}>—</span>
                {f}
              </li>
            ))}
          </ul>
          <a className="btn" href={p.url} target="_blank" rel="noopener noreferrer">
            Full details on cadbury.co.uk ↗
          </a>
          <p style={{ fontSize: 12, opacity: 0.6, marginTop: 16, lineHeight: 1.55 }}>
            Ingredients, allergens and nutrition are not reproduced here. The official product page
            is the source for those.
          </p>
        </div>
      </div>
    </>
  );
}
