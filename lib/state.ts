import { PRODUCTS, type FlavourId } from "@/data/products";

/**
 * One mutable record every system reads and writes. React owns the *discrete*
 * parts of it (which flavour, what is in the box) and republishes them through
 * `subscribe`; the WebGL loop owns the continuous parts and never asks React to
 * re-render — that keeps the frame loop free of component work entirely.
 */
export type Stage =
  | "intro"
  | "hero"
  | "unwrap"
  | "break"
  | "milk"
  | "flavours"
  | "box"
  | "share";

export type BoxSlot = FlavourId | null;

export type Experience = {
  /** Fractional carousel position; integer values sit a bar dead centre. */
  pos: number;
  /** The bar the whole page follows. */
  target: number;
  /** Index of the live flavour (= target wrapped into range). */
  active: number;
  /** Scroll-derived journey progress, 0 at the hero, 1 at the collection. */
  journey: number;
  stage: Stage;
  /** 0 = sealed, 1 = fully peeled. */
  unwrap: number;
  /** 0 = slab whole, 1 = chunks scattered for the storm. */
  scatter: number;
  /** Ingredient-storm progress. */
  storm: number;
  /** Milk ribbon progress. */
  milk: number;
  /** Which chunks the visitor has broken off. */
  broken: Set<number>;
  /** Chunk under the pointer, or -1. */
  hovered: number;
  /** Pointer in -1..1 across the viewport, smoothed. */
  px: number;
  py: number;
  reduced: boolean;
  sound: boolean;
  quality: "high" | "low";
  ready: boolean;
  introDone: boolean;
  /** Pixels the page has been scrolled, written once per frame. */
  scroll: number;
  vw: number;
  vh: number;
  time: number;
};

export const X: Experience = {
  pos: 0,
  target: 0,
  active: 0,
  journey: 0,
  stage: "intro",
  unwrap: 0,
  scatter: 0,
  storm: 0,
  milk: 0,
  broken: new Set<number>(),
  hovered: -1,
  px: 0,
  py: 0,
  reduced: false,
  sound: false,
  quality: "high",
  ready: false,
  introDone: false,
  scroll: 0,
  vw: 1440,
  vh: 900,
  time: 0,
};

export const flavourAt = (i: number) => PRODUCTS[((i % PRODUCTS.length) + PRODUCTS.length) % PRODUCTS.length];
export const activeFlavour = () => flavourAt(X.active);

type Handler = (payload?: unknown) => void;
const bus = new Map<string, Set<Handler>>();

export function on(event: string, fn: Handler) {
  let set = bus.get(event);
  if (!set) bus.set(event, (set = new Set()));
  set.add(fn);
  return () => set!.delete(fn);
}

export function emit(event: string, payload?: unknown) {
  bus.get(event)?.forEach((fn) => fn(payload));
}

/** Events used across the app, kept in one place so they stay spelled right. */
export const EV = {
  flavour: "flavour",      // active flavour changed -> index
  intro: "intro:done",
  broke: "chunk:broke",    // a chunk was snapped off -> index
  restored: "chunk:restored",
  addToBox: "box:add",     // -> FlavourId
  cart: "cart:changed",
  ready: "scene:ready",
  resize: "scene:resize",
} as const;
