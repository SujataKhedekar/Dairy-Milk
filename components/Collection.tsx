"use client";

import { useRef } from "react";
import { PRODUCTS, type FlavourId } from "@/data/products";
import { useExperience } from "./ctx";
import { WrapperSprite } from "./Sprite";

/**
 * Where the journey lands. The selected bar flies out of the milk scene and
 * stops exactly on its own card — that card hides its flat sprite so there is
 * never a second wrapper on screen.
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

  const tilt = (e: React.PointerEvent<HTMLDivElement>, on: boolean) => {
    const card = e.currentTarget;
    if (!window.matchMedia("(pointer: fine)").matches) return;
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

      <div className="cards" ref={wrap}>
        {PRODUCTS.map((p, i) => (
          <div
            key={p.id}
            className={`card${i === active ? " live" : ""}`}
            ref={(el) => {
              cardRefs.current[p.id] = el;
            }}
            style={{ ["--c1" as string]: p.bg, ["--c2" as string]: p.deep, transitionDelay: `${i * 80}ms` }}
            onPointerMove={(e) => tilt(e, true)}
            onPointerLeave={(e) => tilt(e, false)}
            onPointerEnter={() => cursorLabel("Pick")}
            onMouseLeave={() => cursorLabel(null)}
          >
            <div className="card-name">
              {p.display.join(" ")}
              <small>{p.size}</small>
            </div>

            <WrapperSprite
              id={p.id}
              className="pk"
              label={`${p.name} wrapper`}
              style={{ height: "auto" }}
            />

            <div className="card-foot">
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
        ))}
      </div>
    </section>
  );
}
