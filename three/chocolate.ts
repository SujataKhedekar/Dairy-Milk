import * as THREE from "three";
import type { Product } from "@/data/products";
import { chocolateRoughnessMap } from "./env";

export const COLS = 6;
export const ROWS = 3;
export const CHUNKS = COLS * ROWS;

/** Slab footprint inside the wrapper, in the same units as BAR_W = 1. */
export const SLAB_W = 0.745;
export const SLAB_H = 0.258;
export const CELL_W = SLAB_W / COLS;
export const CELL_H = SLAB_H / ROWS;
const DOME = 0.0235;
const BASE = 0.0120;
const FILL = 0.90; // chunk size against its cell — the rest is the groove

export const CHUNK_D = DOME + BASE;

/**
 * One moulded chunk: a square footprint pushed out to a superellipse so the
 * corners are properly rounded, a broad domed top that falls away steeply at
 * the rim, the Dairy Milk swirl pressed into it, and a short straight skirt
 * down to a flat base. The rim vertices are shared with the skirt so the bevel
 * reads soft, the way moulded chocolate does.
 */
export function chunkGeometry(w: number, h: number, seg = 22) {
  const P = 4.0;      // superellipse exponent — how square the outline stays
  const Q = 2.15;     // where the dome starts to fall
  const S = 0.56;     // how softly it falls
  const hw = w / 2;
  const hh = h / 2;
  const N = seg;
  const pos: number[] = [];
  const uvs: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const topIndex: number[][] = [];

  const profile = (m: number, nx: number, ny: number) => {
    const z = DOME * Math.pow(Math.max(0, 1 - Math.pow(m, Q)), S);
    // The swirl: a soft S-shaped crease, fading out at the rim.
    const sd = ny - 0.56 * Math.sin(nx * 2.05);
    const groove = Math.exp(-Math.pow(sd * 2.5, 2)) * DOME * 0.30 * (1 - m * m);
    return z - groove;
  };

  for (let j = 0; j <= N; j++) {
    topIndex[j] = [];
    for (let i = 0; i <= N; i++) {
      const nx = -1 + (2 * i) / N;
      const ny = -1 + (2 * j) / N;
      const m = Math.max(Math.abs(nx), Math.abs(ny));
      let sx = nx;
      let sy = ny;
      if (m > 1e-6) {
        const r = Math.pow(Math.pow(Math.abs(nx), P) + Math.pow(Math.abs(ny), P), 1 / P);
        const k = m / r;
        sx = nx * k;
        sy = ny * k;
      }
      topIndex[j][i] = pos.length / 3;
      const z = profile(m, nx, ny);
      pos.push(sx * hw, sy * hh, z);
      uvs.push(i / N, j / N);
      // Baked contact occlusion: moulded chocolate is darkest where the
      // chunks meet, and that shadow is what makes a slab read as a slab.
      const ao = 0.42 + 0.58 * Math.pow(Math.max(0, z / DOME), 0.55);
      col.push(ao, ao, ao);
    }
  }
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      const a = topIndex[j][i];
      const b = topIndex[j][i + 1];
      const c = topIndex[j + 1][i];
      const d = topIndex[j + 1][i + 1];
      idx.push(a, b, d, a, d, c);
    }
  }

  // Perimeter, counter-clockwise seen from +z, reusing the top's own vertices.
  const ring: number[] = [];
  for (let i = 0; i <= N; i++) ring.push(topIndex[0][i]);
  for (let j = 1; j <= N; j++) ring.push(topIndex[j][N]);
  for (let i = N - 1; i >= 0; i--) ring.push(topIndex[N][i]);
  for (let j = N - 1; j >= 1; j--) ring.push(topIndex[j][0]);

  const bot: number[] = [];
  for (const r of ring) {
    const x = pos[r * 3];
    const y = pos[r * 3 + 1];
    bot.push(pos.length / 3);
    pos.push(x * 0.965, y * 0.965, -BASE);
    uvs.push(0.5, 0.5);
    col.push(0.3, 0.3, 0.3);
  }
  for (let k = 0; k < ring.length; k++) {
    const k2 = (k + 1) % ring.length;
    idx.push(ring[k], bot[k], bot[k2], ring[k], bot[k2], ring[k2]);
  }
  const centre = pos.length / 3;
  pos.push(0, 0, -BASE);
  uvs.push(0.5, 0.5);
  col.push(0.26, 0.26, 0.26);
  for (let k = 0; k < ring.length; k++) {
    const k2 = (k + 1) % ring.length;
    idx.push(centre, bot[k2], bot[k]);
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

/**
 * The slab the chunks are moulded into: a flat plate with a narrow chamfered
 * rim and nearly square corners. Reusing the chunk's domed shape here gave a
 * soft lump with heavily rounded ends, which read as a shadow rather than as
 * the edge of a bar.
 */
export function slabBaseGeometry(w: number, h: number, d: number, base: number, chamfer: number, seg = 40) {
  const P = 8;            // high exponent: square corners with a small radius
  const hw = w / 2;
  const hh = h / 2;
  const cx = Math.min(0.42, chamfer / hw);
  const cy = Math.min(0.42, chamfer / hh);
  const N = seg;
  const pos: number[] = [];
  const col: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];
  const grid: number[][] = [];

  for (let j = 0; j <= N; j++) {
    grid[j] = [];
    for (let i = 0; i <= N; i++) {
      const nx = -1 + (2 * i) / N;
      const ny = -1 + (2 * j) / N;
      const m = Math.max(Math.abs(nx), Math.abs(ny));
      let sx = nx;
      let sy = ny;
      if (m > 1e-6) {
        const r = Math.pow(Math.pow(Math.abs(nx), P) + Math.pow(Math.abs(ny), P), 1 / P);
        const k = m / r;
        sx = nx * k;
        sy = ny * k;
      }
      // Flat across the top, then a short chamfer into the rim.
      const fx = Math.min(1, (1 - Math.abs(nx)) / cx);
      const fy = Math.min(1, (1 - Math.abs(ny)) / cy);
      const f = Math.max(0, Math.min(fx, fy));
      const z = d * Math.pow(f, 0.55);
      grid[j][i] = pos.length / 3;
      pos.push(sx * hw, sy * hh, z);
      uvs.push(i / N, j / N);
      const ao = 0.62 + 0.38 * f;
      col.push(ao, ao, ao);
    }
  }
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      const a = grid[j][i];
      const b = grid[j][i + 1];
      const c = grid[j + 1][i];
      const e = grid[j + 1][i + 1];
      idx.push(a, b, e, a, e, c);
    }
  }
  const ring: number[] = [];
  for (let i = 0; i <= N; i++) ring.push(grid[0][i]);
  for (let j = 1; j <= N; j++) ring.push(grid[j][N]);
  for (let i = N - 1; i >= 0; i--) ring.push(grid[N][i]);
  for (let j = N - 1; j >= 1; j--) ring.push(grid[j][0]);
  const bot: number[] = [];
  for (const r of ring) {
    bot.push(pos.length / 3);
    pos.push(pos[r * 3] * 0.994, pos[r * 3 + 1] * 0.994, -base);
    uvs.push(0.5, 0.5);
    col.push(0.4, 0.4, 0.4);
  }
  for (let k = 0; k < ring.length; k++) {
    const k2 = (k + 1) % ring.length;
    idx.push(ring[k], bot[k], bot[k2], ring[k], bot[k2], ring[k2]);
  }
  const centre = pos.length / 3;
  pos.push(0, 0, -base);
  uvs.push(0.5, 0.5);
  col.push(0.34, 0.34, 0.34);
  for (let k = 0; k < ring.length; k++) {
    const k2 = (k + 1) % ring.length;
    idx.push(centre, bot[k2], bot[k]);
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

export function slabBase(env: THREE.Texture) {
  // A narrow, even rim: about a seventh of a square all the way round.
  const rim = CELL_W * 0.15;
  const geo = slabBaseGeometry(SLAB_W + rim * 2, SLAB_H + rim * 2, DOME * 0.42, BASE, CELL_W * 0.1);
  const mat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color("#623118"),
    vertexColors: true,
    roughness: 0.34,
    metalness: 0,
    clearcoat: 0.42,
    clearcoatRoughness: 0.3,
    envMap: env,
    envMapIntensity: 0.5,
    ior: 1.46,
  });
  const mesh = new THREE.Mesh(geo, mat);
  // Its top sits just under the chunks, so they read as moulded into it.
  mesh.position.z = -BASE - 0.001;
  mesh.frustumCulled = false;
  return mesh;
}

