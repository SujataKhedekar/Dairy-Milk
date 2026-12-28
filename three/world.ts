import * as THREE from "three";
import { PRODUCTS, type Product } from "@/data/products";
import { loadSheet, type IngredientName } from "@/lib/atlas";
import { clamp, lerp, easeInOut, seeded, smoothstep } from "@/lib/math";
import { EV, X, emit, flavourAt } from "@/lib/state";
import { buildEnvironment, buildLights, shadowTexture } from "./env";
import {
  BAR_W,
  BH,
  buildFlavourTextures,
  buildWrapperGeometry,
  makeStaticWrapperMaterial,
  makeWrapperMaterial,
  type FlavourTextures,
  type WrapperUniforms,
} from "./wrapper";
import {
  CHUNKS,
  CELL_W,
  CELL_H,
  CHUNK_D,
  SLAB_W,
  buildCrumbs,
  buildInterior,
  buildStrand,
  chocolateHoverMaterial,
  chocolateMaterial,
  chunkGeometry,
  chunkHome,
  slabBase,
  type Interior,
} from "./chocolate";
import { buildMilkRibbon, makeSprite, spriteMaterial, setSpriteCrop, tintSprite, type Sprite } from "./effects";

/** A bar's pose expressed the way the page thinks: viewport pixels and degrees. */
export type Pose = {
  x: number;
  y: number;
  w: number;      // on-screen width of the wrapper, in CSS pixels
  rz: number;
  ry: number;
  rx: number;
  z: number;
  op: number;
  shadow: number;
};

const pose = (p: Partial<Pose> = {}): Pose => ({
  x: 0, y: 0, w: 400, rz: 0, ry: 0, rx: 0, z: 0, op: 1, shadow: 1, ...p,
});

function mixPose(a: Pose, b: Pose, t: number, out: Pose) {
  out.x = lerp(a.x, b.x, t);
  out.y = lerp(a.y, b.y, t);
  out.w = lerp(a.w, b.w, t);
  out.rz = lerp(a.rz, b.rz, t);
  out.ry = lerp(a.ry, b.ry, t);
  out.rx = lerp(a.rx, b.rx, t);
  out.z = lerp(a.z, b.z, t);
  out.op = lerp(a.op, b.op, t);
  out.shadow = lerp(a.shadow, b.shadow, t);
  return out;
}

const POOL = 5;
/** The square that invites the first click: middle row, left of centre. */
const HINT_CHUNK = 8;
const WARM_RIM = new THREE.Color("#ffbe86");

type Bar = {
  group: THREE.Group;
  front: THREE.Mesh;
  frontR: THREE.Mesh;
  back: THREE.Mesh;
  fm: THREE.MeshPhysicalMaterial;
  bm: THREE.MeshPhysicalMaterial;
  fu: WrapperUniforms;
  bu: WrapperUniforms;
  shadow: THREE.Mesh;
  flavour: string;
};

export type Anchors = {
  hero: HTMLElement | null;
  unwrap: HTMLElement | null;
  unwrapBox: HTMLElement | null;
  brk: HTMLElement | null;
  brkBox: HTMLElement | null;
  milk: HTMLElement | null;
  milkBox: HTMLElement | null;
  flavours: HTMLElement | null;
  card: (id: string) => HTMLElement | null;
};

export class World {
  renderer!: THREE.WebGLRenderer;
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(30, 1, 10, 9000);
  env!: THREE.Texture;
  textures!: Map<string, FlavourTextures>;
  bars: Bar[] = [];
  traveller!: Bar;
  chocolate = new THREE.Group();
  chunks: THREE.Mesh[] = [];
  interiors = new Map<string, Interior>();
  activeInterior: Interior | null = null;
  strand!: ReturnType<typeof buildStrand>;
  crumbs!: ReturnType<typeof buildCrumbs>;
  milk!: ReturnType<typeof buildMilkRibbon>;
  storm: Sprite[] = [];
  bits: Sprite[] = [];
  spriteMat!: THREE.MeshBasicMaterial;
  lights = buildLights();
  anchors: Anchors;
  ready = false;
  disposed = false;

  private raycaster = new THREE.Raycaster();
  private ndc = new THREE.Vector2();
  private tmpPose = pose();
  private tmpPose2 = pose();
  // Scratch kept off the frame path: a 60 Hz loop should allocate nothing.
  private poseB = pose();
  private poseC = pose();
  private poseD = pose();
  private poseE = pose();
  private dummy = new THREE.Object3D();
  private chocoMat!: THREE.MeshPhysicalMaterial;
  private chocoHover!: THREE.MeshPhysicalMaterial;
  private tmpColor = new THREE.Color();
  private brokenList: number[] = [];
  private chunkState = new Float32Array(CHUNKS * 6); // x,y,z,rx,ry,lift per chunk
  private chunkSeed: number[] = [];
  private rnd = seeded(0xcadb);
  private canvasClear = false;
  private dpr = 1;
  private lastRect: Record<string, DOMRect | null> = {};

