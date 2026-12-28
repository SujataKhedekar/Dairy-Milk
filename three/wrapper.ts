import * as THREE from "three";
import { PRODUCTS, type Product } from "@/data/products";
import { WRAPPER_BOX, cropToCanvas, padBox, type Box } from "@/lib/atlas";
import { foilNormalMap } from "./env";

export const PAD = 4;
/** Nominal wrapper width in world units; every other size is relative to it. */
export const BAR_W = 1;

/** Height of a flavour's wrapper, taken from the aspect of its padded crop. */
export function barHeight(p: Product) {
  const [, , w, h] = padBox(WRAPPER_BOX[p.id] as Box, PAD, "wrappers");
  return h / w;
}

/** Every flavour's art is close enough in aspect to share one body shape. */
export const BH = 0.293;

const CRIMP = 0.076;   // seal band, as a fraction of the length, each end
const PUFF = 0.030;    // half-thickness at the fattest point

function displace(u: number, v: number) {
  const eu = Math.min(u, 1 - u);
  const ey = Math.abs(2 * v - 1);
  if (eu < CRIMP) {
    // Flat crimped seal with fine vertical teeth.
    return 0.0022 + 0.0019 * Math.abs(Math.sin(v * Math.PI * 30));
  }
  const across = Math.pow(Math.max(0, 1 - Math.pow(ey, 2.6)), 0.62);
  const along = Math.pow(Math.min(1, Math.max(0, (eu - CRIMP) / 0.075)), 0.7);
  return 0.0040 + PUFF * across * along + 0.0013 * Math.sin(29 * u + 17 * v) * across;
}

/**
 * The shells of the wrapper. Both start as a dense plane and are pushed out
 * along z, so the two surfaces meet exactly at the sealed ends and the long
 * edges — the wrapper is a closed, slightly over-filled pillow rather than two
 * floating cards.
 *
 * The front is built as two separate halves meeting at the centre seam. They
 * share an edge but no triangles, so when the foil tears there is nothing
 * stretched across the gap — which is exactly what a single plane would do.
 */
function shell(uFrom: number, uTo: number, sign: 1 | -1, mirror: boolean, segX: number, half: number, segY = 26) {
  const width = BAR_W * (uTo - uFrom);
  const g = new THREE.PlaneGeometry(width, BH, segX, segY);
  const pos = g.attributes.position as THREE.BufferAttribute;
  const uv = g.attributes.uv as THREE.BufferAttribute;
  const offset = BAR_W * ((uFrom + uTo) / 2 - 0.5);
  // Which half of the bar this vertex belongs to. It has to be baked in:
  // at the seam itself u is exactly 0.5, so its sign tells you nothing.
  const sides = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i++) {
    const u = uFrom + uv.getX(i) * (uTo - uFrom);
    const v = uv.getY(i);
    pos.setX(i, pos.getX(i) + offset);
    pos.setZ(i, sign * displace(u, v));
    uv.setXY(i, mirror ? 1 - u : u, v);
    sides[i] = half || (u < 0.5 ? -1 : 1);
  }
  g.setAttribute("aSide", new THREE.BufferAttribute(sides, 1));
  if (sign === -1) {
    const idx = g.index!;
    const a = idx.array as Uint16Array | Uint32Array;
    for (let i = 0; i < a.length; i += 3) {
      const t = a[i + 1];
      a[i + 1] = a[i + 2];
      a[i + 2] = t;
    }
    idx.needsUpdate = true;
  }
  pos.needsUpdate = true;
  uv.needsUpdate = true;
  g.computeVertexNormals();
  return g;
}

/**
 * Two levels of detail. Only the bar the page follows ever peels, so only that
 * one needs enough segments to roll smoothly; the carousel bars behind it are
 * static pillows and can be a fraction of the vertices.
 */
export function buildWrapperGeometry(detailed: boolean) {
  const n = detailed ? 64 : 20;
  const rows = detailed ? 26 : 10;
  return {
    frontL: shell(0, 0.5, 1, false, n, -1, rows),
    frontR: shell(0.5, 1, 1, false, n, 1, rows),
    back: shell(0, 1, -1, true, detailed ? 120 : 34, 0, rows),
  };
}

/* ------------------------------------------------------------------ textures */

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/**
 * The back of the wrapper: plain purple foil, as the asset kit specifies.
 * It borrows the front crop only for its alpha silhouette and crimp shading,
 * then paints over it — no artwork, no text, nothing invented.
 */
