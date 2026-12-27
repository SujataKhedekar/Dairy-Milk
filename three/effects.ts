import * as THREE from "three";
import { INGREDIENT_BOX, uvRect, type IngredientName } from "@/lib/atlas";

/* ------------------------------------------------------- ingredient sprites */

/**
 * Ingredient cut-outs live on one sheet and one material; each sprite bakes its
 * own crop into its UVs and carries its own RGBA vertex colour, so 30 of them
 * can fade, tint and sort independently without 30 textures or 30 materials.
 */
export function spriteMaterial(map: THREE.Texture) {
  return new THREE.MeshBasicMaterial({
    map,
    transparent: true,
    vertexColors: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    alphaTest: 0.02,
    toneMapped: false,
  });
}

export type Sprite = THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;

export function makeSprite(name: IngredientName, material: THREE.MeshBasicMaterial, size = 1): Sprite {
  const geo = new THREE.PlaneGeometry(size, size);
  const { u0, v0, u1, v1 } = uvRect(INGREDIENT_BOX[name], "ingredients");
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  // PlaneGeometry UV order: TL, TR, BL, BR
  uv.setXY(0, u0, v1);
  uv.setXY(1, u1, v1);
  uv.setXY(2, u0, v0);
  uv.setXY(3, u1, v0);
  uv.needsUpdate = true;
  geo.setAttribute("color", new THREE.Float32BufferAttribute([1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1], 4));
  const mesh = new THREE.Mesh(geo, material) as Sprite;
  mesh.frustumCulled = false;
  mesh.userData.name = name;
  return mesh;
}

export function tintSprite(s: Sprite, lum: number, alpha: number) {
  // Skip the upload when nothing moved: this runs for every piece, every frame.
  const last = s.userData.tint as [number, number] | undefined;
  if (last && Math.abs(last[0] - lum) < 0.004 && Math.abs(last[1] - alpha) < 0.004) return;
  s.userData.tint = [lum, alpha];
  const c = s.geometry.attributes.color as THREE.BufferAttribute;
  const a = c.array as Float32Array;
  for (let i = 0; i < 4; i++) {
    a[i * 4] = a[i * 4 + 1] = a[i * 4 + 2] = lum;
    a[i * 4 + 3] = alpha;
  }
  c.needsUpdate = true;
}

export function setSpriteCrop(s: Sprite, name: IngredientName) {
  if (s.userData.name === name) return;
  const { u0, v0, u1, v1 } = uvRect(INGREDIENT_BOX[name], "ingredients");
  const uv = s.geometry.attributes.uv as THREE.BufferAttribute;
  uv.setXY(0, u0, v1);
  uv.setXY(1, u1, v1);
  uv.setXY(2, u0, v0);
  uv.setXY(3, u1, v0);
  uv.needsUpdate = true;
  s.userData.name = name;
}

/* -------------------------------------------------------------- milk ribbon */

const MILK_VERT = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vN;
  varying vec3 vV;
  void main() {
    vUv = uv;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vN = normalize(normalMatrix * normal);
    vV = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
  }
`;

const MILK_FRAG = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uProgress;
  uniform float uTime;
  uniform float uOpacity;
  uniform vec3 uTint;
  varying vec2 vUv;
  varying vec3 vN;
  varying vec3 vV;

  void main() {
    // The ribbon draws itself on, head first, and lets its tail go.
    float head = uProgress * 1.35;
    float body = smoothstep(head, head - 0.16, vUv.x);
    float tail = smoothstep(head - 1.12, head - 0.86, vUv.x);
    float reveal = body * tail;
    if (reveal < 0.004) discard;

    vec3 n = normalize(vN);
    if (!gl_FrontFacing) n = -n;
    float fres = pow(1.0 - max(dot(n, normalize(vV)), 0.0), 2.1);

    // Surface movement borrowed from the supplied milk plate.
    vec2 flow = vec2(vUv.x * 1.6 - uTime * 0.07, vUv.y * 0.9 + sin(vUv.x * 7.0 + uTime * 0.5) * 0.04);
    float detail = texture2D(uMap, fract(flow)).r;

    vec3 base = vec3(1.0, 0.992, 0.972);
    vec3 shade = mix(base * 0.80, base, clamp(n.y * 0.5 + 0.62, 0.0, 1.0));
    shade = mix(shade, uTint, 0.10 + fres * 0.14);
    shade += (detail - 0.5) * 0.14;

    vec3 L = normalize(vec3(-0.5, 0.9, 0.8));
    float spec = pow(max(dot(reflect(-L, n), normalize(vV)), 0.0), 46.0);
    shade += spec * 0.85;

    float edge = smoothstep(0.0, 0.3, vUv.y) * smoothstep(1.0, 0.7, vUv.y);
    float a = reveal * uOpacity * (0.38 + fres * 0.55 + spec * 0.4) * mix(0.55, 1.0, edge);
    gl_FragColor = vec4(shade, clamp(a, 0.0, 1.0));
    #include <colorspace_fragment>
  }
`;

