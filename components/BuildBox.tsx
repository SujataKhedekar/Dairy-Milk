"use client";

import { useEffect, useRef, useState } from "react";
import { PRODUCTS, byId, type FlavourId } from "@/data/products";
import { sparkle } from "@/lib/fly";
import { play } from "@/lib/sound";
import { useExperience } from "./ctx";
import { WrapperSprite } from "./Sprite";

type Slots = (FlavourId | null)[];
const STORE = "cdm-concept-box";

/**
 * Build a box of three. Everything is keyboard-reachable: drag-and-drop is an
 * extra, never the only way in. The selection persists locally so a visitor
 * can come back to it.
 */
export default function BuildBox() {
  const { active, reduced, sound, addBox, cursorLabel } = useExperience();
  const [slots, setSlots] = useState<Slots>([null, null, null]);
  const [touched, setTouched] = useState(false);
  const [saved, setSaved] = useState(false);
  const [dragOver, setDragOver] = useState(-1);
  const sec = useRef<HTMLElement>(null);
  const boxEl = useRef<HTMLDivElement>(null);
  const slotRefs = useRef<(HTMLDivElement | null)[]>([]);

  const filled = slots.filter(Boolean).length;
  const full = filled === 3;

  // Restore a previous selection, or start from the flavour on screen.
  // localStorage only exists on the client, so this has to be an effect.
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORE);
      if (raw) {
        const parsed = JSON.parse(raw) as Slots;
        if (Array.isArray(parsed) && parsed.length === 3) {
          // eslint-disable-next-line react-hooks/set-state-in-effect -- hydrating from storage
          setSlots(parsed.map((v) => (PRODUCTS.some((p) => p.id === v) ? v : null)));
          setTouched(true);
          return;
        }
      }
    } catch {
      /* a corrupt entry is not worth bothering anyone about */
    }
  }, []);

  // First time the section is properly in view, fill it with a suggestion.
  useEffect(() => {
    if (touched) return;
    let done = false;
    const suggest = () => {
      if (done) return;
      done = true;
      const picks = [0, 1, 2].map((k) => PRODUCTS[(active + k) % PRODUCTS.length].id);
      picks.forEach((id, i) =>
        window.setTimeout(
          () =>
            setSlots((cur) => {
              const n = [...cur];
              n[i] = id;
              return n;
            }),
          reduced ? 0 : 240 + i * 160,
        ),
      );
    };
    const fill = (e: Event) => {
      if ((e as CustomEvent<string>).detail === "box") suggest();
    };
    window.addEventListener("cdm:reveal", fill);
    // Landing straight on this section — a refresh partway down the page —
    // means the reveal has already happened and no event is coming.
    if (sec.current?.classList.contains("reveal-on")) suggest();
    return () => window.removeEventListener("cdm:reveal", fill);
  }, [active, touched, reduced]);

  const write = (next: Slots) => {
    setSlots(next);
    setTouched(true);
    setSaved(false);
    try {
      localStorage.setItem(STORE, JSON.stringify(next));
    } catch {
      /* private mode: the box still works for this visit */
    }
  };

  const add = (id: FlavourId, at?: number) => {
    const i = at ?? slots.findIndex((s) => s === null);
    if (i < 0 || i > 2) return;
    const n = [...slots];
    n[i] = id;
    write(n);
    play("click", sound);
  };

  const clearSlot = (i: number) => {
    const n = [...slots];
    n[i] = null;
    write(n);
  };

  const glow = byId((slots.filter(Boolean)[filled - 1] as FlavourId) ?? PRODUCTS[active].id).accent;

  useEffect(() => {
    if (full) {
      play("close", sound);
      sparkle(boxEl.current, reduced);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [full]);

  const counts = PRODUCTS.map((p) => slots.filter((s) => s === p.id).length);

  return (
    <section id="box" data-reveal ref={sec} aria-labelledby="box-h">
      <div className="box-wrap">
        <div className={`giftbox${full ? " full" : ""}`} ref={boxEl}>
          <div className={`giftglow${full ? " pulse" : ""}`} style={{ ["--g" as string]: `${glow}b8` }} aria-hidden />
          <div className="box-body">
            <div className="box-lid" aria-hidden>
              A little box of joy
            </div>
            <div className="ribbon" aria-hidden />
            {slots.map((s, i) => (
              <div
                key={i}
                className={`slot${s ? " filled" : ""}${dragOver === i ? " over" : ""}`}
                ref={(el) => {
                  slotRefs.current[i] = el;
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOver(i);
                }}
                onDragLeave={() => setDragOver(-1)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOver(-1);
                  const id = e.dataTransfer.getData("text/plain") as FlavourId;
                  if (PRODUCTS.some((p) => p.id === id)) add(id, i);
                }}
              >
                {s ? (
                  <>
                    <WrapperSprite id={s} className="sp" label={`${byId(s).name} in slot ${i + 1}`} />
                    <button className="slot-x" type="button" aria-label={`Remove ${byId(s).name} from slot ${i + 1}`} onClick={() => clearSlot(i)}>
                      ×
                    </button>
                  </>
                ) : (
                  <span className="slot-empty" aria-hidden>
                    +
                  </span>
                )}
                <span className="sr-only">
                  Slot {i + 1}: {s ? byId(s).name : "empty"}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="box-side">
          <h2 className="sec-head disp" id="box-h" style={{ fontSize: "clamp(38px, calc(76 * var(--w)), 86px)" }}>
            Good things
            <br />
            come in threes.
          </h2>
          <p className="sec-lede" style={{ opacity: 0.8, maxWidth: "46ch" }}>
            Pick your favourites and make a little box of joy. Drag a bar in, or just press one —
            both work, and so do the arrow keys.
          </p>

          <div className="thumbs" role="group" aria-label="Add a bar to your box">
            {PRODUCTS.map((p, i) => (
              <button
                key={p.id}
                className="thumb"
                type="button"
                draggable
                onDragStart={(e) => e.dataTransfer.setData("text/plain", p.id)}
                onClick={() => add(p.id)}
                onMouseEnter={() => cursorLabel("Pick")}
                onMouseLeave={() => cursorLabel(null)}
                aria-label={`Add ${p.display.join(" ")} to the box. ${counts[i]} in the box.`}
                style={{ ["--c1" as string]: p.bg, ["--c2" as string]: p.deep }}
              >
                <span className="sw">
                  <WrapperSprite id={p.id} className="sp" />
                </span>
                {counts[i] > 0 && (
                  <span className="cnt" aria-hidden>
                    {counts[i]}
                  </span>
                )}
                <span>{p.display.join(" ")}</span>
              </button>
            ))}
          </div>

          <div className="box-actions">
            <button
              className="btn gold"
              data-magnetic
              type="button"
              disabled={!full}
              onClick={() => {
                const picked = slots.filter(Boolean) as FlavourId[];
                const els = slotRefs.current
                  .map((el) => el?.querySelector<HTMLElement>(".sp") ?? null)
                  .filter((e): e is HTMLElement => !!e);
                addBox(picked, els);
                setSaved(true);
                window.setTimeout(() => write([null, null, null]), 700);
              }}
            >
              {full ? "Save my selection" : `Pick ${3 - filled} more`}
            </button>
            <button className="btn ghost" type="button" onClick={() => write([null, null, null])} disabled={filled === 0}>
              Start again
            </button>
          </div>
          <p style={{ fontSize: 12.5, opacity: 0.6, margin: 0, maxWidth: "52ch" }} aria-live="polite">
            {saved
              ? "Saved to your collection on this device."
              : "A concept box — it is saved locally, and nothing is ordered or sold here."}
          </p>
        </div>
      </div>
    </section>
  );
}
