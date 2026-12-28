import { clamp } from "./math";

/**
 * Lift a wrapper off the page and send it to the basket. The flyer is a clone
 * of the source element's own background crop, so it is the same artwork
 * travelling — not a stand-in graphic.
 */
export function flyToCart(
  sources: HTMLElement[],
  basket: HTMLElement | null,
  reduced: boolean,
  done: () => void,
) {
  if (reduced || !basket || sources.length === 0) {
    done();
    return;
  }
  const target = basket.getBoundingClientRect();
  const tx = target.left + target.width / 2;
  const ty = target.top + target.height / 2;
  let landed = 0;

  sources.forEach((src, i) => {
    const r = src.getBoundingClientRect();
    if (r.width < 2) {
      landed++;
      return;
    }
    const cs = getComputedStyle(src);
    const el = document.createElement("div");
    el.className = "flyer";
    Object.assign(el.style, {
      left: `${r.left}px`,
      top: `${r.top}px`,
      width: `${r.width}px`,
      height: `${r.height}px`,
      backgroundImage: cs.backgroundImage,
      backgroundSize: cs.backgroundSize,
      backgroundPosition: cs.backgroundPosition,
      backgroundRepeat: "no-repeat",
      transform: cs.transform === "none" ? "" : cs.transform,
    });
    document.body.appendChild(el);

    const dx = tx - (r.left + r.width / 2);
    const dy = ty - (r.top + r.height / 2);
    const k = Math.min(0.22, 30 / Math.max(1, r.height));
    const lift = Math.min(170, Math.abs(dy) * 0.35 + 70);
    let settled = false;
    const land = () => {
      if (settled) return;
      settled = true;
      el.remove();
      basket.animate(
        [{ transform: "scale(1)" }, { transform: "scale(1.18)" }, { transform: "scale(1)" }],
        { duration: 320, easing: "ease-out" },
      );
      if (++landed >= sources.length) done();
    };
    const anim = el.animate(
      [
        { transform: "translate(0,0) scale(1) rotate(0deg)", opacity: 1 },
        {
          transform: `translate(${dx * 0.42}px, ${dy * 0.42 - lift}px) scale(${0.45 + k}) rotate(-12deg)`,
          opacity: 1,
          offset: 0.45,
        },
        { transform: `translate(${dx}px, ${dy}px) scale(${k}) rotate(-20deg)`, opacity: 0.12 },
      ],
      { duration: 900, delay: i * 120, easing: "cubic-bezier(.5,0,.2,1)", fill: "forwards" },
    );
    anim.onfinish = land;
    anim.oncancel = land;
    // Web Animations are suspended in a hidden tab, and a flight that never
    // finishes would silently swallow the item. Land it regardless.
    window.setTimeout(land, 900 + i * 120 + 500);
  });
  if (landed >= sources.length) done();
}

/** Restrained gold confetti for the finished box. */
export function sparkle(at: HTMLElement | null, reduced: boolean) {
  if (reduced || !at) return;
  const r = at.getBoundingClientRect();
  for (let i = 0; i < 16; i++) {
    const d = document.createElement("i");
    d.className = "sparkle";
    const size = 3 + Math.random() * 5;
    Object.assign(d.style, {
      left: `${r.left + r.width / 2}px`,
      top: `${r.top + r.height * 0.3}px`,
      width: `${size}px`,
      height: `${size}px`,
      opacity: "0",
    });
    document.body.appendChild(d);
    const a = (i / 16) * Math.PI * 2 + Math.random();
    const dist = 70 + Math.random() * 150;
    d.animate(
      [
        { transform: "translate(0,0) scale(0.4)", opacity: 0 },
        { transform: `translate(${Math.cos(a) * dist * 0.6}px, ${Math.sin(a) * dist * 0.5 - 30}px) scale(1)`, opacity: 1, offset: 0.3 },
        { transform: `translate(${Math.cos(a) * dist}px, ${Math.sin(a) * dist + 90}px) scale(0.3)`, opacity: 0 },
      ],
      { duration: 1100 + Math.random() * 500, easing: "cubic-bezier(.2,.7,.3,1)" },
    ).onfinish = () => d.remove();
  }
}

/**
 * Chocolate crumbs thrown off a square that has just been snapped loose.
 * Lighter and shorter-lived than the gold confetti: this is debris, not a
 * celebration, so it falls rather than floats.
 */
export function crumbs(at: HTMLElement | null, reduced: boolean, count = 10) {
  if (reduced || !at) return;
  const r = at.getBoundingClientRect();
  if (r.width < 2) return;
  for (let i = 0; i < count; i++) {
    const d = document.createElement("i");
    d.className = "crumb";
    const size = 2.5 + Math.random() * 4.5;
    Object.assign(d.style, {
      left: `${r.left + Math.random() * r.width}px`,
      top: `${r.top + r.height * 0.72}px`,
      width: `${size}px`,
      height: `${size * (0.7 + Math.random() * 0.6)}px`,
    });
    document.body.appendChild(d);
    const dx = (Math.random() - 0.5) * r.width * 1.5;
    const spin = (Math.random() - 0.5) * 420;
    d.animate(
      [
        { transform: "translate(0,0) rotate(0deg)", opacity: 1 },
        { transform: `translate(${dx * 0.5}px, ${-18 - Math.random() * 26}px) rotate(${spin * 0.4}deg)`, opacity: 1, offset: 0.35 },
        { transform: `translate(${dx}px, ${46 + Math.random() * 40}px) rotate(${spin}deg)`, opacity: 0 },
      ],
      { duration: 620 + Math.random() * 380, easing: "cubic-bezier(.3,.6,.4,1)" },
    ).onfinish = () => d.remove();
  }
}

export const pct = (v: number) => `${clamp(v) * 100}%`;
