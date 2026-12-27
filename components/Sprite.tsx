"use client";

import { CSSProperties } from "react";
import { INGREDIENT_BOX, WRAPPER_BOX, cssCrop, padBox, type Box, type IngredientName } from "@/lib/atlas";
import type { FlavourId } from "@/data/products";

/**
 * A crop of a supplied sheet, shown as a CSS background. The sheet is fetched
 * once by the browser and shared by every sprite on the page; nothing is sliced
 * into separate files and the artwork keeps its own aspect ratio.
 */
export function WrapperSprite({
  id,
  className = "",
  style,
  label,
}: {
  id: FlavourId;
  className?: string;
  style?: CSSProperties;
  label?: string;
}) {
  const box = padBox(WRAPPER_BOX[id] as Box, 4, "wrappers");
  return (
    <div
      className={`sp ${className}`}
      role={label ? "img" : "presentation"}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      style={{ ...cssCrop(box, "wrappers"), aspectRatio: `${box[2]} / ${box[3]}`, ...style }}
    />
  );
}

export function BitSprite({
  name,
  className = "",
  style,
}: {
  name: IngredientName;
  className?: string;
  style?: CSSProperties;
}) {
  const box = INGREDIENT_BOX[name] as Box;
  return (
    <div
      className={`sp ${className}`}
      aria-hidden
      style={{ ...cssCrop(box, "ingredients"), aspectRatio: `${box[2]} / ${box[3]}`, ...style }}
    />
  );
}
