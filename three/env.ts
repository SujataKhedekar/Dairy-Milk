import * as THREE from "three";

/**
 * A small emissive room built only to be pre-filtered into an environment map.
 * It is the product-photography set: a broad soft key over the top-left, a warm
 * bounce card low and right, and a purple wall behind so the foil always picks
 * up a brand-coloured rim however the bar turns.
 */
function studioScene(): THREE.Scene {
  const scene = new THREE.Scene();
  const put = (
    w: number,
    h: number,
    d: number,
    colour: number,
    intensity: number,
    pos: [number, number, number],
    rot: [number, number, number] = [0, 0, 0],
  ) => {
    const m = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      new THREE.MeshBasicMaterial({ color: colour, side: THREE.BackSide }),
    );
    (m.material as THREE.MeshBasicMaterial).color.multiplyScalar(intensity);
    m.position.set(...pos);
    m.rotation.set(...rot);
    scene.add(m);
    return m;
  };

  // Enclosing room: deep purple, so reflections never go muddy grey.
  put(22, 14, 22, 0x2a0a4a, 1, [0, 2, 0]);
  // Key light — large, soft, high and to the left.
  put(9, 0.2, 7, 0xffffff, 4.4, [-3.4, 6.6, 2.2], [0, 0, 0.1]);
  // Warm fill from below right: makes the chocolate look edible, not grey.
  put(7, 0.2, 6, 0xffd0a0, 1.5, [4.4, -2.4, 2.6]);
  // Purple rim behind the product.
  put(10, 8, 0.2, 0x8b45c0, 1.9, [0.5, 1.4, -5.4]);
  // Soft top bounce.
  put(12, 0.2, 10, 0xfff3e2, 1.0, [0, 6.9, -1.2]);
  // Small specular accents that read as highlights sliding over the foil.
  put(1.6, 0.2, 2.6, 0xffffff, 7.2, [2.8, 4.4, 3.4]);
  put(1.2, 2.2, 0.2, 0xe7bf68, 2.6, [-5.2, 0.6, 2.0]);
  return scene;
}

export function buildEnvironment(renderer: THREE.WebGLRenderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const scene = studioScene();
  const rt = pmrem.fromScene(scene, 0.035);
  scene.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) {
      m.geometry.dispose();
      (m.material as THREE.Material).dispose();
    }
  });
  pmrem.dispose();
  return rt.texture;
}

export type Lights = {
  key: THREE.DirectionalLight;
  fill: THREE.DirectionalLight;
  rim: THREE.DirectionalLight;
  top: THREE.DirectionalLight;
  ambient: THREE.AmbientLight;
  group: THREE.Group;
};

export function buildLights(): Lights {
  const group = new THREE.Group();
  const ambient = new THREE.AmbientLight(0xfff3e6, 0.62);
  const key = new THREE.DirectionalLight(0xfff6ec, 2.6);
  key.position.set(-0.55, 0.85, 1.25).multiplyScalar(1000);
  const fill = new THREE.DirectionalLight(0xffcf9a, 0.95);
  fill.position.set(0.9, -0.45, 0.8).multiplyScalar(1000);
  const rim = new THREE.DirectionalLight(0xb07bff, 1.25);
  rim.position.set(0.25, 0.4, -1.1).multiplyScalar(1000);
  const top = new THREE.DirectionalLight(0xffffff, 0.55);
  top.position.set(0.05, 1.0, 0.18).multiplyScalar(1000);
  group.add(ambient, key, fill, rim, top);
  return { key, fill, rim, top, ambient, group };
}

/** Soft elliptical contact shadow — cheaper and softer than a shadow map. */
export function shadowTexture(): THREE.CanvasTexture {
  const s = 256;
  const cv = document.createElement("canvas");
  cv.width = cv.height = s;
  const ctx = cv.getContext("2d")!;
  const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  g.addColorStop(0, "rgba(26,6,44,0.62)");
  g.addColorStop(0.45, "rgba(26,6,44,0.34)");
  g.addColorStop(0.75, "rgba(26,6,44,0.08)");
  g.addColorStop(1, "rgba(26,6,44,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/**
 * Procedural foil-wrinkle normal map. Soft value noise, differentiated into a
 * tangent-space normal — enough to break up the specular on the wrapper so it
 * never reads as a flat plastic box.
 */
export function foilNormalMap(size = 512): THREE.CanvasTexture {
  const cv = document.createElement("canvas");
  cv.width = cv.height = size;
  const ctx = cv.getContext("2d")!;
  const h = new Float32Array(size * size);
  const rnd = (n: number) => {
    const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  };
  const noise = (x: number, y: number, f: number) => {
    const xi = Math.floor(x * f);
    const yi = Math.floor(y * f);
    const xf = x * f - xi;
    const yf = y * f - yi;
    const s = (t: number) => t * t * (3 - 2 * t);
    const a = rnd(xi + yi * 57);
    const b = rnd(xi + 1 + yi * 57);
    const c = rnd(xi + (yi + 1) * 57);
    const d = rnd(xi + 1 + (yi + 1) * 57);
    const u = s(xf);
    const v = s(yf);
    return a * (1 - u) * (1 - v) + b * u * (1 - v) + c * (1 - u) * v + d * u * v;
  };
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      // Long creases down the length of the bar plus fine crinkle.
      let n = noise(u, v, 7) * 0.5 + noise(u, v, 23) * 0.3 + noise(u, v, 61) * 0.2;
      n += Math.sin(v * Math.PI * 2 * 9 + noise(u, v, 4) * 6) * 0.06;
      h[y * size + x] = n;
    }
  }
  const img = ctx.createImageData(size, size);
  const at = (x: number, y: number) => h[((y + size) % size) * size + ((x + size) % size)];
  const strength = 2.6;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * strength;
      const dy = (at(x, y + 1) - at(x, y - 1)) * strength;
      const len = Math.hypot(dx, dy, 1);
      const i = (y * size + x) * 4;
      img.data[i] = ((-dx / len) * 0.5 + 0.5) * 255;
      img.data[i + 1] = ((-dy / len) * 0.5 + 0.5) * 255;
      img.data[i + 2] = (1 / len) * 0.5 * 255 + 127;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** Fine speckle used as a roughness break-up on the chocolate. */
export function chocolateRoughnessMap(size = 256): THREE.CanvasTexture {
  const cv = document.createElement("canvas");
  cv.width = cv.height = size;
  const ctx = cv.getContext("2d")!;
  const img = ctx.createImageData(size, size);
  for (let i = 0; i < size * size; i++) {
    const x = (i % size) / size;
    const y = Math.floor(i / size) / size;
    const n =
      Math.sin(x * 97.3 + y * 41.7) * 0.5 +
      Math.sin(x * 213.1 - y * 173.3) * 0.3 +
      Math.sin((x + y) * 311.7) * 0.2;
    const v = 150 + n * 26 + (Math.random() - 0.5) * 12;
    img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = Math.max(0, Math.min(255, v));
    img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(3, 3);
  return t;
}