/**
 * A twisting ribbon of milk built on its own Frenet frame so it can taper at
 * both ends and roll over as it travels — a flat SVG wave would not read as
 * liquid at this scale.
 */
export function buildMilkRibbon(map: THREE.Texture, tint: THREE.Color) {
  const SEG = 260;
  const CROSS = 10;
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= 40; i++) {
    const t = i / 40;
    const a = t * Math.PI * 3.1 - 0.6;
    pts.push(
      new THREE.Vector3(
        (t - 0.5) * 3.0,
        Math.sin(a) * 0.30 + Math.sin(t * 5.1) * 0.06,
        Math.cos(a) * 0.30,
      ),
    );
  }
  const curve = new THREE.CatmullRomCurve3(pts, false, "centripetal", 0.5);
  const frames = curve.computeFrenetFrames(SEG, false);
  const pos: number[] = [];
  const nor: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];
  const P = new THREE.Vector3();
  for (let i = 0; i <= SEG; i++) {
    const t = i / SEG;
    curve.getPointAt(t, P);
    const N = frames.normals[Math.min(i, SEG - 1)];
    const B = frames.binormals[Math.min(i, SEG - 1)];
    const taper = Math.pow(Math.sin(Math.PI * Math.min(1, Math.max(0, t))), 0.45);
    const width = (0.085 + 0.11 * Math.sin(t * Math.PI)) * taper;
    const twist = t * 4.4 + Math.sin(t * 9.0) * 0.5;
    const ct = Math.cos(twist);
    const st = Math.sin(twist);
    for (let j = 0; j <= CROSS; j++) {
      const s = j / CROSS - 0.5;
      // Slight crescent so the ribbon has a believable thickness in profile.
      const bulge = Math.cos(s * Math.PI) * width * 0.22;
      const dx = N.x * ct + B.x * st;
      const dy = N.y * ct + B.y * st;
      const dz = N.z * ct + B.z * st;
      const bx = -N.x * st + B.x * ct;
      const by = -N.y * st + B.y * ct;
      const bz = -N.z * st + B.z * ct;
      pos.push(P.x + dx * s * width * 2 + bx * bulge, P.y + dy * s * width * 2 + by * bulge, P.z + dz * s * width * 2 + bz * bulge);
      nor.push(bx, by, bz);
      uvs.push(t, j / CROSS);
    }
  }
  for (let i = 0; i < SEG; i++) {
    for (let j = 0; j < CROSS; j++) {
      const a = i * (CROSS + 1) + j;
      const b = a + 1;
      const c = a + CROSS + 1;
      const d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  geo.computeBoundingSphere();

  const uniforms = {
    uMap: { value: map },
    uProgress: { value: 0 },
    uTime: { value: 0 },
    uOpacity: { value: 1 },
    uTint: { value: tint },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: MILK_VERT,
    fragmentShader: MILK_FRAG,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;

  // A few droplets thrown off the ribbon.
  const dropGeo = new THREE.SphereGeometry(1, 12, 10);
  const dropMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color("#fffdf8"),
    roughness: 0.08,
    clearcoat: 1,
    clearcoatRoughness: 0.05,
    transparent: true,
  });
  const drops = new THREE.InstancedMesh(dropGeo, dropMat, 16);
  drops.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  drops.frustumCulled = false;
  drops.renderOrder = 5;

  return { mesh, uniforms, mat, curve, drops, dropMat };
}
