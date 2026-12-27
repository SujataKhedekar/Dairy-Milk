"use client";

import { createContext, useContext } from "react";
import type { FlavourId } from "@/data/products";
import type { World } from "@/three/world";

export type CartLine = { id: FlavourId; kind: "bar" | "box"; items?: FlavourId[]; key: string };

export type Ctx = {
  active: number;
  goTo: (to: number, fromUser?: boolean) => void;
  step: (delta: number) => void;
  autoplay: boolean;
  setAutoplay: (v: boolean) => void;
  worldRef: React.RefObject<World | null>;
  reduced: boolean;
  webgl: boolean;
  sound: boolean;
  setSound: (v: boolean) => void;
  cart: CartLine[];
  addBar: (id: FlavourId, from: HTMLElement | null) => void;
  addBox: (ids: FlavourId[], from: HTMLElement[]) => void;
  removeLine: (key: string) => void;
  basketRef: React.RefObject<HTMLButtonElement | null>;
  openDrawer: () => void;
  openDetail: (id: FlavourId) => void;
  cursorLabel: (label: string | null) => void;
  broken: number;
  setBroken: (n: number) => void;
};

export const ExperienceCtx = createContext<Ctx | null>(null);

export function useExperience() {
  const c = useContext(ExperienceCtx);
  if (!c) throw new Error("useExperience must be used inside the experience");
  return c;
}
