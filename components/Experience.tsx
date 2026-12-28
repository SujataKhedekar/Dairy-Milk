"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Lenis from "lenis";
import { PRODUCTS, type FlavourId } from "@/data/products";
import { WrapperSprite } from "./Sprite";
import { SLAB_BOX, cssCrop } from "@/lib/atlas";
import { GLIDE, clamp, lerp } from "@/lib/math";
import { flyToCart } from "@/lib/fly";
import { play } from "@/lib/sound";
import { X } from "@/lib/state";
import { useFinePointer, usePrefersReducedMotion, useSeenIntro } from "@/lib/useMedia";
import type { World } from "@/three/world";
import { ExperienceCtx, type CartLine, type Ctx } from "./ctx";
import Break from "./Break";
import BuildBox from "./BuildBox";
import Collection from "./Collection";
import Cursor from "./Cursor";
import { CollectionDrawer, DetailModal } from "./Drawer";
import Hero from "./Hero";
import Intro from "./Intro";
import { BitSprite } from "./Sprite";
import useMagnetic from "./Magnetic";
import MilkSection from "./MilkSection";
import Nav from "./Nav";
import ShareJoy from "./ShareJoy";
import SiteFooter from "./SiteFooter";
import Unwrap, { UNWRAP_STAGES, stageIcons } from "./Unwrap";

const AUTOPLAY_MS = 8500;
const mod5 = (n: number) => ((n % 5) + 5) % 5;
const INSIDE_LINE: Record<string, string> = {
  plain: "Just chocolate, all the way down.",
  caramel: "Soft golden caramel.",
  hazelnut: "A whole roasted hazelnut.",
  fruitnut: "Raisins and almonds.",
  oreo: "Cookie pieces and cream.",
};
const NAV_IDS = ["hero", "unwrap", "break", "milk", "flavours", "box", "share"];

