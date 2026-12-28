"use client";

import { useEffect, useRef, useState } from "react";
import { PRODUCTS, TASTES, matchesTastes, type FlavourId, type TasteId } from "@/data/products";
import { useExperience } from "./ctx";
import { BitSprite, WrapperSprite } from "./Sprite";
import TasteFilter from "./TasteFilter";

/**
 * Where the journey lands. The selected bar flies out of the milk scene and
 * stops exactly on its own card — that card hides its flat sprite so there is
 * never a second wrapper on screen.
 *
 * Filtering never deletes a bar. A bar that is not in the current taste
 * selection folds down to a spine, the way a book turns side-on on a shelf:
 * the shelf stays five wide, the matches take the room, and nothing the
 * visitor was looking at vanishes from under them. It also keeps the 3D
 * traveller honest — it always has a full-size card to land on, because the
 * live bar is pulled back into the selection whenever the filter excludes it.
 */
export default function Collection({
  secRef,
  cardRefs,
}: {
  secRef: React.RefObject<HTMLElement | null>;
  cardRefs: React.RefObject<Record<string, HTMLDivElement | null>>;
}) {
  const { active, goTo, addBar, openDetail, cursorLabel } = useExperience();
  const wrap = useRef<HTMLDivElement>(null);
  const [picked, setPicked] = useState<TasteId[]>([]);

  // The live card is always shown, even for the frame before the effect below
  // has moved the selection: it is what the 3D bar is flying towards, so it
  // must never collapse mid-flight. The count still reports real matches.
  const shown = PRODUCTS.map((p, i) => i === active || matchesTastes(p, picked));
  const matches = PRODUCTS.filter((p) => matchesTastes(p, picked)).length;

  // The travelling bar lands on the live card, so the live card must always be
  // one of the matches. If the filter rules it out, move to the first bar that
  // does match and let the 3D bar fly across to it.
  useEffect(() => {
    if (matchesTastes(PRODUCTS[active], picked)) return;
    const next = PRODUCTS.findIndex((p) => matchesTastes(p, picked));
    if (next >= 0) goTo(next, true);
  }, [picked, active, goTo]);

  const tilt = (e: React.PointerEvent<HTMLDivElement>, on: boolean) => {
    const card = e.currentTarget;
    if (card.classList.contains("dim")) return;
    if (!window.matchMedia("(pointer: fine) and (prefers-reduced-motion: no-preference)").matches) return;
    if (!on) {
      card.style.transform = "";
      card.style.boxShadow = "";
      return;
    }
    const r = card.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    card.style.transform = `translateY(-8px) rotateX(${-y * 11}deg) rotateY(${x * 11}deg)`;
    card.style.boxShadow = "0 26px 44px -20px rgba(40,10,60,.55)";
  };

  return (
    <section id="flavours" data-reveal ref={secRef as React.RefObject<HTMLElement>} aria-labelledby="flavours-h">
      <div className="head-row">
        <h2 className="sec-head disp" id="flavours-h">
          <span className="ln">
            <span>Which one</span>
          </span>
          <span className="ln">
            <span>has your heart?</span>
          </span>
        </h2>
        <p className="sec-lede">
          Five bars from the Cadbury Dairy Milk family. Pick the one you keep coming back to —
          or line them all up and decide properly.
        </p>
      </div>

      <TasteFilter
        picked={picked}
        matches={matches}
        onToggle={(id) =>
          setPicked((cur) => (cur.includes(id) ? cur.filter((t) => t !== id) : [...cur, id]))
        }
        onClear={() => setPicked([])}
      />

      <div className="cards" ref={wrap}>
        {PRODUCTS.map((p, i) => {
          const dim = !shown[i];
          return (
            <div
              key={p.id}
              className={`card${i === active ? " live" : ""}${dim ? " dim" : ""}`}
              ref={(el) => {
                cardRefs.current[p.id] = el;
              }}
              style={{ ["--c1" as string]: p.bg, ["--c2" as string]: p.deep, ["--d" as string]: `${i * 55}ms` }}
              onPointerMove={(e) => tilt(e, true)}
              onPointerLeave={(e) => tilt(e, false)}
              onPointerEnter={() => !dim && cursorLabel("Pick")}
              onMouseLeave={() => cursorLabel(null)}
            >
              <div className="card-in" inert={dim}>
                <div className="card-name">
                  {p.display.join(" ")}
                  <small>{p.size}</small>
                </div>

                <BitSprite name={p.bits[0]} className="taste" />
                <WrapperSprite
                  id={p.id}
                  className="pk"
                  label={`${p.name} wrapper`}
                  style={{ height: "auto" }}
                />

                <div className="card-foot">
                  <p className="card-tags" aria-hidden>
                    {p.tastes.map((t) => (
                      <span key={t} className={picked.includes(t) ? "hit" : undefined}>
                        {TASTES.find((x) => x.id === t)?.label}
                      </span>
                    ))}
                  </p>
                  <p className="card-desc">{p.sensory}</p>
                  <div className="card-acts">
                    <button
                      type="button"
                      onClick={() => {
                        goTo(i, true);
                        openDetail(p.id);
                      }}
                    >
                      View product
                    </button>
                    <button
                      type="button"
                      className="fill"
                      aria-label={`Add to collection: ${p.name}`}
                      onClick={(e) => {
                        const card = (e.currentTarget.closest(".card") as HTMLElement) ?? null;
                        addBar(p.id as FlavourId, card?.querySelector<HTMLElement>(".pk") ?? null);
                      }}
                    >
                      Add to collection
                    </button>
                  </div>
                </div>
              </div>

              {/* The folded-away state. It stays clickable so a bar the filter
                  set aside is always one tap from coming back. */}
              <button
                type="button"
                className="spine"
                inert={!dim}
                onClick={() => {
                  setPicked([]);
                  goTo(i, true);
                }}
                onPointerEnter={() => dim && cursorLabel("Bring back")}
                onMouseLeave={() => cursorLabel(null)}
              >
                <span className="spine-word">{p.display.join(" ")}</span>
                <span className="spine-plus" aria-hidden>
                  +
                </span>
                <span className="sr-only">Bring {p.name} back and clear the taste filter</span>
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
}
