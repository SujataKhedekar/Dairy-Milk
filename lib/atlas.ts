/**
 * Sprite-sheet geometry for the supplied Dairy Milk concept kit.
 *
 * Every box is a top-left source-pixel rectangle [x, y, width, height] taken
 * verbatim from the kit's atlas.json. Each sheet is loaded exactly once and
 * cropped at runtime — as a CSS `background-position` crop for DOM sprites and
 * as a canvas `drawImage` crop for WebGL textures — so the artwork is never
 * re-hosted, re-cut or re-encoded per flavour.
 */

export type Box = readonly [x: number, y: number, w: number, h: number];

export const SHEETS = {
  wrappers: { src: "/assets/wrappers.webp", w: 1024, h: 1536 },
  ingredients: { src: "/assets/ingredients.webp", w: 1254, h: 1254 },
  milk: { src: "/assets/milk.webp", w: 1536, h: 1024 },
  slab: { src: "/assets/slab.webp", w: 1774, h: 887 },
} as const;

export type SheetName = keyof typeof SHEETS;

export const WRAPPER_BOX = {
  original: [23, 38, 978, 281],
  caramel: [23, 332, 978, 298],
  "fruit-nut": [23, 645, 978, 285],
  "whole-nut": [23, 943, 978, 284],
  oreo: [23, 1241, 978, 285],
} as const satisfies Record<string, Box>;

export const INGREDIENT_BOX = {
  chocolate: [0, 0, 418, 418],
  broken: [418, 0, 418, 418],
  caramel: [836, 0, 418, 418],
  hazelnut: [0, 418, 418, 418],
  almond: [418, 418, 418, 418],
  raisin: [836, 418, 418, 418],
  cookie: [0, 836, 418, 418],
  "cookie-piece": [418, 836, 418, 418],
  shavings: [836, 836, 418, 418],
} as const satisfies Record<string, Box>;

export type IngredientName = keyof typeof INGREDIENT_BOX;

export const MILK_BOX: Box = [0, 0, 1536, 1024];
export const SLAB_BOX: Box = [0, 0, 1774, 887];

/** Grow a box by `pad` source pixels on every side, clamped to the sheet. */
export function padBox(box: Box, pad: number, sheet: SheetName): Box {
  const s = SHEETS[sheet];
  const x = Math.max(0, box[0] - pad);
  const y = Math.max(0, box[1] - pad);
  return [x, y, Math.min(s.w - x, box[2] + pad * 2), Math.min(s.h - y, box[3] + pad * 2)];
}

/**
 * CSS crop for an element whose own box matches the crop's aspect ratio.
 * background-size scales the sheet so the crop fills the element; the
 * percentage background-position then slides the right region into view.
 */
export function cssCrop(box: Box, sheet: SheetName) {
  const s = SHEETS[sheet];
  const [x, y, w, h] = box;
  const px = s.w === w ? 0 : (x / (s.w - w)) * 100;
  const py = s.h === h ? 0 : (y / (s.h - h)) * 100;
  return {
    backgroundImage: `url(${s.src})`,
    backgroundSize: `${(s.w / w) * 100}% ${(s.h / h) * 100}%`,
    backgroundPosition: `${px}% ${py}%`,
    backgroundRepeat: "no-repeat" as const,
  };
}

/** Normalised UV rect (origin bottom-left, as WebGL wants it) for a crop. */
export function uvRect(box: Box, sheet: SheetName) {
  const s = SHEETS[sheet];
  const [x, y, w, h] = box;
  return { u0: x / s.w, v0: 1 - (y + h) / s.h, u1: (x + w) / s.w, v1: 1 - y / s.h };
}

/** Draw a crop of an already-loaded sheet into its own same-sized canvas. */
export function cropToCanvas(img: HTMLImageElement, box: Box, sheet: SheetName, scale = 1): HTMLCanvasElement {
  const s = SHEETS[sheet];
  // The decoded image may be served at a different pixel size than the atlas
  // was authored at; rescale the source rect rather than assuming 1:1.
  const k = img.naturalWidth / s.w;
  const [x, y, w, h] = box;
  const cv = document.createElement("canvas");
  cv.width = Math.max(2, Math.round(w * scale));
  cv.height = Math.max(2, Math.round(h * scale));
  const ctx = cv.getContext("2d")!;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, x * k, y * k, w * k, h * k, 0, 0, cv.width, cv.height);
  return cv;
}

const cache = new Map<string, Promise<HTMLImageElement>>();

/**
 * Load a sheet once per document.
 *
 * Deliberately *not* a CORS request: the sheets are served from this origin,
 * so the canvas is never tainted anyway, and asking for CORS would give the
 * image a different cache key from the identical CSS `background-image`
 * request — which makes the browser download the same file twice.
 * Serving these from another origin would mean restoring `crossOrigin`.
 */
export function loadSheet(sheet: SheetName): Promise<HTMLImageElement> {
  const key = SHEETS[sheet].src;
  let p = cache.get(key);
  if (!p) {
    p = new Promise((resolve, reject) => {
      const img = new Image();
      img.decoding = "async";
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error(`Could not load ${key}`));
      img.src = key;
    });
    cache.set(key, p);
  }
  return p;
}