export function chocolateMaterial(env: THREE.Texture) {
  const rough = chocolateRoughnessMap();
  return new THREE.MeshPhysicalMaterial({
    color: new THREE.Color("#73401f"),
    vertexColors: true,
    roughness: 0.27,
    roughnessMap: rough,
    metalness: 0.0,
    clearcoat: 0.58,
    clearcoatRoughness: 0.22,
    sheen: 0.3,
    sheenColor: new THREE.Color("#d79a62"),
    sheenRoughness: 0.55,
    envMap: env,
    envMapIntensity: 0.58,
    ior: 1.48,
    specularIntensity: 0.8,
  });
}

/** Home transform of chunk `i` in slab-local space. */
/** The same chocolate, lifted a stop brighter for the square under the pointer. */
export function chocolateHoverMaterial(base: THREE.MeshPhysicalMaterial) {
  const m = base.clone();
  m.color = new THREE.Color("#8a4e24");
  m.emissive = new THREE.Color("#2a1205");
  m.clearcoat = 0.72;
  m.clearcoatRoughness = 0.18;
  return m;
}

export function chunkHome(i: number) {
  const c = i % COLS;
  const r = Math.floor(i / COLS);
  return {
    x: (c - (COLS - 1) / 2) * CELL_W,
    y: ((ROWS - 1) / 2 - r) * CELL_H,
    z: 0,
  };
}