export default function Experience() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const worldRef = useRef<World | null>(null);
  const heroRef = useRef<HTMLElement>(null);
  const arcRef = useRef<HTMLDivElement>(null);
  const revealRef = useRef<HTMLDivElement>(null);
  const navRef = useRef<HTMLElement>(null);
  const basketRef = useRef<HTMLButtonElement>(null);
  const unwrapRef = useRef<HTMLElement>(null);
  const unwrapBox = useRef<HTMLDivElement>(null);
  const breakRef = useRef<HTMLElement>(null);
  const breakBox = useRef<HTMLDivElement>(null);
  const breakHit = useRef<HTMLDivElement>(null);
  const milkRef = useRef<HTMLElement>(null);
  const milkBox = useRef<HTMLDivElement>(null);
  const milkWash = useRef<HTMLDivElement>(null);
  const flavRef = useRef<HTMLElement>(null);
  const cardRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const frontRef = useRef<HTMLDivElement>(null);
  const progressRef = useRef<HTMLDivElement>(null);
  const lenisRef = useRef<Lenis | null>(null);

  // Read synchronously: the whole opening depends on getting this right on
  // the very first client render.
  const reduced = usePrefersReducedMotion();
  const finePointer = useFinePointer();
  const [webgl, setWebgl] = useState(true);
  const [glEpoch, setGlEpoch] = useState(0);
  // Nothing about the opening may wait on an effect: under heavy scene set-up
  // a state update scheduled there can be starved for seconds, and the page
  // would sit behind a finished intro with its controls still faded out.
  const seenIntro = useSeenIntro();
  const [enteredState, setEntered] = useState(false);
  const [introDoneState, setIntroDone] = useState(false);
  const [active, setActive] = useState(0);
  const [sound, setSound] = useState(false);
  const [autoplayPref, setAutoplay] = useState(true);
  const autoplay = autoplayPref && !reduced;
  const [cart, setCart] = useState<CartLine[]>([]);
  const [badgePop, setBadgePop] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [detail, setDetail] = useState<FlavourId | null>(null);
  const [label, setLabel] = useState<string | null>(null);
  const [broken, setBroken] = useState(0);
  const [link, setLink] = useState("hero");
  const [onCream, setOnCream] = useState(false);
  const [stage, setStage] = useState<"hero" | "unwrap" | "break" | "milk" | "rest">("hero");
  const [step, setStep] = useState(0);

  const skipIntro = seenIntro || reduced;
  const entered = enteredState || skipIntro;
  const introDone = introDoneState || skipIntro;

  const navSections = useRef<ReadonlyArray<readonly [string, HTMLElement]>>([]);
  const revealsDone = useRef(false);
  const tween = useRef<{ from: number; to: number; t0: number; dur: number } | null>(null);
  const revealT = useRef<{ t0: number; colour: string; deep: string; accent: string } | null>(null);
  const lastInteract = useRef(0);
  const soundRef = useRef(sound);
  useEffect(() => {
    soundRef.current = sound;
  }, [sound]);

  useMagnetic(finePointer && !reduced);

  /* ------------------------------------------------- capability detection */
  // Publish the preference to the shared store the frame loop reads.
  useEffect(() => {
    X.reduced = reduced;
  }, [reduced]);

  useEffect(() => {
    document.body.classList.toggle("fine-pointer", finePointer);
  }, [finePointer]);

  // Only hide a card's flat artwork when there is a 3D bar to stand in for it.
  useEffect(() => {
    if (!webgl) document.body.classList.remove("gl");
  }, [webgl]);

  useEffect(() => {
    // A flavour can be deep-linked; nothing else travels in the URL.
    const q = new URLSearchParams(location.search).get("flavour");
    const i = PRODUCTS.findIndex((p) => p.id === q);
    if (i >= 0) {
      X.target = i;
      X.pos = i;
      X.active = i;
      // eslint-disable-next-line react-hooks/set-state-in-effect -- reading the deep link once on mount
      setActive(i);
    }
  }, []);

  /* ------------------------------------------------------------ the scene */
  useEffect(() => {
    if (!webgl || !canvas.current) return;
    let world: World | null = null;
    let cancelled = false;

    const anchors = {
      hero: heroRef.current,
      unwrap: unwrapRef.current,
      unwrapBox: unwrapBox.current,
      brk: breakRef.current,
      brkBox: breakBox.current,
      milk: milkRef.current,
      milkBox: milkBox.current,
      flavours: flavRef.current,
      card: (id: string) => cardRefs.current[id]?.querySelector<HTMLElement>(".pk") ?? cardRefs.current[id] ?? null,
    };

    // The WebGL module is only fetched once we know the device can run it.
    import("@/three/world")
      .then(({ World: W }) => {
        if (cancelled || !canvas.current) return;
        const probe = document.createElement("canvas");
        if (!(probe.getContext("webgl2") ?? probe.getContext("webgl"))) {
          setWebgl(false);
          return;
        }
        world = new W(canvas.current, anchors);
        worldRef.current = world;
        // Handy for visual QA; harmless in production.
        (window as unknown as { __cdm?: unknown }).__cdm = world;
        return world.init();
      })
      .catch(() => setWebgl(false));

    const resize = () => {
      world?.resize();
      if (canvas.current) canvas.current.style.height = `${window.innerHeight}px`;
    };
    resize();
    window.addEventListener("resize", resize);
    window.addEventListener("orientationchange", resize);

    // Losing the context is recoverable: keep the canvas, tear the scene down
    // and build it again on the next epoch. Only give up if it never returns.
    let giveUp = 0;
    const lost = (e: Event) => {
      e.preventDefault();
      X.ready = false;
      world?.dispose();
      worldRef.current = null;
      world = null;
      giveUp = window.setTimeout(() => setWebgl(false), 6000);
    };
    const restored = () => {
      window.clearTimeout(giveUp);
      setGlEpoch((n) => n + 1);
    };
    const el = canvas.current;
    el.addEventListener("webglcontextlost", lost);
    el.addEventListener("webglcontextrestored", restored);

    return () => {
      window.clearTimeout(giveUp);
      el?.removeEventListener("webglcontextrestored", restored);
      cancelled = true;
      window.removeEventListener("resize", resize);
      window.removeEventListener("orientationchange", resize);
      el?.removeEventListener("webglcontextlost", lost);
      world?.dispose();
      worldRef.current = null;
    };
  }, [webgl, glEpoch]);

  /* --------------------------------------------- flavour change mechanics */

  const applyColours = useCallback((i: number) => {
    const p = PRODUCTS[mod5(i)];
    const r = document.documentElement;
    r.style.setProperty("--flav", p.bg);
    r.style.setProperty("--flav-deep", p.deep);
    r.style.setProperty("--accent", p.accent);
  }, []);

  const startReveal = useCallback(
    (i: number) => {
      const p = PRODUCTS[mod5(i)];
      if (reduced || !revealRef.current) {
        applyColours(i);
        return;
      }
      revealRef.current.style.setProperty("--rv", p.bg);
      revealT.current = { t0: performance.now(), colour: p.bg, deep: p.deep, accent: p.accent };
    },
    [reduced, applyColours],
  );

  const commit = useCallback(
    (to: number, user: boolean) => {
      const from = X.pos;
      X.target = to;
      const next = mod5(to);
      const changed = next !== X.active;
      X.active = next;
      setActive(next);
      if (user) lastInteract.current = performance.now();
      if (changed) {
        worldRef.current?.setFlavourTextures();
        startReveal(to);
        play("rustle", soundRef.current);
      }
      if (reduced) {
        X.pos = to;
        tween.current = null;
        applyColours(to);
        return;
      }
      const dist = Math.abs(to - from);
      tween.current = { from, to, t0: performance.now(), dur: 650 + Math.max(0, dist - 1) * 160 };
    },
    [reduced, startReveal, applyColours],
  );

  const stepBy = useCallback((d: number) => commit(Math.round(X.target) + d, true), [commit]);

  const select = useCallback(
    (flavourIndex: number, user = true) => {
      const cur = Math.round(X.target);
      let delta = mod5(flavourIndex - mod5(cur));
      if (delta > 2) delta -= 5;
      commit(cur + delta, user);
    },
    [commit],
  );

  /* ------------------------------------------------- smooth scroll + loop */
  useEffect(() => {
    if (reduced) return;
    const lenis = new Lenis({ duration: 1.05, wheelMultiplier: 0.95, touchMultiplier: 1.6, syncTouch: false });
    lenisRef.current = lenis;
    return () => {
      lenis.destroy();
      lenisRef.current = null;
    };
  }, [reduced]);

  // Section reveals, deliberately not tied to an IntersectionObserver (which
  // can miss a programmatic jump) nor to the WebGL frame rate (which stalls
  // while shaders compile). Runs from the frame loop and on scroll.
  const revealPass = useCallback(() => {
    if (revealsDone.current) return;
    const pending = document.querySelectorAll<HTMLElement>("[data-reveal]:not(.reveal-on)");
    if (!pending.length) {
      revealsDone.current = true;
      return;
    }
    const vh = window.innerHeight;
    for (const el of pending) {
      if (el.getBoundingClientRect().top < vh * 0.82) {
        el.classList.add("reveal-on");
        window.dispatchEvent(new CustomEvent("cdm:reveal", { detail: el.id }));
      }
    }
  }, []);

  useEffect(() => {
    revealPass();
    const onScroll = () => revealPass();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [revealPass]);

  useEffect(() => {
    const pinned: [Exclude<typeof stage, "rest">, React.RefObject<HTMLElement | null>][] = [
      ["unwrap", unwrapRef],
      ["break", breakRef],
      ["milk", milkRef],
    ];
    let raf = 0;
    let last = performance.now();
    let lastStage: typeof stage | "" = "";
    let lastStep = -1;
    let lastLink = "";
    let lastCream = false;

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(64, now - last);
      last = now;
      X.time = now;
      lenisRef.current?.raf(now);
      X.scroll = window.scrollY;
      X.vw = window.innerWidth;
      X.vh = window.innerHeight;

      // carousel tween
      if (tween.current) {
        const t = tween.current;
        const k = clamp((now - t.t0) / t.dur);
        X.pos = lerp(t.from, t.to, GLIDE(k));
        if (k >= 1) tween.current = null;
      }

      // the circular colour reveal, grown from behind the centre bar
      const rv = revealT.current;
      if (rv && revealRef.current && heroRef.current) {
        const k = clamp((now - rv.t0) / 620);
        const e = GLIDE(k);
        const hr = heroRef.current.getBoundingClientRect();
        const cx = hr.width * (hr.width <= 820 ? .5 : .735);
        const cy = hr.height * 0.46;
        const R =
          1.45 *
          Math.max(
            Math.hypot(cx, cy),
            Math.hypot(hr.width - cx, cy),
            Math.hypot(cx, hr.height - cy),
            Math.hypot(hr.width - cx, hr.height - cy),
          );
        const r = R * e;
        const f = Math.max(60, r * 0.35);
        const mask = `radial-gradient(circle at ${cx}px ${cy}px, #000 ${Math.max(0, r - f)}px, transparent ${r}px)`;
        revealRef.current.style.maskImage = mask;
        revealRef.current.style.setProperty("-webkit-mask-image", mask);
        if (k >= 1) {
          const root = document.documentElement;
          root.style.setProperty("--flav", rv.colour);
          root.style.setProperty("--flav-deep", rv.deep);
          root.style.setProperty("--accent", rv.accent);
          revealRef.current.style.setProperty("--rv", "transparent");
          revealRef.current.style.maskImage = "none";
          revealT.current = null;
        }
      }

      worldRef.current?.update(dt);
      if (worldRef.current?.ready && !document.body.classList.contains("gl")) document.body.classList.add("gl");

      /* ---- read phase --------------------------------------------------
         Every layout query is grouped here, before any style is written, so
         the browser lays the page out once a frame instead of three times. */
      if (navSections.current.length === 0) {
        navSections.current = NAV_IDS.map((id) => [id, document.getElementById(id)] as const).filter(
          (e): e is readonly [string, HTMLElement] => !!e[1],
        );
      }
      const heroR = heroRef.current?.getBoundingClientRect();
      let liveStage: typeof stage = "rest";
      let pinY = 0;
      for (const [name, ref] of pinned) {
        const r = ref.current?.getBoundingClientRect();
        if (!r) continue;
        if (r.top < X.vh * 0.5 && r.bottom > X.vh * 0.5) {
          liveStage = name;
          pinY = r.top > 0 ? r.top : r.bottom < X.vh ? r.bottom - X.vh : 0;
        }
      }
      const ur = unwrapRef.current?.getBoundingClientRect();
      const act = ur && ur.height > X.vh ? clamp(-ur.top / (ur.height - X.vh)) : 0;
      let current = "hero";
      for (const [id, el] of navSections.current) {
        if (el.getBoundingClientRect().top <= X.vh * 0.35) current = id;
      }
      const maxScroll = document.documentElement.scrollHeight - X.vh;

      /* ---- write phase ------------------------------------------------ */
      revealPass();
      if (progressRef.current) {
        progressRef.current.style.transform = `scaleX(${maxScroll > 0 ? clamp(X.scroll / maxScroll) : 0})`;
      }
      if (frontRef.current) frontRef.current.style.transform = `translateY(${pinY}px)`;
      if (milkWash.current) milkWash.current.style.opacity = String(Math.sin(Math.PI * clamp(X.milk)) * 0.5);

      if (heroR && heroR.bottom > X.vh * 0.5) liveStage = "hero";
      if (liveStage !== lastStage) {
        lastStage = liveStage;
        setStage(liveStage);
      }
      const nextStep = Math.min(3, Math.floor(act / 0.25));
      if (nextStep !== lastStep) {
        lastStep = nextStep;
        setStep(nextStep);
      }
      const navLink = current === "break" || current === "milk" ? "unwrap" : current === "share" ? "box" : current;
      if (navLink !== lastLink) {
        lastLink = navLink;
        setLink(navLink);
      }
      const cream = current === "flavours";
      if (cream !== lastCream) {
        lastCream = cream;
        setOnCream(cream);
      }

      // autoplay
      if (
        autoplay &&
        !reduced &&
        X.introDone &&
        document.visibilityState === "visible" &&
        heroR &&
        heroR.bottom > X.vh * 0.6 &&
        now - lastInteract.current > AUTOPLAY_MS
      ) {
        lastInteract.current = now;
        commit(Math.round(X.target) + 1, false);
      }
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [autoplay, reduced, commit, revealPass]);

  /* ----------------------------------------------------- hero interaction */
  useEffect(() => {
    const el = arcRef.current;
    if (!el) return;
    let id = -1;
    let x0 = 0;
    let pos0 = 0;
    let moved = false;
    let v = 0;
    let lastX = 0;
    let lastT = 0;

    const slotPx = () => {
      const u = X.vw < 820 ? Math.min(X.vw / 620, X.vh / 1020) : Math.min(X.vw / 1440, X.vh / 900);
      return Math.max(80, 520 * u * (X.vw < 820 ? 0.72 : 1));
    };

    const down = (e: PointerEvent) => {
      if (e.button !== 0) return;
      id = e.pointerId;
      x0 = e.clientX;
      lastX = e.clientX;
      lastT = e.timeStamp;
      pos0 = X.pos;
      moved = false;
      v = 0;
      lastInteract.current = performance.now();
    };
    const move = (e: PointerEvent) => {
      if (id !== e.pointerId) {
        // Only label the cursor while the hero is the thing under the pointer;
        // this handler is on the window, and the later sections set their own.
        const hr = heroRef.current?.getBoundingClientRect();
        if (e.pointerType === "mouse" && hr && hr.bottom > X.vh * 0.5) {
          const hit = worldRef.current?.pickBar(e.clientX, e.clientY);
          setLabel(hit === null || hit === undefined ? "Drag" : hit === 0 ? "Unwrap" : "Pick");
        }
        return;
      }
      const dx = e.clientX - x0;
      if (!moved && Math.abs(dx) > 6) {
        moved = true;
        tween.current = null;
        el.setPointerCapture(id);
        document.body.classList.add("dragging");
      }
      if (!moved) return;
      const dt = Math.max(1, e.timeStamp - lastT);
      v = lerp(v, (lastX - e.clientX) / slotPx() / dt, 0.4);
      lastX = e.clientX;
      lastT = e.timeStamp;
      X.pos = pos0 - dx / slotPx();
      lastInteract.current = performance.now();
    };
    const up = (e: PointerEvent) => {
      if (id !== e.pointerId) return;
      id = -1;
      document.body.classList.remove("dragging");
      if (moved) {
        commit(Math.round(X.pos + clamp(v * 220, -2, 2)), true);
      } else {
        const k = worldRef.current?.pickBar(e.clientX, e.clientY);
        if (k === 0) document.querySelector<HTMLAnchorElement>(".scroll-hint")?.click();
        else if (k != null) stepBy(k);
      }
    };
    const cancel = () => {
      if (id < 0) return;
      id = -1;
      document.body.classList.remove("dragging");
      if (Math.abs(X.pos - Math.round(X.pos)) > 0.02) commit(Math.round(X.pos), true);
    };
    const key = (e: KeyboardEvent) => {
      const r = heroRef.current?.getBoundingClientRect();
      if (!r || r.bottom < X.vh * 0.5) return;
      const t = e.target as HTMLElement;
      if (t && /input|textarea|select/i.test(t.tagName)) return;
      if (e.key === "ArrowRight") {
        e.preventDefault();
        stepBy(1);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        stepBy(-1);
      }
    };
    const leave = () => setLabel(null);

    el.addEventListener("pointerdown", down);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", cancel);
    window.addEventListener("keydown", key);
    el.addEventListener("pointerleave", leave);
    return () => {
      el.removeEventListener("pointerdown", down);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", cancel);
      window.removeEventListener("keydown", key);
      el.removeEventListener("pointerleave", leave);
    };
  }, [commit, stepBy]);

  /* ---------------------------------------------- pointer parallax + chunks */
  useEffect(() => {
    const move = (e: PointerEvent) => {
      if (X.reduced) return;
      X.px = (e.clientX / Math.max(1, X.vw)) * 2 - 1;
      X.py = (e.clientY / Math.max(1, X.vh)) * 2 - 1;
    };
    window.addEventListener("pointermove", move, { passive: true });
    return () => window.removeEventListener("pointermove", move);
  }, []);

  useEffect(() => {
    const el = breakHit.current;
    if (!el) return;
    const move = (e: PointerEvent) => {
      const i = worldRef.current?.pickChunk(e.clientX, e.clientY) ?? -1;
      X.hovered = i;
      if (e.pointerType === "mouse") setLabel(i >= 0 ? (X.broken.has(i) ? "Put back" : "Break") : null);
    };
    const click = (e: PointerEvent) => {
      const i = worldRef.current?.pickChunk(e.clientX, e.clientY) ?? -1;
      if (i < 0) return;
      if (X.broken.has(i)) X.broken.delete(i);
      else {
        X.broken.add(i);
        play("snap", soundRef.current);
      }
      setBroken(X.broken.size);
    };
    const leave = () => {
      X.hovered = -1;
      setLabel(null);
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("click", click as EventListener);
    el.addEventListener("pointerleave", leave);
    return () => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("click", click as EventListener);
      el.removeEventListener("pointerleave", leave);
    };
  }, []);

  /* ------------------------------------------------------------- the cart */
  const bump = useCallback(() => {
    setBadgePop(true);
    window.setTimeout(() => setBadgePop(false), 380);
  }, []);

  const addBar = useCallback(
    (id: FlavourId, from: HTMLElement | null) => {
      flyToCart(from ? [from] : [], basketRef.current, reduced, () => {
        setCart((c) => [...c, { id, kind: "bar", key: `${id}-${Date.now()}-${Math.random()}` }]);
        bump();
        play("click", soundRef.current);
      });
    },
    [reduced, bump],
  );

  const addBox = useCallback(
    (ids: FlavourId[], from: HTMLElement[]) => {
      flyToCart(from, basketRef.current, reduced, () => {
        setCart((c) => [...c, { id: ids[0], kind: "box", items: ids, key: `box-${Date.now()}` }]);
        bump();
      });
    },
    [reduced, bump],
  );

  /* -------------------------------------------------------------- entrance */
  /** Everything outside React that the hero entrance has to do. */
  const beginHero = useCallback(() => {
    X.introDone = true;
    document.body.classList.remove("locked");
    applyColours(X.target);
    if (!reduced) {
      X.pos = X.target - 0.32;
      tween.current = { from: X.pos, to: X.target, t0: performance.now(), dur: 850 };
    }
    lastInteract.current = performance.now();
  }, [reduced, applyColours]);

  /** Called when the intro hands over. */
  const enterHero = useCallback(() => {
    setIntroDone(true);
    setEntered(true);
    beginHero();
  }, [beginHero]);

  useEffect(() => {
    applyColours(X.target);
    if (skipIntro) {
      try {
        sessionStorage.setItem("cdm-intro", "1");
      } catch {
        /* private mode: the intro simply plays again next time */
      }
      beginHero();
    } else {
      document.body.classList.add("locked");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [skipIntro]);

  const scrollTo = useCallback((id: string) => {
    const el = document.getElementById(id);
    if (!el) return;
    if (lenisRef.current) lenisRef.current.scrollTo(el, { offset: 0 });
    else el.scrollIntoView({ behavior: reduced ? "auto" : "smooth" });
  }, [reduced]);

  useEffect(() => {
    const click = (e: MouseEvent) => {
      const a = (e.target as HTMLElement)?.closest?.("a[href^='#']") as HTMLAnchorElement | null;
      if (!a) return;
      const id = a.getAttribute("href")!.slice(1);
      if (!document.getElementById(id)) return;
      e.preventDefault();
      scrollTo(id);
    };
    document.addEventListener("click", click);
    return () => document.removeEventListener("click", click);
  }, [scrollTo]);

  const ctx = useMemo<Ctx>(
    () => ({
      active,
      goTo: (i: number, user = true) => select(i, user),
      step: stepBy,
      worldRef,
      reduced,
      webgl,
      sound,
      setSound,
      cart,
      addBar,
      addBox,
      removeLine: (key: string) => setCart((c) => c.filter((l) => l.key !== key)),
      basketRef,
      openDrawer: () => setDrawer(true),
      openDetail: (id: FlavourId) => setDetail(id),
      cursorLabel: setLabel,
      broken,
      setBroken,
      autoplay,
      setAutoplay,
    }),
    [active, select, stepBy, reduced, webgl, sound, cart, addBar, addBox, broken, autoplay],
  );

  const p = PRODUCTS[active];
  const unwrapStage = UNWRAP_STAGES[step];

  return (
    <ExperienceCtx.Provider value={ctx}>
      <a className="skip-link" href="#flavours">
        Skip to the flavours
      </a>
      {webgl && <canvas id="gl" ref={canvas} aria-hidden />}
      <div className="progress" ref={progressRef} aria-hidden />

      <Nav
        navRef={navRef}
        entered={entered}
        onCream={onCream}
        activeLink={link}
        cartCount={cart.length}
        badgePop={badgePop}
      />

      <main id="main">
        <Hero heroRef={heroRef} arcRef={arcRef} revealRef={revealRef} entered={entered} />
        <Unwrap secRef={unwrapRef} boxRef={unwrapBox} />
        <Break secRef={breakRef} boxRef={breakBox} hitRef={breakHit} />
        <MilkSection secRef={milkRef} boxRef={milkBox} washRef={milkWash} />
        <Collection secRef={flavRef} cardRefs={cardRefs} />
        <BuildBox />
        <ShareJoy />
      </main>

      <SiteFooter toTop={() => scrollTo("hero")} reduced={reduced} />

      {/* Foreground for the pinned sections. A fixed layer is the only way to
          sit above the canvas, because a sticky element is its own context. */}
      <div className={`front-layer${stage !== "hero" && stage !== "rest" ? " on" : ""}`} ref={frontRef} aria-hidden={stage === "hero" || stage === "rest"}>
        {stage === "unwrap" && (
          <>
            <p className="stage-num">{unwrapStage.num}</p>
            <h2 className="stage-head disp">
              <span className="swap in" key={step}>
                {unwrapStage.head.map((l, i) => (
                  <span key={i} style={{ display: "block" }}>
                    {l}
                  </span>
                ))}
              </span>
            </h2>
            <p className="stage-cap">
              <span className="swap in" key={`c${step}`}>
                {unwrapStage.cap}
              </span>
            </p>
            <div className="steps pointer" role="tablist" aria-label="Unwrapping steps">
              {UNWRAP_STAGES.map((s2, i) => (
                <button
                  key={s2.num}
                  className="step-dot"
                  type="button"
                  role="tab"
                  aria-current={i === step}
                  aria-label={`${s2.num}, ${s2.tag}`}
                  onClick={() => {
                    const el = unwrapRef.current;
                    if (!el) return;
                    const top = el.offsetTop + (el.offsetHeight - X.vh) * (i * 0.25 + 0.12);
                    if (lenisRef.current) lenisRef.current.scrollTo(top);
                    else window.scrollTo({ top, behavior: "smooth" });
                  }}
                >
                  <svg viewBox="0 0 24 24" fill="none" aria-hidden>
                    <path d={stageIcons[i]} stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </button>
              ))}
            </div>
            {step === 1 && (
              <div className="spec pointer" key="spec">
                <h3>{p.name}</h3>
                <p className="size">{p.size}</p>
                <ul>
                  {p.facts.map((f) => (
                    <li key={f}>
                      <svg viewBox="0 0 24 24" fill="none" aria-hidden>
                        <path d="M5 12.5 10 17l9-10" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                      {f}
                    </li>
                  ))}
                </ul>
                <a href={p.url} target="_blank" rel="noopener noreferrer">
                  Ingredients &amp; nutrition on cadbury.co.uk ↗
                </a>
              </div>
            )}
          </>
        )}

        {stage === "break" && (
          <>
            <p className="stage-num">The chocolate break</p>
            <h2 className="stage-head disp">
              Just one
              <br />
              <em>little piece?</em>
            </h2>
            <p className="stage-cap">
              {p.inside === "caramel"
                ? "Pull a chunk away and the caramel comes with it."
                : p.inside === "plain"
                  ? "Lift one out and see the bar give way."
                  : `Take a chunk and the ${p.inside === "oreo" ? "cookie and cream" : p.inside === "hazelnut" ? "hazelnut" : "fruit and nut"} is right there.`}
            </p>
            {/* The payoff: what the visitor just uncovered. It only appears
                once a piece is actually off, so it reads as a reward. */}
            <div className={`payoff${broken > 0 ? " on" : ""}`} aria-hidden={broken === 0}>
              <BitSprite name={p.bits[0]} className="payoff-bit" />
              <div>
                <strong>{INSIDE_LINE[p.inside]}</strong>
                <span>{p.makeup}</span>
              </div>
            </div>

            <div className="break-tools pointer">
              <span className="break-meter" aria-hidden>
                <i style={{ transform: `scaleX(${broken / 18})` }} />
              </span>
              <p className="break-count" role="status" aria-live="polite">
                {broken === 0 ? "Pick a square" : `${broken} of 18`}
              </p>
              <button
                className="break-btn"
                type="button"
                onClick={() => {
                  if (broken >= 18) return;
                  let index = 0;
                  while (X.broken.has(index)) index++;
                  X.broken.add(index);
                  play("snap", soundRef.current);
                  setBroken(X.broken.size);
                }}
                disabled={broken === 18}
                aria-label="Break off the next square"
              >
                Break one
              </button>
              <button
                className="break-btn ghost"
                type="button"
                onClick={() => {
                  X.broken.clear();
                  setBroken(0);
                }}
                disabled={broken === 0}
              >
                Put it back
              </button>
            </div>
          </>
        )}

        {stage === "milk" && (
          <>
            <p className="stage-num">Milk &amp; ingredients</p>
            <h2 className="stage-head disp">
              Every little
              <br />
              delicious detail.
            </h2>
            <p className="stage-cap">
              {p.makeup} Then it all comes back together and the wrapper closes around it.
            </p>
          </>
        )}
      </div>

      {!webgl && stage !== "hero" && stage !== "rest" && (
        <div className="story-art" aria-hidden>
          {stage === "unwrap" && step < 2
            ? <WrapperSprite id={p.id} />
            : <div className="fallback-bar sp" style={cssCrop(SLAB_BOX, "slab")} />}
        </div>
      )}

      {!reduced && finePointer && <Cursor label={label === "Drag" ? null : label} />}

      {drawer && (
        <CollectionDrawer
          lines={cart}
          onClose={() => setDrawer(false)}
          onRemove={(k) => setCart((c) => c.filter((l) => l.key !== k))}
        />
      )}
      {detail && <DetailModal id={detail} onClose={() => setDetail(null)} />}

      {!introDone && !reduced && <Intro onDone={enterHero} reduced={reduced} />}
    </ExperienceCtx.Provider>
  );
}