function backCanvas(img: HTMLImageElement, p: Product, scale: number) {
  const box = padBox(WRAPPER_BOX[p.id] as Box, PAD, "wrappers");
  const cv = cropToCanvas(img, box, "wrappers", scale);
  const ctx = cv.getContext("2d")!;
  const W = cv.width;
  const H = cv.height;

  // Mirror the crop so folds and crimp shadows fall the right way round.
  const tmp = document.createElement("canvas");
  tmp.width = W;
  tmp.height = H;
  const tctx = tmp.getContext("2d")!;
  tctx.translate(W, 0);
  tctx.scale(-1, 1);
  tctx.drawImage(cv, 0, 0);
  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(tmp, 0, 0);

  ctx.globalCompositeOperation = "source-atop";
  const seal = W * 0.082;
  // Solid, so no printed artwork from the front ever ghosts through the foil.
  ctx.fillStyle = p.bg;
  ctx.globalAlpha = 1;
  ctx.fillRect(0, 0, W, H);
  // Put the crimp shading back by hand, now that the paint has covered it.
  const crimpShade = ctx.createLinearGradient(0, 0, seal, 0);
  crimpShade.addColorStop(0, "rgba(0,0,0,.52)");
  crimpShade.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = crimpShade;
  ctx.fillRect(0, 0, seal, H);
  const crimpShade2 = ctx.createLinearGradient(W, 0, W - seal, 0);
  crimpShade2.addColorStop(0, "rgba(0,0,0,.52)");
  crimpShade2.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = crimpShade2;
  ctx.fillRect(W - seal, 0, seal, H);
  // Crimp teeth.
  ctx.fillStyle = "rgba(255,255,255,.10)";
  for (let y = 0; y < H; y += Math.max(3, H * 0.045)) {
    ctx.fillRect(0, y, seal, Math.max(1, H * 0.012));
    ctx.fillRect(W - seal, y, seal, Math.max(1, H * 0.012));
  }

  // Foil sheen running the length of the bar.
  const g = ctx.createLinearGradient(seal, 0, W - seal, 0);
  g.addColorStop(0, "rgba(0,0,0,.22)");
  g.addColorStop(0.18, "rgba(255,255,255,.16)");
  g.addColorStop(0.42, "rgba(255,255,255,.05)");
  g.addColorStop(0.58, "rgba(0,0,0,.06)");
  g.addColorStop(0.82, "rgba(255,255,255,.12)");
  g.addColorStop(1, "rgba(0,0,0,.26)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // Cross-section shading: the pillow is brightest along its spine.
  const v = ctx.createLinearGradient(0, 0, 0, H);
  v.addColorStop(0, "rgba(0,0,0,.34)");
  v.addColorStop(0.34, "rgba(255,255,255,.10)");
  v.addColorStop(0.5, "rgba(255,255,255,.16)");
  v.addColorStop(0.68, "rgba(255,255,255,.04)");
  v.addColorStop(1, "rgba(0,0,0,.38)");
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, W, H);

  // The folded-over back seam, a single soft line with a gold hairline.
  ctx.fillStyle = "rgba(0,0,0,.20)";
  ctx.fillRect(seal, H * 0.5 - H * 0.012, W - seal * 2, H * 0.024);
  ctx.fillStyle = "rgba(255,255,255,.10)";
  ctx.fillRect(seal, H * 0.5 + H * 0.012, W - seal * 2, H * 0.006);
  ctx.strokeStyle = "rgba(231,191,104,.30)";
  ctx.lineWidth = Math.max(1, H * 0.006);
  roundRect(ctx, seal * 1.5, H * 0.16, W - seal * 3, H * 0.68, H * 0.06);
  ctx.stroke();

  ctx.globalCompositeOperation = "source-over";
  return cv;
}

export type FlavourTextures = { front: THREE.CanvasTexture; back: THREE.CanvasTexture };

export function buildFlavourTextures(img: HTMLImageElement, quality: "high" | "low") {
  const scale = quality === "high" ? 1.55 : 1.0;
  const out = new Map<string, FlavourTextures>();
  for (const p of PRODUCTS) {
    const box = padBox(WRAPPER_BOX[p.id] as Box, PAD, "wrappers");
    const front = new THREE.CanvasTexture(cropToCanvas(img, box, "wrappers", scale));
    const back = new THREE.CanvasTexture(backCanvas(img, p, scale));
    for (const t of [front, back]) {
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
      t.needsUpdate = true;
    }
    out.set(p.id, { front, back });
  }
  return out;
}

/* ----------------------------------------------------------------- materials */

export type WrapperUniforms = {
  uOpen: { value: number };
  uSide: { value: number };
  uGlint: { value: number };
};

let sharedNormal: THREE.CanvasTexture | null = null;