/* ------------------------------------------------------- flavour interiors */

export type Interior = { group: THREE.Group; update: (t: number) => void };

const nutMat = (env: THREE.Texture, colour: string, rough = 0.52) =>
  new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(colour),
    roughness: rough,
    clearcoat: 0.2,
    clearcoatRoughness: 0.5,
    envMap: env,
    envMapIntensity: 0.6,
  });

/**
 * What a chunk hides. Built once per flavour and parented to whichever chunk
 * the visitor has just snapped off, so the cross-section is revealed in place
 * rather than appearing from nowhere.
 */
export function buildInterior(p: Product, env: THREE.Texture): Interior {
  const group = new THREE.Group();
  const s = CELL_W;
  let spin: THREE.Object3D[] = [];

  if (p.inside === "hazelnut") {
    const nut = new THREE.Mesh(new THREE.SphereGeometry(s * 0.27, 20, 16), nutMat(env, "#c88b4a", 0.46));
    nut.scale.set(1, 0.92, 0.86);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(s * 0.09, s * 0.16, 12), nutMat(env, "#9d6530", 0.6));
    tip.position.y = s * 0.3;
    group.add(nut, tip);
    spin = [group];
  } else if (p.inside === "fruitnut") {
    const raisin = new THREE.Mesh(new THREE.SphereGeometry(s * 0.19, 16, 12), nutMat(env, "#4a1f24", 0.38));
    raisin.scale.set(1.25, 0.8, 0.8);
    raisin.position.set(-s * 0.16, 0, 0);
    const almond = new THREE.Mesh(new THREE.SphereGeometry(s * 0.17, 16, 12), nutMat(env, "#e2c08b", 0.55));
    almond.scale.set(1.6, 0.9, 0.55);
    almond.position.set(s * 0.18, -s * 0.03, s * 0.02);
    almond.rotation.z = 0.5;
    group.add(raisin, almond);
    spin = [raisin, almond];
  } else if (p.inside === "oreo") {
    const cookie = new THREE.Mesh(new THREE.CylinderGeometry(s * 0.27, s * 0.27, s * 0.05, 24), nutMat(env, "#241a19", 0.62));
    cookie.rotation.x = Math.PI / 2;
    cookie.position.z = -s * 0.03;
    const cream = new THREE.Mesh(new THREE.CylinderGeometry(s * 0.25, s * 0.25, s * 0.06, 24), nutMat(env, "#f6efdd", 0.5));
    cream.rotation.x = Math.PI / 2;
    cream.position.z = s * 0.03;
    group.add(cookie, cream);
    spin = [group];
  } else if (p.inside === "caramel") {
    const pool = new THREE.Mesh(
      new THREE.SphereGeometry(s * 0.3, 20, 14),
      new THREE.MeshPhysicalMaterial({
        color: new THREE.Color("#d8912c"),
        roughness: 0.18,
        clearcoat: 0.8,
        clearcoatRoughness: 0.12,
        envMap: env,
        envMapIntensity: 1.1,
        transmission: 0.12,
        thickness: 0.4,
        ior: 1.45,
      }),
    );
    pool.scale.set(1, 0.55, 0.5);
    group.add(pool);
    spin = [];
  } else {
    const inner = new THREE.Mesh(
      new THREE.BoxGeometry(CELL_W * FILL * 0.88, CELL_H * FILL * 0.88, CHUNK_D * 0.5),
      nutMat(env, "#5d2a10", 0.62),
    );
    group.add(inner);
    spin = [];
  }
  group.visible = false;
  return {
    group,
    update: (t: number) => {
      for (let i = 0; i < spin.length; i++) spin[i].rotation.y = t * (0.6 + i * 0.25);
    },
  };
}

