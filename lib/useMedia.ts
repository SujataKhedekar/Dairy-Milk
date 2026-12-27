"use client";

import { useCallback, useSyncExternalStore } from "react";

/**
 * A media query as a React value. useSyncExternalStore gives the right answer
 * on the first client render — discovering it in an effect means the component
 * can paint once with the wrong answer, and under load that wrong frame can
 * last for seconds.
 */
export function useMedia(query: string, serverValue = false) {
  const subscribe = useCallback(
    (cb: () => void) => {
      const mq = window.matchMedia(query);
      mq.addEventListener("change", cb);
      return () => mq.removeEventListener("change", cb);
    },
    [query],
  );
  const get = useCallback(() => window.matchMedia(query).matches, [query]);
  const getServer = useCallback(() => serverValue, [serverValue]);
  return useSyncExternalStore(subscribe, get, getServer);
}

export const usePrefersReducedMotion = () => useMedia("(prefers-reduced-motion: reduce)");

const noSubscribe = () => () => undefined;

/**
 * Whether this tab has already watched the opening. Read the same way as a
 * media query so the very first client render knows the answer, instead of
 * finding out in an effect that can be starved behind scene set-up.
 */
export function useSeenIntro() {
  return useSyncExternalStore(
    noSubscribe,
    () => {
      try {
        return sessionStorage.getItem("cdm-intro") === "1";
      } catch {
        return false;
      }
    },
    () => false,
  );
}
export const useFinePointer = () => useMedia("(pointer: fine)");
