"use client";

import { useRef, useState } from "react";
import { TASTES, tasteCount, type TasteId } from "@/data/products";
import { crumbs } from "@/lib/fly";
import { play } from "@/lib/sound";
import { useExperience } from "./ctx";
import { BitSprite } from "./Sprite";

/**
 * The flavour filter, moulded as a bar of chocolate.
 *
 * Each taste is a square. Picking one snaps it off the slab — it lifts out of
 * its cavity, drops crumbs and keeps the ingredient it stands for. Nothing is
 * hidden behind an icon: every square carries its word, its count and, on
 * hover or focus, the line that explains it. The control is a plain group of
 * toggle buttons underneath, so it works from the keyboard and reads correctly
 * to a screen reader.
 */
export default function TasteFilter({
  picked,
  onToggle,
  onClear,
  matches,
}: {
  picked: TasteId[];
  onToggle: (id: TasteId) => void;
  onClear: () => void;
  matches: number;
}) {
  const { reduced, sound, cursorLabel } = useExperience();
  const [hover, setHover] = useState<TasteId | null>(null);
  const slab = useRef<HTMLDivElement>(null);

  const hovered = TASTES.find((t) => t.id === hover);
  const names = TASTES.filter((t) => picked.includes(t.id)).map((t) => t.label);
  const hint = hovered
    ? hovered.note
    : names.length
      ? `${names.join(" · ")} — tap a square again to put it back.`
      : "Six ways in. Break off as many as you like.";

  return (
    <div className={`palate${picked.length ? " picking" : ""}`}>
      <div className="palate-head">
        <p className="palate-kicker">
          <span className="palate-dot" aria-hidden />
          Break off a taste
        </p>
        <div className="palate-side">
          <p className="palate-read" role="status" aria-live="polite">
            <b>{matches}</b>
            <span>
              {matches === 1 ? "bar" : "bars"} {picked.length ? "match" : "in the family"}
            </span>
          </p>
          <button
            type="button"
            className="palate-clear"
            onClick={() => {
              onClear();
              play("rustle", sound);
            }}
            disabled={!picked.length}
            onPointerEnter={() => cursorLabel("Reset")}
            onMouseLeave={() => cursorLabel(null)}
          >
            Put them back
          </button>
        </div>
      </div>

      <div className="palate-slab" ref={slab} role="group" aria-label="Filter the bars by taste">
        <span className="palate-foil" aria-hidden />
        {TASTES.map((t) => {
          const on = picked.includes(t.id);
          const n = tasteCount(t.id);
          return (
            <button
              key={t.id}
              type="button"
              className={`sqr${on ? " on" : ""}`}
              aria-pressed={on}
              onClick={(e) => {
                if (!on) crumbs(e.currentTarget, reduced, 9);
                play(on ? "click" : "snap", sound);
                onToggle(t.id);
              }}
              onPointerEnter={() => {
                setHover(t.id);
                cursorLabel(on ? "Put back" : "Break");
              }}
              onPointerLeave={() => setHover(null)}
              onMouseLeave={() => cursorLabel(null)}
              onFocus={() => setHover(t.id)}
              onBlur={() => setHover(null)}
            >
              <span className="sqr-pit" aria-hidden />
              <span className="sqr-top">
                <BitSprite name={t.bit} className="sqr-bit" />
                <span className="sqr-word">{t.label}</span>
                <span className="sqr-n">{n}</span>
                {/* The visible label is "Caramel 2"; the accessible name has to
                    contain it, so the rest of the detail is appended, not
                    substituted (WCAG 2.5.3). */}
                <span className="sr-only">
                  {`, ${t.note}, ${n} ${n === 1 ? "bar" : "bars"}`}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      <p className="palate-hint" key={hint}>
        {hint}
      </p>
    </div>
  );
}