/**
 * A caramel strand stretched between two moving points. Fixed topology — the
 * vertex stage bends a plain cylinder along a sagging curve — so it can be
 * reshaped every frame without rebuilding geometry.
 */
export function buildStrand(env: THREE.Texture) {
  const uniforms = {
    uA: { value: new THREE.Vector3() },
    uB: { value: new THREE.Vector3() },
    uSag: { value: 0.02 },
    uR: { value: 0.01 },
    uTaper: { value: 0.6 },
  };
  const mat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color("#dd9a2e"),
    roughness: 0.16,
    clearcoat: 0.9,
    clearcoatRoughness: 0.1,
    envMap: env,
    envMapIntensity: 1.2,
    transparent: true,
    opacity: 1,
  });
  mat.userData.u = uniforms;
  mat.customProgramCacheKey = () => "cdm-strand";
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
         uniform vec3 uA; uniform vec3 uB; uniform float uSag; uniform float uR; uniform float uTaper;
         void cdmStrand(vec3 p, out vec3 outPos, out vec3 outNormal) {
           float t = p.y + 0.5;                              // 0 at A, 1 at B
           vec3 mid = mix(uA, uB, 0.5) - vec3(0.0, uSag, 0.0);
           vec3 at = mix(mix(uA, mid, t), mix(mid, uB, t), t);
           vec3 dir = normalize(mix(mid - uA, uB - mid, t) + vec3(1e-5));
           vec3 up = abs(dir.y) > 0.9 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0);
           vec3 side = normalize(cross(up, dir));
           vec3 nrm = normalize(cross(dir, side));
           float waist = mix(1.0, uTaper, sin(t * 3.14159));  // thinnest in the middle
           outNormal = normalize(side * p.x + nrm * p.z);
           outPos = at + outNormal * uR * waist;
         }`,
      )
      .replace(
        "#include <beginnormal_vertex>",
        `vec3 cdmP, cdmN;
         cdmStrand(position, cdmP, cdmN);
         vec3 objectNormal = cdmN;
         #ifdef USE_TANGENT
           vec3 objectTangent = vec3(tangent.xyz);
         #endif`,
      )
      .replace("#include <begin_vertex>", `vec3 transformed = cdmP;`);
  };
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 1, 10, 24, true), mat);
  mesh.frustumCulled = false;
  mesh.visible = false;
  return { mesh, uniforms, mat };
}

/** A handful of crumbs that scatter when a chunk is snapped off. */
export function buildCrumbs(env: THREE.Texture, count = 14) {
  const geo = new THREE.TetrahedronGeometry(CELL_W * 0.07, 0);
  const mat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color("#6a3214"),
    roughness: 0.55,
    envMap: env,
    envMapIntensity: 0.6,
    transparent: true,
  });
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.count = count;
  mesh.visible = false;
  return { mesh, mat, count };
}