/**
 * One wrapper shell. The peel lives in the vertex stage: each half of the
 * front swings open about the sealed end that still holds it, bending more the
 * further a vertex is from that hinge, so the foil curls instead of pivoting
 * like a rigid door. Scrubbing `uOpen` backwards closes it again exactly.
 */
/** The carousel bars never open, so they skip the peel program entirely. */
export function makeStaticWrapperMaterial(env: THREE.Texture) {
  return new THREE.MeshPhysicalMaterial({
    transparent: true,
    alphaTest: 0.42,
    side: THREE.FrontSide,
    roughness: 0.36,
    metalness: 0.18,
    clearcoat: 0.3,
    clearcoatRoughness: 0.3,
    envMap: env,
    envMapIntensity: 0.85,
  });
}

export function makeWrapperMaterial(isFront: boolean, env: THREE.Texture, lite = false) {
  if (!sharedNormal && !lite) sharedNormal = foilNormalMap();
  const uniforms: WrapperUniforms = {
    uOpen: { value: 0 },
    uSide: { value: isFront ? 1 : -1 },
    uGlint: { value: 1 },
  };
  const mat = new THREE.MeshPhysicalMaterial({
    transparent: true,
    alphaTest: 0.42,
    // Double-sided, because once the foil rolls you are looking at its inside.
    side: THREE.DoubleSide,
    roughness: 0.34,
    metalness: 0.2,
    clearcoat: 0.4,
    clearcoatRoughness: 0.28,
    envMap: env,
    envMapIntensity: 0.9,
    normalMap: lite ? null : sharedNormal,
    normalScale: new THREE.Vector2(0.28, 0.28),
  });
  mat.userData.u = uniforms;
  mat.customProgramCacheKey = () => `cdm-wrap-${isFront ? "f" : "b"}${lite ? "-lite" : ""}`;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uOpen = uniforms.uOpen;
    shader.uniforms.uSide = uniforms.uSide;
    shader.uniforms.uGlint = uniforms.uGlint;
    shader.fragmentShader = "uniform float uGlint;\n" + shader.fragmentShader;
    // The inside of a wrapper is unprinted foil, not the artwork in reverse.
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <color_fragment>",
      `#include <color_fragment>
       #ifdef USE_MAP
         float streak = abs(vMapUv.x + .12 * (vMapUv.y - .5) - uGlint);
         diffuseColor.rgb += vec3(.075, .055, .095) * (1. - smoothstep(.0, .085, streak));
       #endif
       if (!gl_FrontFacing) {
         float lum = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
         diffuseColor.rgb = mix(vec3(0.34, 0.26, 0.44), vec3(0.62, 0.56, 0.70), lum * 0.6);
       }`,
    );
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
         uniform float uOpen;
         uniform float uSide;
         attribute float aSide;
         vec3 cdmPeel(vec3 p, vec2 q) {
           if (uOpen <= 0.0001) return p;
           float side = aSide;                   // which half of the bar, baked in
           float u = abs(q.x - 0.5);             // 0 at the centre seam, 0.5 at the seal

           // The foil tears at the seam and each half winds onto itself,
           // the roll travelling outward towards the sealed end.
           float reach = uSide > 0.0 ? 0.52 : 0.0;    // the back stays a flat tray
           float front = uOpen * reach;
           if (u >= front) return p;                  // still lying flat

           float R = (uSide > 0.0 ? 0.030 : 0.050) + 0.055 * uOpen;
           float arc = front - u;                     // foil already wound on
           float th = arc / R;
           float nu = front - R * sin(th);
           vec3 o = p;
           o.x = side * nu;
           o.z = R * (1.0 - cos(th)) + p.z * cos(th);
           // A touch of lift so the roll clears the chocolate underneath.
           o.y += uOpen * 0.010 * uSide * sin(th * 0.5);
           return o;
                  }`,
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
         transformed = cdmPeel(transformed, uv);`,
      )
      .replace(
        "#include <beginnormal_vertex>",
        `#include <beginnormal_vertex>
         {
           vec3 base = cdmPeel(position, uv);
           vec3 nx = cdmPeel(position + vec3(0.004, 0.0, 0.0), uv + vec2(0.004, 0.0));
           vec3 ny = cdmPeel(position + vec3(0.0, 0.004, 0.0), uv + vec2(0.0, 0.004));
           vec3 bent = normalize(cross(nx - base, ny - base));
           objectNormal = mix(objectNormal, bent * sign(dot(bent, objectNormal) + 0.0001), step(0.0001, uOpen));
         }`,
      );
  };
  return mat;
}

export function disposeTextures(map: Map<string, FlavourTextures>) {
  map.forEach((t) => {
    t.front.dispose();
    t.back.dispose();
  });
}