  constructor(canvas: HTMLCanvasElement, anchors: Anchors) {
    this.anchors = anchors;
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: "high-performance",
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.98;
    this.renderer.setClearColor(0x000000, 0);
    this.scene.add(this.lights.group);
    for (let i = 0; i < CHUNKS; i++) this.chunkSeed.push(this.rnd(), this.rnd(), this.rnd());
  }

  async init() {
    const sheet = await loadSheet("wrappers");
    const ing = await loadSheet("ingredients");
    const milkImg = await loadSheet("milk");
    if (this.disposed) return;

    this.env = buildEnvironment(this.renderer);
    this.scene.environment = this.env;
    this.textures = buildFlavourTextures(sheet, X.quality);

    const detailGeo = buildWrapperGeometry(true);
    const simpleGeo = buildWrapperGeometry(false);
    const shadowTex = shadowTexture();

    const makeBar = (detailed: boolean): Bar => {
      const geo = detailed ? detailGeo : simpleGeo;
      const group = new THREE.Group();
      group.rotation.order = "ZYX";
      const lite = X.quality === "low";
      const fm = detailed ? makeWrapperMaterial(true, this.env, lite) : makeStaticWrapperMaterial(this.env);
      const bm = detailed ? makeWrapperMaterial(false, this.env, lite) : makeStaticWrapperMaterial(this.env);
      const front = new THREE.Mesh(geo.frontL, fm);
      const frontR = new THREE.Mesh(geo.frontR, fm);
      const back = new THREE.Mesh(geo.back, bm);
      front.frustumCulled = false;
      frontR.frustumCulled = false;
      back.frustumCulled = false;
      group.add(front, frontR, back);
      const shadow = new THREE.Mesh(
        new THREE.PlaneGeometry(1.5, BH * 2.3),
        new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, toneMapped: false }),
      );
      shadow.renderOrder = -1;
      shadow.frustumCulled = false;
      this.scene.add(group, shadow);
      const noop: WrapperUniforms = { uOpen: { value: 0 }, uSide: { value: 1 }, uGlint: { value: 1 } };
      return {
        group, front, frontR, back, fm, bm,
        fu: (fm.userData.u as WrapperUniforms) ?? noop,
        bu: (bm.userData.u as WrapperUniforms) ?? noop,
        shadow, flavour: "",
      };
    };

    for (let i = 0; i < POOL; i++) this.bars.push(makeBar(false));
    this.traveller = makeBar(true);

    // ---- chocolate -------------------------------------------------------
    const chunkGeo = chunkGeometry(CELL_W * 0.935, CELL_H * 0.935);
    const chocoMat = chocolateMaterial(this.env);
    this.chocoMat = chocoMat;
    this.chocoHover = chocolateHoverMaterial(chocoMat);
    this.chocolate.add(slabBase(this.env));
    for (let i = 0; i < CHUNKS; i++) {
      const m = new THREE.Mesh(chunkGeo, chocoMat);
      m.frustumCulled = false;
      m.userData.chunk = i;
      const h = chunkHome(i);
      m.position.set(h.x, h.y, 0);
      this.chocolate.add(m);
      this.chunks.push(m);
    }
    this.strand = buildStrand(this.env);
    this.crumbs = buildCrumbs(this.env);
    this.chocolate.add(this.strand.mesh, this.crumbs.mesh);
    for (const p of PRODUCTS) {
      const it = buildInterior(p, this.env);
      this.interiors.set(p.id, it);
      this.chocolate.add(it.group);
    }
    this.chocolate.visible = false;
    this.traveller.group.add(this.chocolate);

    // ---- milk ------------------------------------------------------------
    const milkTex = new THREE.Texture(milkImg);
    milkTex.colorSpace = THREE.SRGBColorSpace;
    milkTex.wrapS = milkTex.wrapT = THREE.RepeatWrapping;
    milkTex.needsUpdate = true;
    this.milk = buildMilkRibbon(milkTex, new THREE.Color("#e3d2f7"));
    this.milk.mesh.visible = false;
    this.milk.drops.visible = false;
    this.scene.add(this.milk.mesh, this.milk.drops);

    // ---- sprites ---------------------------------------------------------
    const ingTex = new THREE.Texture(ing);
    ingTex.colorSpace = THREE.SRGBColorSpace;
    ingTex.anisotropy = 4;
    ingTex.needsUpdate = true;
    this.spriteMat = spriteMaterial(ingTex);
    const stormCount = X.quality === "high" ? 26 : 13;
    for (let i = 0; i < stormCount; i++) {
      const s = makeSprite("chocolate", this.spriteMat);
      s.visible = false;
      s.renderOrder = 2;
      this.storm.push(s);
      this.scene.add(s);
    }
    for (let i = 0; i < 5; i++) {
      const s = makeSprite("chocolate", this.spriteMat);
      s.visible = false;
      s.renderOrder = 1;
      this.bits.push(s);
      this.scene.add(s);
    }

    this.resize();
    this.setFlavourTextures();
    this.ready = true;
    X.ready = true;
    emit(EV.ready);
  }

  /* ------------------------------------------------------------- plumbing */

  resize() {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    X.vw = vw;
    X.vh = vh;
    const small = vw < 820;
    X.quality = small || (navigator.hardwareConcurrency ?? 8) <= 4 ? "low" : "high";
    this.dpr = Math.min(window.devicePixelRatio || 1, X.quality === "low" ? 1.5 : 2, Math.sqrt(4200000 / (vw * vh)));
    this.renderer.setPixelRatio(this.dpr);
    this.renderer.setSize(vw, vh, false);
    const D = clamp(1500 * Math.min(vw / 1440, vh / 900), 1000, 2200);
    this.camera.position.set(0, 0, D);
    this.camera.fov = (2 * Math.atan(vh / 2 / D) * 180) / Math.PI;
    this.camera.near = 10;
    this.camera.far = D * 4;
    this.camera.aspect = vw / vh;
    this.camera.updateProjectionMatrix();
  }

  /** Point a bar's two shells at a flavour's artwork; nothing else changes. */
  private dress(bar: Bar, p: Product) {
    if (bar.flavour === p.id) return;
    const t = this.textures.get(p.id)!;
    bar.fm.map = t.front;
    bar.bm.map = t.back;
    bar.fm.needsUpdate = true;
    bar.bm.needsUpdate = true;
    bar.flavour = p.id;
  }

  setFlavourTextures() {
    if (!this.textures?.size) return;
    const p = flavourAt(X.active);
    this.dress(this.traveller, p);
    const it = this.interiors.get(p.id)!;
    if (this.activeInterior && this.activeInterior !== it) this.activeInterior.group.visible = false;
    this.activeInterior = it;
    this.strand.mesh.visible = false;
    this.lights.rim.color.set(p.rim);
    this.milk.uniforms.uTint.value.set(p.accent).lerp(new THREE.Color("#ffffff"), 0.35);
  }

  /** Viewport-pixel pose -> world transform. 1 unit == 1 CSS px on the z=0 plane. */
  private place(o: THREE.Object3D, p: Pose) {
    o.position.set(p.x - X.vw / 2, X.vh / 2 - p.y, p.z);
    o.scale.setScalar(p.w / BAR_W);
    o.rotation.set((p.rx * Math.PI) / 180, (p.ry * Math.PI) / 180, (-p.rz * Math.PI) / 180);
    o.visible = p.op > 0.012;
  }

  private placeShadow(bar: Bar, p: Pose) {
    const s = bar.shadow;
    const m = s.material as THREE.MeshBasicMaterial;
    const h = p.w * BH;
    s.position.set(p.x - X.vw / 2, X.vh / 2 - p.y - h * 0.46, p.z - h * 1.5);
    s.scale.set(p.w * Math.max(0.3, Math.abs(Math.cos((p.ry * Math.PI) / 180))) * 1.02, p.w * 1.0, 1);
    s.rotation.z = (-p.rz * Math.PI) / 180;
    m.opacity = (0.5 - .14 * clamp(p.z / 150)) * p.op * p.shadow;
    s.visible = m.opacity > 0.01;
  }

  private rect(key: string, el: HTMLElement | null) {
    const r = el ? el.getBoundingClientRect() : null;
    this.lastRect[key] = r;
    return r;
  }

  /* --------------------------------------------------------- hero arc maths */

  private arcUnit() {
    return X.vw <= 820
      ? Math.min(X.vw / 700, X.vh / 1020)
      : Math.min(X.vw / 1440, X.vh / 900);
  }

  private arcCentre(heroTop: number, heroH: number) {
    const u = this.arcUnit();
    return X.vw <= 820
      ? { cx: X.vw / 2, cy: heroTop + heroH * (X.vh <= 760 ? .5 : .53), u, spread: 0.8 }
      : { cx: X.vw / 2, cy: heroTop + heroH * 0.58, u, spread: 1 };
  }

  /** Slot table, interpolated for fractional offsets. */
  /**
   * Slot table for the carousel. Five bars, one per flavour: the centre one
   * carries the composition and each step out drops sharply in size, lifts,
   * turns away and falls back in depth, so the arc reads as perspective
   * rather than a row of stickers.
   */
  private arcPose(k: number, cx: number, cy: number, u: number, spread: number, out: Pose) {
    const ak = Math.min(Math.abs(k), 3);
    const sgn = k < 0 ? -1 : 1;
    // The centre bar is sized from the viewport, and every slot is a fraction
    // of it, so the whole arc scales as one composition on any screen.
    const W0 =
      X.vw <= 820
        ? Math.min(X.vw * 0.9, X.vh * 0.52)
        : Math.min(X.vw * 0.4, X.vh * 0.72, 720);
    const DX = [0, 0.73, 1.26, 1.68];
    const DY = [0, 0.15, 0.36, 0.52];
    const WW = [1, 0.63, 0.43, 0.32];
    const RZ = [-6, 7, 15, 20];
    const RY = [0, 33, 47, 54];
    const ZZ = [0, -0.11, -0.24, -0.34];
    const OP = [1, 0.92, 0.5, 0];
    const i = Math.min(2, Math.floor(ak));
    const f = ak - i;
    const at = (a: number[]) => lerp(a[i], a[i + 1], f);
    out.x = cx + sgn * at(DX) * W0 * spread;
    out.y = cy + at(DY) * W0 * 0.42;
    out.w = W0 * at(WW);
    // The centre bar keeps its own lean; the others tilt towards the middle.
    out.rz = ak < 0.001 ? RZ[0] : lerp(RZ[0], at(RZ) * sgn, Math.min(1, ak * 2));
    out.ry = -sgn * at(RY);
    out.rx = 0;
    out.z = at(ZZ) * W0;
    out.op = at(OP);
    out.shadow = 1;
    return out;
  }

  private idleFloat(p: Pose, j: number) {
    if (X.reduced) return;
    const b = Math.sin((X.time / 4200) * Math.PI * 2 + 1.37 * j);
    p.y -= (b * 0.5 + 0.5) * 9 * this.arcUnit();
    p.rz += b * 0.5;
  }

  /* ------------------------------------------------------- journey assembly */

  private readScroll() {
    const vh = X.vh;
    const hero = this.rect("hero", this.anchors.hero);
    const un = this.rect("unwrap", this.anchors.unwrap);
    const unBox = this.rect("unwrapBox", this.anchors.unwrapBox);
    const br = this.rect("brk", this.anchors.brk);
    const brBox = this.rect("brkBox", this.anchors.brkBox);
    const mk = this.rect("milk", this.anchors.milk);
    const mkBox = this.rect("milkBox", this.anchors.milkBox);
    const fl = this.rect("flavours", this.anchors.flavours);
    const card = this.rect("card", this.anchors.card(flavourAt(X.active).id));

    const inner = (r: DOMRect | null) => (r && r.height > vh ? clamp(-r.top / (r.height - vh)) : r && r.top <= 0 ? 1 : 0);
    return {
      hero,
      card,
      p1: un ? clamp(1 - un.top / vh) : 0,
      p2: br ? clamp((vh - br.top) / (vh * 0.78)) : 0,
      p3: mk ? clamp((vh - mk.top) / (vh * 0.78)) : 0,
      p4: fl ? clamp((vh - fl.top) / (vh * 0.72)) : 0,
      u: inner(un),
      b: inner(br),
      m: inner(mk),
      unBox, brBox, mkBox,
    };
  }

  private boxPose(r: DOMRect | null, fallbackW: number, out: Pose) {
    if (!r) {
      out.x = X.vw / 2;
      out.y = X.vh / 2;
      out.w = fallbackW;
    } else {
      out.x = r.left + r.width / 2;
      out.y = r.top + r.height / 2;
      out.w = r.width;
    }
    out.rz = 0; out.ry = 0; out.rx = 0; out.z = 0; out.op = 1; out.shadow = 1;
    return out;
  }

  /* ------------------------------------------------------------------ frame */

  update(dt: number) {
    if (!this.ready) return;
    const s = this.readScroll();
    // Once the traveller and its shadow leave the viewport the canvas is static.
    const offscreen = s.p4 === 1 && s.card && s.card.bottom < -s.card.width;
    if (offscreen && this.canvasClear) return;
    if (offscreen) {
      this.renderer.clear();
      this.canvasClear = true;
      return;
    }
    this.canvasClear = false;
    const vh = X.vh;
    const u = this.arcUnit();

    // --- stage bookkeeping ------------------------------------------------
    const stage = s.p4 > 0.55 ? "flavours" : s.p3 > 0.5 ? "milk" : s.p2 > 0.5 ? "break" : s.p1 > 0.5 ? "unwrap" : "hero";
    X.stage = X.introDone ? stage : "intro";

    // Unwrap: four acts across the pinned run. The bar turns to show its
    // back and then the rest of the way round. It no longer opens here.
    const act = s.u;
    const turn = smoothstep((act - 0.18) / 0.16) * 180 + smoothstep((act - 0.38) / 0.14) * 180;
    const reveal = clamp((act - 0.80) / 0.20);

    // Break section: the bar stays sealed through it.
    // Milk section: ribbon, storm, then everything comes back together.
    const milkP = clamp((s.m - 0.02) / 0.46);
    const stormQ = clamp((s.m - 0.16) / 0.46);
    const regroup = clamp((s.m - 0.66) / 0.20);
    const rewrap = clamp((s.m - 0.80) / 0.18);

    // The bare slab is no longer part of the unwrap or the break: it was
    // sitting in the background of both with nothing to do there. The seal
    // now gives at the top of the milk section instead, which is where the
    // chocolate is actually needed — so it is revealed from under the
    // wrapper as before rather than appearing out of nowhere.
    const peel = clamp((s.m - 0.02) / 0.16);

    X.unwrap = Math.max(peel * (1 - rewrap), 0);
    X.storm = stormQ * (1 - regroup);
    X.milk = milkP * (1 - clamp((s.m - 0.72) / 0.18));
    X.scatter = X.reduced ? 0 : X.storm;
    X.journey = clamp(s.p1 * 0.25 + s.p2 * 0.25 + s.p3 * 0.25 + s.p4 * 0.25);

    // --- hero arc ---------------------------------------------------------
    const heroTop = s.hero ? s.hero.top : 0;
    const heroH = s.hero ? s.hero.height : vh;
    const { cx, cy, spread } = this.arcCentre(heroTop, heroH);
    const jT = Math.round(X.target);
    const base = Math.floor(X.pos);
    const fade = 1 - clamp(s.p1 * 1.7);

    let bi = 0;
    for (let j = base - 2; j <= base + 2 && bi < POOL; j++) {
      const bar = this.bars[bi++];
      if (j === jT) {
        bar.group.visible = false;
        bar.shadow.visible = false;
        continue;
      }
      const p = this.arcPose(j - X.pos, cx, cy, u, spread, this.tmpPose);
      this.idleFloat(p, j);
      p.op *= fade;
      if (p.op < .01) {
        bar.group.visible = bar.shadow.visible = false;
        continue;
      }
      this.dress(bar, flavourAt(j));
      bar.fm.opacity = p.op;
      bar.bm.opacity = p.op;
      this.place(bar.group, p);
      this.placeShadow(bar, p);
    }
    for (; bi < POOL; bi++) {
      this.bars[bi].group.visible = false;
      this.bars[bi].shadow.visible = false;
    }

    // --- the traveller ----------------------------------------------------
    const A = this.arcPose(jT - X.pos, cx, cy, u, spread, this.tmpPose);
    this.idleFloat(A, jT);
    // Pointer parallax, hero only.
    A.ry += X.px * 9 * (1 - s.p1);
    A.rx += -X.py * 5 * (1 - s.p1);

    const P = this.tmpPose2;
    P.x = A.x; P.y = A.y; P.w = A.w; P.rz = A.rz; P.ry = A.ry; P.rx = A.rx; P.z = A.z; P.op = A.op; P.shadow = A.shadow;

    if (s.p1 > 0) {
      const B = this.boxPose(s.unBox, 620 * u, this.poseB);
      B.ry = turn + X.px * 7;
      B.rz = lerp(-7, 2, smoothstep(act * 1.4));
      B.rx = -3 + -X.py * 4;
      B.z = lerp(0, 150, reveal);
      B.w *= lerp(1, 1.16, reveal);
      if (!X.reduced) B.y += Math.sin((X.time / 2600) * Math.PI * 2) * 6;
      mixPose(P, B, easeInOut(s.p1), P);
    }
    if (s.p2 > 0) {
      const C = this.boxPose(s.brBox, 760 * u, this.poseC);
      // 360, not 180: the unwrap hands the bar over face-on, and the front of
      // the wrapper is what this section should be showing. At 180 we were
      // looking at the back of the pack.
      C.ry = 360 + X.px * 12;
      C.rz = -2;
      C.rx = -8 + -X.py * 6;
      C.shadow = 0.85;
      mixPose(P, C, easeInOut(s.p2), P);
    }
    if (s.p3 > 0) {
      const D = this.boxPose(s.mkBox, 700 * u, this.poseD);
      D.ry = 360 + (X.reduced ? 0 : 540 * X.storm) + X.px * 10;
      D.rz = lerp(-3, 10, s.m);
      D.rx = -6;
      D.shadow = 0.7;
      mixPose(P, D, easeInOut(s.p3), P);
    }
    if (s.p4 > 0) {
      const E = this.boxPose(s.card, 240, this.poseE);
      const whole = Math.round(P.ry / 360) * 360;
      E.ry = whole + X.px * 10;
      E.rz = 0;
      E.rx = -X.py * 6;
      E.z = 30;
      E.shadow = 0.7;
      mixPose(P, E, easeInOut(s.p4), P);
    }

    this.place(this.traveller.group, P);
    this.placeShadow(this.traveller, P);
    this.traveller.fm.opacity = P.op;
    this.traveller.bm.opacity = P.op;

    // Wrapper peel + the shells stepping aside once the bar is open.
    const open = X.unwrap;
    this.traveller.fu.uOpen.value = open;
    const glint = this.traveller.fu.uGlint;
    const highlight = lerp((X.px - .46) * 1.08 + .5, -.3 + act * 3, s.p1);
    glint.value = X.reduced ? -2 : lerp(glint.value, highlight, 1 - Math.exp(-dt / 95));
    this.traveller.bu.uOpen.value = open;
    // The shells only step aside once the bar is genuinely opening, and come
    // back for the rewrap. Through the unwrap and the break they stay put.
    const shellFade = 1 - clamp((peel - 0.42) / 0.3) * (1 - rewrap);
    this.traveller.fm.opacity = P.op * shellFade;
    this.traveller.bm.opacity = P.op * shellFade;
    this.traveller.front.visible = this.traveller.fm.opacity > 0.015;
    this.traveller.frontR.visible = this.traveller.front.visible;
    this.traveller.back.visible = this.traveller.bm.opacity > 0.015;

    // --- chocolate --------------------------------------------------------
    const showChoc = open > 0.22;
    this.chocolate.visible = showChoc && P.op > 0.02;
    if (this.chocolate.visible) this.updateChunks(open, dt);

    // --- milk -------------------------------------------------------------
    this.updateMilk(P);

    // --- storm & hero bits ------------------------------------------------
    this.updateStorm(P);
    this.updateBits(heroTop, heroH, fade);

    // --- lighting drift ---------------------------------------------------
    const p = flavourAt(X.active);
    // Bare chocolate under a purple rim light picks up a pink fringe along
    // every bevel, so the rim warms and eases off once the wrapper is open.
    const bare = open * (1 - clamp(s.p4));
    this.lights.rim.color.lerp(this.tmpColor.set(p.rim).lerp(WARM_RIM, bare * 0.8), Math.min(1, dt / 220));
    this.lights.rim.intensity = lerp(lerp(1.25, 1.9, clamp(s.p3)), 0.85, bare);
    this.lights.key.intensity = lerp(2.6, 3.2, open);
    this.lights.fill.intensity = lerp(0.95, 1.4, bare);

    this.renderer.render(this.scene, this.camera);
  }

  /* ------------------------------------------------------------ the chunks */

  private updateChunks(open: number, dt: number) {
    const t = X.time / 1000;
    // One reusable array instead of spreading the Set three times a frame.
    this.brokenList.length = 0;
    X.broken.forEach((i) => this.brokenList.push(i));
    const firstBroken = this.brokenList.length ? this.brokenList[0] : -1;
    const settle = smoothstep((open - 0.3) / 0.5);
    const scatter = X.scatter;
    const k = this.chunkState;
    const interior = this.activeInterior;
    let brokenAnchor: THREE.Mesh | null = null;

    for (let i = 0; i < CHUNKS; i++) {
      const m = this.chunks[i];
      const h = chunkHome(i);
      const s0 = this.chunkSeed[i * 3];
      const s1 = this.chunkSeed[i * 3 + 1];
      const s2 = this.chunkSeed[i * 3 + 2];
      const isBroken = X.broken.has(i);
      const isHover = X.hovered === i && !isBroken;

      // Target offsets: closed slab -> opened -> hovered -> snapped off -> storm.
      let tx = 0, ty = 0, tz = 0, trx = 0, trz = 0, tsc = 1;
      if (!X.reduced) {
        // A barely-there settle as the wrapper lets go.
        tz += (1 - settle) * -CHUNK_D * 0.4;
        ty += Math.sin(t * 1.3 + i) * 0.0008 * settle;
      }
      if (isHover) {
        // A clear, physical "this one lifts out" — the only affordance the
        // slab has, so it needs to be unmissable.
        tz += CHUNK_D * 1.7;
        tsc = 1.07;
        trx = -X.py * 0.1;
        trz = X.px * 0.1;
      }
      // Until the first piece comes away, one square breathes as an invitation.
      if (!X.reduced && X.broken.size === 0 && X.hovered < 0 && i === HINT_CHUNK) {
        tz += (Math.sin(t * 1.9) * 0.5 + 0.5) * CHUNK_D * 0.75;
      }
      m.material = isHover ? this.chocoHover : this.chocoMat;
      if (isBroken) {
        const dir = (h.x >= 0 ? 1 : -1);
        tx += dir * CELL_W * (0.35 + s0 * 0.3);
        ty += (s1 - 0.5) * CELL_H * 0.6;
        tz += CHUNK_D * (5.2 + s2 * 2.2);
        trx = -0.5 - s0 * 0.4;
        trz = dir * (0.35 + s1 * 0.4);
        if (!brokenAnchor) brokenAnchor = m;
      }
      if (scatter > 0.001) {
        const a = s0 * Math.PI * 2;
        const r = (0.3 + s1 * 1.5) * scatter;
        tx += Math.cos(a) * r * SLAB_W * 1.5;
        ty += Math.sin(a) * r * SLAB_W * 0.9;
        tz += (s2 - 0.3) * r * SLAB_W * 1.2;
        trx += scatter * (s0 - 0.5) * 9;
        trz += scatter * (s1 - 0.5) * 9;
      }

      const q = X.reduced ? 1 : 1 - Math.exp(-dt / 95);
      k[i * 6] = lerp(k[i * 6], tx, q);
      k[i * 6 + 1] = lerp(k[i * 6 + 1], ty, q);
      k[i * 6 + 2] = lerp(k[i * 6 + 2], tz, q);
      k[i * 6 + 3] = lerp(k[i * 6 + 3], trx, q);
      k[i * 6 + 4] = lerp(k[i * 6 + 4], trz, q);
      k[i * 6 + 5] = lerp(k[i * 6 + 5], tsc, q);

      m.position.set(h.x + k[i * 6], h.y + k[i * 6 + 1], k[i * 6 + 2]);
      m.rotation.set(k[i * 6 + 3], 0, k[i * 6 + 4]);
      m.scale.setScalar(k[i * 6 + 5]);
      m.visible = true;
    }

    // The interior shows itself in the cavity the broken chunk left behind.
    if (interior) {
      const anyBroken = X.broken.size > 0;
      interior.group.visible = anyBroken && scatter < 0.2;
      if (interior.group.visible) {
        const h = chunkHome(firstBroken);
        interior.group.position.set(h.x, h.y, CHUNK_D * 0.1);
        interior.group.scale.setScalar(1);
        interior.update(t);
      }
    }

    // Caramel strings between the snapped chunk and the slab.
    const p = flavourAt(X.active);
    if (p.inside === "caramel" && brokenAnchor && firstBroken >= 0 && scatter < 0.2) {
      const home = chunkHome(firstBroken);
      const m = this.chunks[firstBroken];
      this.strand.uniforms.uA.value.set(home.x, home.y, CHUNK_D * 0.2);
      this.strand.uniforms.uB.value.copy(m.position);
      const d = this.strand.uniforms.uA.value.distanceTo(this.strand.uniforms.uB.value);
      this.strand.uniforms.uSag.value = Math.min(0.02, d * 0.16);
      this.strand.uniforms.uR.value = Math.max(0.0016, CELL_W * 0.12 - d * 0.05);
      this.strand.uniforms.uTaper.value = clamp(0.75 - d * 1.6, 0.12, 0.8);
      this.strand.mat.opacity = clamp(1 - d * 2.2, 0, 1);
      this.strand.mesh.visible = this.strand.mat.opacity > 0.02;
    } else {
      this.strand.mesh.visible = false;
    }

    // Crumbs settle around whatever was most recently snapped off.
    const cm = this.crumbs;
    cm.mesh.visible = X.broken.size > 0 && scatter < 0.2 && !X.reduced;
    if (cm.mesh.visible) {
      const home = chunkHome(firstBroken);
      const dummy = this.dummy;
      for (let i = 0; i < cm.count; i++) {
        const a = (i / cm.count) * Math.PI * 2 + this.chunkSeed[i * 3] * 3;
        const r = CELL_W * (0.25 + this.chunkSeed[i * 3 + 1] * 0.5);
        dummy.position.set(home.x + Math.cos(a) * r, home.y + Math.sin(a) * r * 0.6, CHUNK_D * 0.1 + this.chunkSeed[i * 3 + 2] * 0.004);
        dummy.rotation.set(t * 0.4 + i, t * 0.3 + i, i);
        dummy.scale.setScalar(0.6 + this.chunkSeed[i * 3] * 0.8);
        dummy.updateMatrix();
        cm.mesh.setMatrixAt(i, dummy.matrix);
      }
      cm.mesh.instanceMatrix.needsUpdate = true;
    }
  }

  /* -------------------------------------------------------------- the milk */

  private updateMilk(P: Pose) {
    const m = this.milk;
    const vis = X.milk > 0.004 && !X.reduced;
    m.mesh.visible = vis;
    m.drops.visible = vis;
    if (!vis) return;
    m.uniforms.uProgress.value = X.milk;
    m.uniforms.uTime.value = X.time / 1000;
    m.uniforms.uOpacity.value = clamp(X.milk * 3) * clamp((1 - X.milk) * 3 + 0.35);
    const scale = P.w * 0.36;
    m.mesh.position.set(P.x - X.vw / 2, X.vh / 2 - P.y, P.z - 20);
    m.mesh.scale.setScalar(scale);
    m.mesh.rotation.set(0.1, 0, -0.1 + X.milk * 0.4);
    m.drops.position.copy(m.mesh.position);
    m.drops.scale.setScalar(scale);
    m.drops.rotation.copy(m.mesh.rotation);
    const dummy = this.dummy;
    const head = clamp(X.milk * 1.3);
    for (let i = 0; i < 16; i++) {
      const t = clamp(head - 0.04 - (i / 16) * 0.5);
      const pt = m.curve.getPointAt(clamp(t, 0.001, 0.999));
      const sp = this.chunkSeed[i * 3] ?? 0.5;
      dummy.position.set(pt.x + (sp - 0.5) * 0.4, pt.y + Math.sin(X.time / 700 + i) * 0.08 - sp * 0.2, pt.z + (sp - 0.5) * 0.3);
      const sc = (0.012 + sp * 0.022) * clamp(t * 6) * clamp((1 - t) * 4);
      dummy.scale.setScalar(sc);
      dummy.updateMatrix();
      m.drops.setMatrixAt(i, dummy.matrix);
    }
    m.drops.instanceMatrix.needsUpdate = true;
    m.dropMat.opacity = m.uniforms.uOpacity.value * 0.9;
    m.dropMat.transparent = true;
  }

  /* ------------------------------------------------------------- the storm */

  private updateStorm(P: Pose) {
    const q = X.storm;
    const p = flavourAt(X.active);
    const on = q > 0.001 && !X.reduced;
    const R = 0.56 * Math.hypot(X.vw, X.vh);
    const baseSize = 0.095 * Math.min(X.vw, X.vh);
    for (let i = 0; i < this.storm.length; i++) {
      const sp = this.storm[i];
      if (!on) {
        sp.visible = false;
        continue;
      }
      const r0 = this.chunkSeed[(i * 3) % this.chunkSeed.length];
      const r1 = this.chunkSeed[(i * 3 + 1) % this.chunkSeed.length];
      const r2 = this.chunkSeed[(i * 3 + 2) % this.chunkSeed.length];
      // Four in five pieces belong to this flavour; the rest keep it lively.
      const name: IngredientName = (r2 < 0.8 ? p.bits[i % p.bits.length] : p.bits[(i + 2) % p.bits.length]);
      setSpriteCrop(sp, name);
      const ph = i / this.storm.length + r0 * 0.03;
      const s = clamp((q - 0.42 * ph) / 0.58);
      if (s <= 0.001 || s >= 0.999) {
        sp.visible = false;
        continue;
      }
      const a = r0 * Math.PI * 2;
      const radius = (0.05 + Math.pow(s, 1.5) * 0.98) * R;
      // Depth is part of the choreography: some pass behind the bar, some in front.
      const depth = lerp(-520, 420, r1) * (0.35 + s * 0.9);
      const size = baseSize * (0.6 + r1 * 0.85) * (0.25 + 1.55 * s);
      sp.position.set(
        P.x - X.vw / 2 + Math.cos(a) * radius,
        X.vh / 2 - P.y + Math.sin(a) * radius * 0.78,
        depth,
      );
      sp.scale.setScalar(size);
      sp.rotation.set(r1 * 0.6 * s, r2 * 0.8 * s, (r2 - 0.5) * 7 * s);
      const lum = lerp(0.62, 1.12, clamp((depth + 520) / 940));
      tintSprite(sp, lum, Math.sin(Math.PI * s) * clamp(q * 5) * clamp((1 - q) * 6));
      sp.visible = true;
    }
  }

  /* --------------------------------------------------- hero floating pieces */

  private updateBits(heroTop: number, heroH: number, fade: number) {
    const p = flavourAt(X.active);
    const u = this.arcUnit();
    const small = X.vw <= 820;
    // Kept out to the edges so nothing drifts over the word or the controls.
    const LAY: [number, number, number, number][] = [
      [small ? .13 : .205, small ? (X.vh <= 760 ? .38 : .41) : .205, 96, -18],
      [small ? .88 : .8, small ? (X.vh <= 760 ? .6 : .66) : .17, 82, 22],
      [.9, .74, 90, 12],
      [.095, .72, 74, -10],
      [.68, .9, 62, 30],
    ];
    for (let i = 0; i < this.bits.length; i++) {
      const sp = this.bits[i];
      if (fade < 0.02 || (small && i > 1) || !X.introDone) {
        sp.visible = false;
        continue;
      }
      const [fx, fy, size, rot] = LAY[i];
      setSpriteCrop(sp, p.bits[i % p.bits.length]);
      const drift = X.reduced ? 0 : Math.sin(X.time / (6800 + i * 900) + i) ;
      const x = fx * X.vw;
      const y = heroTop + fy * heroH + (X.reduced ? 0 : drift * -14);
      sp.position.set(x - X.vw / 2 + (X.reduced ? 0 : drift * 12), X.vh / 2 - y, -65 - i * 25);
      sp.scale.setScalar(size * u * (small ? .96 : 1));
      sp.rotation.set(0, 0, ((rot + (X.reduced ? 0 : drift * 11)) * Math.PI) / 180);
      tintSprite(sp, 1.0, .82 * fade);
      sp.visible = true;
    }
  }

  /* -------------------------------------------------------------- picking */

  private setNdc(cx: number, cy: number) {
    this.ndc.set((cx / X.vw) * 2 - 1, -(cy / X.vh) * 2 + 1);
    this.raycaster.setFromCamera(this.ndc, this.camera);
  }

  /** Which carousel bar is under this point, as an offset from the centre. */
  pickBar(cx: number, cy: number): number | null {
    if (!this.ready) return null;
    this.setNdc(cx, cy);
    const targets: THREE.Object3D[] = [];
    for (const b of this.bars) if (b.group.visible) targets.push(b.front, b.frontR, b.back);
    if (this.traveller.group.visible) targets.push(this.traveller.front, this.traveller.frontR, this.traveller.back);
    const hit = this.raycaster.intersectObjects(targets, false)[0];
    if (!hit) return null;
    let o: THREE.Object3D | null = hit.object;
    while (o && o.parent && !(o.parent instanceof THREE.Scene)) o = o.parent;
    if (o === this.traveller.group) return 0;
    const i = this.bars.findIndex((b) => b.group === o);
    if (i < 0) return null;
    const base = Math.floor(X.pos);
    const j = base - 1 + i;
    return j - Math.round(X.target);
  }

  /** Which chocolate chunk is under this point. */
  pickChunk(cx: number, cy: number): number {
    if (!this.ready || !this.chocolate.visible) return -1;
    this.setNdc(cx, cy);
    const hit = this.raycaster.intersectObjects(this.chunks, false)[0];
    return hit ? (hit.object.userData.chunk as number) : -1;
  }

  /** Where a chunk currently is on screen, for DOM effects that follow it. */
  chunkScreen(i: number) {
    const m = this.chunks[i];
    if (!m) return null;
    const v = new THREE.Vector3();
    m.getWorldPosition(v).project(this.camera);
    return { x: ((v.x + 1) / 2) * X.vw, y: ((1 - v.y) / 2) * X.vh };
  }

  dispose() {
    this.disposed = true;
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) {
        m.geometry?.dispose();
        const mat = m.material as THREE.Material | THREE.Material[];
        (Array.isArray(mat) ? mat : [mat]).forEach((x) => x?.dispose());
      }
    });
    this.textures?.forEach((t) => {
      t.front.dispose();
      t.back.dispose();
    });
    this.env?.dispose();
    this.renderer.dispose();
  }
}
