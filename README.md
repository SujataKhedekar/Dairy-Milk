# A World of Dairy Milk

An independent, non-commercial interactive concept built around Cadbury Dairy Milk.
One real-time 3D chocolate bar travels the whole page: you pick it on the hero arc,
it flies into a pinned story section, the foil tears and rolls off it, you break
pieces off the slab, a wave of its own ingredients storms past it, everything comes
back together, the wrapper closes, and it lands on its own card in the collection.

> Not affiliated with, endorsed by or connected to Cadbury or Mondelēz International.
> The packaging artwork is AI-generated concept illustration supplied with the brief,
> not approved brand artwork. Nothing here is for sale.

## Running it

```bash
npm install
npm run dev     # http://localhost:3000
npm run build && npm run start
npm run lint
npx tsc --noEmit
```

## How it is put together

| Path | What lives there |
|---|---|
| `app/layout.tsx` | fonts (Baloo 2 + DM Sans), metadata, `noindex` |
| `app/globals.css` | design tokens and every section's styling |
| `data/products.ts` | the five bars: names, sizes, copy, colours, official URLs |
| `lib/atlas.ts` | the supplied sprite sheets and their crop boxes |
| `lib/state.ts` | `X`, the one mutable record the frame loop reads and writes |
| `lib/math.ts` | easing, damping, seeded randomness |
| `lib/useMedia.ts` | reduced motion / pointer / seen-intro, read synchronously |
| `lib/fly.ts`, `lib/sound.ts` | fly-to-basket, synthesised sound effects |
| `three/world.ts` | the scene: bars, journey, chunks, storm, picking |
| `three/wrapper.ts` | wrapper geometry, textures, and the peel shader |
| `three/chocolate.ts` | chunk geometry, chocolate material, flavour interiors |
| `three/effects.ts` | ingredient sprites and the milk ribbon |
| `three/env.ts` | studio environment, lights, procedural maps |
| `components/*` | the React sections and UI |

### The architecture in one paragraph

There is a single `<canvas id="gl">` fixed at `z-index: 2`, and a single
`requestAnimationFrame` loop in `components/Experience.tsx`. React owns only the
*discrete* state — which flavour, what is in the box, which step the story is on —
and publishes it to a plain mutable object (`lib/state.ts`). Every continuous value
is derived from the scroll position each frame, so scrubbing backwards, refreshing
mid-page, jumping to an anchor and resizing all land in the right state without any
extra bookkeeping. One world unit equals one CSS pixel at `z = 0`, so a DOM
placeholder's `getBoundingClientRect()` converts straight into a world transform —
that is how the bar lands exactly on its card.

Pinned sections are plain `position: sticky`. Because a sticky element is its own
stacking context, it can never paint above the canvas, so each pinned section's
foreground copy lives in one `position: fixed` layer at `z-index: 3` whose
`translateY` reproduces the sticky offset.

## Assets

The supplied kit is used as delivered: four sheets, each loaded once, cropped at
runtime — as CSS `background-position` for DOM sprites and as canvas crops for
WebGL textures. Nothing is sliced into per-flavour files.

| Served file | Source | Size |
|---|---|---|
| `public/assets/wrappers.webp` | `wrappers.png` 1024×1536 | 403 KB (from 2.4 MB) |
| `public/assets/ingredients.webp` | `ingredients.png` 1254×1254 | 480 KB (from 1.8 MB) |
| `public/assets/milk.webp` | `milk.png` 1536×1024 | 249 KB (from 1.5 MB) |
| `public/assets/slab.webp` | `slab.png` 1774×887 | 267 KB (from 2.3 MB) |
| `public/assets/atlas.json` | the kit's atlas, unchanged | 0.5 KB |

Each PNG was re-encoded to WebP at quality 94 with the alpha channel preserved
bit-for-bit (alpha RMSE 0.00; opaque RGB RMSE 1.5–3.8/255). The kit's PNGs carry a
matte artefact — pure red pixels at very low alpha around the cut-outs — which would
fringe against purple and cream. Those pixels have their colour replaced by a bleed
from the nearest opaque neighbours, weighted by their own alpha, so fully opaque
pixels are untouched and genuinely translucent edges keep their colour. 99.98% of
the artefact pixels are gone; the rest sit next to real dark-red chocolate.

## Things worth knowing

- **Product information** is limited to what the official Cadbury UK pages state:
  name, pack size, what is in the bar, vegetarian-friendly, other pack sizes.
  Nutrition, ingredients and allergens are deliberately **not** reproduced — every
  product links out to its official page instead.
- **Campaign copy** (`"Take it slow."`, the sensory lines) is original writing for
  this concept, not Cadbury slogans.
- **Sound** is synthesised in the browser from oscillators and noise. Nothing is
  sampled or licensed, and it is off until you turn it on.
- **The greeting card** is drawn on a local canvas. Nothing is uploaded, and the
  shareable link carries only the flavour — never the message.
- `window.__cdm` exposes the scene for inspection; the QA scripts use it.

## Screenshots

In [docs/screenshots/](docs/screenshots/), captured from the production build.

| Desktop (1440 × 900) | |
|---|---|
| [The hero arc](docs/screenshots/1440x900-01-hero.webp) | [Turn it around](docs/screenshots/1440x900-02-unwrap.webp) |
| [The foil rolling back](docs/screenshots/1440x900-03-peel.webp) | [Break a piece](docs/screenshots/1440x900-04-break.webp) |
| [Milk and the ingredient storm](docs/screenshots/1440x900-05-storm.webp) | [The collection](docs/screenshots/1440x900-06-collection.webp) |
| [Build your box](docs/screenshots/1440x900-07-box.webp) | [Share a little joy](docs/screenshots/1440x900-08-share.webp) |

| Phone (390 × 844) | | |
|---|---|---|
| [Hero](docs/screenshots/390x844-01-hero.webp) | [Collection](docs/screenshots/390x844-06-collection.webp) | [Box](docs/screenshots/390x844-07-box.webp) |

## Verification

Run against the production build (`next start`), Chromium via Playwright.

| Check | Result |
|---|---|
| `next build` | passes (TypeScript + lint clean) |
| Interaction suite, 31 assertions | 31 pass |
| Accessibility / fallback suite, 18 assertions | 18 pass |
| axe-core (hero + collection) | 0 violations |
| Horizontal overflow at 1440×900, 1920×1080, 768×1024, 844×390, 390×844, 320×568 | 0 px everywhere |
| Console errors / failed requests across a full scroll | 0 / 0 |
| Cumulative layout shift | 0 |
| Scene CPU per frame (rasterisation excluded) | 0.37–1.56 ms |
| Draw calls / triangles | 19–67 calls, 22k–48k triangles |
| Network | 1 host, ~16 requests |

Screenshots of every scroll stage at desktop and phone are in `docs/screenshots/`.

**The frame rate in this environment is not meaningful.** The test machine has no
GPU, so Chromium rasterises and composites through SwiftShader; hiding the canvas
alone takes the page from ~0.4 fps to ~14 fps. The figures above that *are*
meaningful are the scene's own CPU time and its draw-call and triangle counts.
Frame rate on real hardware has not been measured.
# Dairy-Milk
