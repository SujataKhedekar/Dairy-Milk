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
 * Build a box of three.
 *
 * The box is an open gift box seen from above: the lid stays hinged open
 * behind the tray, because closing it would hide the one thing the visitor
 * just chose, and the ribbon wraps the outside of the tray and passes behind
 * the paper liner, the way a ribbon on a real box does.
 *
 * One rule runs the whole interaction: the slot that will receive the next
 * pick always wears a gold marker. Nothing is ever a guess, and a pick is
 * never a dead end — with a full box the marker names what is about to be
 * swapped out instead of silently doing nothing.
 *
 * Everything is keyboard-reachable: drag-and-drop is an extra, never the only
 * way in. The selection persists locally so a visitor can come back to it.
 */
export default function BuildBox() {
  const { active, reduced, sound, addBox, cursorLabel } = useExperience();
  const [slots, setSlots] = useState<Slots>([null, null, null]);
  const [touched, setTouched] = useState(false);
  const [saved, setSaved] = useState(false);
  const [dragOver, setDragOver] = useState(-1);
  /** Which slot a pick replaces once there is no empty one left. */
  const [swapAt, setSwapAt] = useState(0);
  /** Roving tabindex across the flavour row, so it is one tab stop. */
  const [cursor, setCursor] = useState(0);
  /** Spoken, not shown: the running commentary for screen readers. */
  const [said, setSaid] = useState("");
  const sec = useRef<HTMLElement>(null);
  const boxEl = useRef<HTMLDivElement>(null);
  const slotRefs = useRef<(HTMLDivElement | null)[]>([]);
  const thumbRefs = useRef<(HTMLButtonElement | null)[]>([]);
  /** A slot whose button should take focus once React has re-rendered it. */
  const wantFocus = useRef(-1);

  const filled = slots.filter(Boolean).length;
  const full = filled === 3;
  const firstEmpty = slots.findIndex((s) => s === null);
  const target = firstEmpty >= 0 ? firstEmpty : swapAt;
  const counts = PRODUCTS.map((p) => slots.filter((s) => s === p.id).length);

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
    const timers: number[] = [];
    const suggest = () => {
      if (done) return;
      done = true;
      const picks = [0, 1, 2].map((k) => PRODUCTS[(active + k) % PRODUCTS.length].id);
      picks.forEach((id, i) =>
        timers.push(window.setTimeout(
          () =>
            setSlots((cur) => {
              const n = [...cur];
              n[i] = id;
              return n;
            }),
          reduced ? 0 : 240 + i * 160,
        )),
      );
    };
    const fill = (e: Event) => {
      if ((e as CustomEvent<string>).detail === "box") suggest();
    };
    window.addEventListener("cdm:reveal", fill);
    // Landing straight on this section — a refresh partway down the page —
    // means the reveal has already happened and no event is coming.
    if (sec.current?.classList.contains("reveal-on")) suggest();
    return () => {
      timers.forEach(window.clearTimeout);
      window.removeEventListener("cdm:reveal", fill);
    };
  }, [active, touched, reduced]);

  // Taking a bar out unmounts the button that was pressed. Put focus on the
  // empty slot it leaves behind rather than dropping it on the document.
  useEffect(() => {
    const i = wantFocus.current;
    if (i < 0) return;
    wantFocus.current = -1;
    slotRefs.current[i]?.querySelector("button")?.focus();
  }, [slots]);

  // The saved note is a confirmation, not a permanent label.
  useEffect(() => {
    if (!saved) return;
    const t = window.setTimeout(() => setSaved(false), 6000);
    return () => window.clearTimeout(t);
  }, [saved]);

  const write = (next: Slots, keepNote = false) => {
    setSlots(next);
    setTouched(true);
    if (!keepNote) setSaved(false);
    try {
      localStorage.setItem(STORE, JSON.stringify(next));
    } catch {
      /* private mode: the box still works for this visit */
    }
  };

  const add = (id: FlavourId, at?: number) => {
    const i = at ?? target;
    if (i < 0 || i > 2) return;
    const n = [...slots];
    const gone = n[i];
    n[i] = id;
    write(n);
    play("click", sound);
    // Move the marker on, so pressing a second flavour fills the next slot
    // instead of overwriting the one that just changed.
    setSwapAt((i + 1) % 3);
    const nowFull = n.every(Boolean);
    const what =
      gone === id
        ? `${byId(id).name} is already in slot ${i + 1}`
        : gone
          ? `${byId(id).name} replaced ${byId(gone).name} in slot ${i + 1}`
          : `${byId(id).name} added to slot ${i + 1}`;
    setSaid(`${what}. ` + (nowFull ? "The box is complete." : `${n.filter(Boolean).length} of 3.`));
    if (nowFull) {
      play("close", sound);
      sparkle(boxEl.current, reduced);
    }
  };

  const clearSlot = (i: number) => {
    const gone = slots[i];
    const n = [...slots];
    n[i] = null;
    write(n);
    play("click", sound);
    // The gap is where the next pick belongs; say so, and go there.
    setSwapAt(i);
    wantFocus.current = i;
    setSaid(`${gone ? byId(gone).name : "Bar"} taken out of slot ${i + 1}. ${n.filter(Boolean).length} of 3.`);
  };

  const reset = () => {
    write([null, null, null]);
    setSwapAt(0);
    setSaid("The box is empty again.");
  };

  const commit = () => {
    if (!full) {
      // Not a dead end: the button says what is missing, so take them to it.
      slotRefs.current[Math.max(0, firstEmpty)]?.querySelector("button")?.focus();
      setSaid(`${3 - filled} still to pick.`);
      return;
    }
    const picked = slots.filter(Boolean) as FlavourId[];
    const els = slotRefs.current
      .map((el) => el?.querySelector<HTMLElement>(".sp") ?? null)
      .filter((e): e is HTMLElement => !!e);
    addBox(picked, els);
    setSaid("Saved to your collection.");
    window.setTimeout(() => {
      write([null, null, null], true);
      setSwapAt(0);
      setSaved(true);
    }, 700);
  };

  /** Left and right walk the flavour row; up and down do too once it wraps. */
  const onPickKey = (e: React.KeyboardEvent, i: number) => {
    const last = PRODUCTS.length - 1;
    let to = -1;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") to = i === last ? 0 : i + 1;
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") to = i === 0 ? last : i - 1;
    else if (e.key === "Home") to = 0;
    else if (e.key === "End") to = last;
    if (to < 0) return;
    e.preventDefault();
    setCursor(to);
    thumbRefs.current[to]?.focus();
  };

  const glow = byId((slots.filter(Boolean)[filled - 1] as FlavourId) ?? PRODUCTS[active].id).accent;

  const status = full
    ? touched
      ? "Your trio is ready"
      : "Our suggestion — swap in anything you like"
    : filled === 0
      ? "Three bars make a box"
      : `${3 - filled} more to pick`;

  return (
    <section id="box" data-reveal ref={sec} aria-labelledby="box-h">
      <div className="box-wrap">
        <div className="box-side">
          <h2 className="sec-head disp" id="box-h">
            <span className="ln">
              <span>Good things</span>
            </span>
            <span className="ln">
              <span>come in threes.</span>
            </span>
          </h2>
          <p className="sec-lede">
            Three bars, one box. Pick the ones you would actually want to find inside.
          </p>
        </div>

        <div className={`giftbox${full ? " full" : ""}`} ref={boxEl}>
          <div
            className={`giftglow${full ? " pulse" : ""}`}
            style={{ ["--g" as string]: `${glow}b8` }}
            aria-hidden
          />
          <div className="box-stage">
            <div className="box-lid" aria-hidden>
              <span>A little box of joy</span>
            </div>
            <div className="box-body">
              <div className="ribbon" aria-hidden />
              <div className="box-liner">
                {slots.map((s, i) => {
                  const shared = {
                    ref: (el: HTMLDivElement | null) => {
                      slotRefs.current[i] = el;
                    },
                    onDragOver: (e: React.DragEvent) => {
                      e.preventDefault();
                      setDragOver(i);
                    },
                    onDragLeave: () => setDragOver(-1),
                    onDrop: (e: React.DragEvent) => {
                      e.preventDefault();
                      setDragOver(-1);
                      const id = e.dataTransfer.getData("text/plain") as FlavourId;
                      if (PRODUCTS.some((p) => p.id === id)) add(id, i);
                    },
                    className:
                      `slot${s ? " filled" : " empty"}` +
                      `${dragOver === i ? " over" : ""}${target === i ? " next" : ""}`,
                  };

                  // An empty slot is nothing but a target, so it is the button
                  // itself. A filled one holds the remove button instead —
                  // never a button inside a button.
                  if (!s) {
                    return (
                      <div key={i} {...shared}>
                        <button
                          type="button"
                          className="slot-fill"
                          aria-label={`Slot ${i + 1}, empty. Choose it for your next pick.`}
                          onClick={() => {
                            setSwapAt(i);
                            thumbRefs.current[cursor]?.focus();
                          }}
                          onMouseEnter={() => cursorLabel("Fill")}
                          onMouseLeave={() => cursorLabel(null)}
                        >
                          <span className="slot-plus" aria-hidden>
                            +
                          </span>
                          <span className="slot-tag" aria-hidden>
                            {dragOver === i ? "Drop it in" : `Slot ${i + 1}`}
                          </span>
                        </button>
                      </div>
                    );
                  }

                  return (
                    <div key={i} {...shared}>
                      <WrapperSprite id={s} className="sp" label={`${byId(s).name} in slot ${i + 1}`} />
                      <button
                        className="slot-x"
                        type="button"
                        aria-label={`Take ${byId(s).name} out of slot ${i + 1}`}
                        onClick={() => clearSlot(i)}
                        onMouseEnter={() => cursorLabel("Remove")}
                        onMouseLeave={() => cursorLabel(null)}
                      >
                        <svg viewBox="0 0 20 20" aria-hidden focusable="false">
                          <path
                            d="M6 6l8 8M14 6l-8 8"
                            stroke="currentColor"
                            strokeWidth="2.1"
                            strokeLinecap="round"
                          />
                        </svg>
                      </button>
                    </div>
                  );
                })}
              </div>
              <div className="box-bow" aria-hidden>
                <i />
              </div>
            </div>
          </div>
        </div>

        <div className="box-pick">
          <p className="box-status">
            <span className="meter" aria-hidden>
              {slots.map((s, i) => (
                <i key={i} className={s ? "on" : ""} />
              ))}
            </span>
            {status}
          </p>

          <div className="thumbs" role="toolbar" aria-label="Flavours to put in the box">
            {PRODUCTS.map((p, i) => (
              <button
                key={p.id}
                className={`thumb${counts[i] > 0 ? " in" : ""}`}
                type="button"
                draggable
                tabIndex={i === cursor ? 0 : -1}
                ref={(el) => {
                  thumbRefs.current[i] = el;
                }}
                onDragStart={(e) => e.dataTransfer.setData("text/plain", p.id)}
                onKeyDown={(e) => onPickKey(e, i)}
                onFocus={() => setCursor(i)}
                onClick={() => add(p.id)}
                onMouseEnter={() => cursorLabel("Pick")}
                onMouseLeave={() => cursorLabel(null)}
                aria-label={
                  `Put ${p.name} in slot ${target + 1}` +
                  (slots[target] ? `, replacing ${byId(slots[target]).name}` : "") +
                  (counts[i] > 0 ? `. ${counts[i]} already in the box` : "")
                }
                style={{ ["--c1" as string]: p.bg, ["--c2" as string]: p.deep, ["--ac" as string]: p.accent }}
              >
                <span className="sw">
                  <WrapperSprite id={p.id} className="sp" />
                  {counts[i] > 1 && (
                    <span className="cnt" aria-hidden>
                      ×{counts[i]}
                    </span>
                  )}
                </span>
                <span className="tname">{p.display.join(" ")}</span>
              </button>
            ))}
          </div>

          <p className="pick-hint">
            Press a bar to add it, or drag one onto a slot. The gold marker shows where your
            next pick lands — and the arrow keys walk the row.
          </p>

          <div className="box-actions">
            <button
              className={`btn gold${full ? "" : " waiting"}`}
              data-magnetic
              type="button"
              onClick={commit}
            >
              {full ? "Save my selection" : `Pick ${3 - filled} more`}
            </button>
            <button className="btn ghost" type="button" onClick={reset} disabled={filled === 0}>
              Start again
            </button>
          </div>

          <p className={`box-note${saved ? " on" : ""}`}>
            {saved
              ? "Saved to your collection on this device."
              : "A concept box — it is saved locally, and nothing is ordered or sold here."}
          </p>
        </div>
      </div>

      <p className="sr-only" aria-live="polite">
        {said}
      </p>
    </section>
  );
}
