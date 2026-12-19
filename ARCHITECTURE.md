# AFTER HOURS — Architecture (Phase 0 → v1)

## Decision: Vite + TypeScript + vanilla Three.js (WebGL2), no framework in the world layer

| Option | Verdict | Why |
|---|---|---|
| **Three.js (vanilla)** | **chosen** | Mature WebGL2 renderer, `Reflector`, shadows, post-processing, glTF/KTX2/Meshopt loaders all first-party. Fine control of the render loop (adaptive quality, layer tricks). MIT. |
| React Three Fiber | rejected for the world | Adds React reconciliation to a per-frame loop for no creative gain. The world is one long-lived scene, not a component tree. R3F's advantage (declarative scenes) is weakest exactly where we need imperative control. |
| React / Next.js | rejected for v1 | The DOM layer is small (index, panel, buttons). Static HTML plus a few hundred lines of TS. Next.js SSR adds hosting and complexity. Revisit only if case-study pages grow large. Then use Astro for the semantic site, not Next. |
| WebGPU / WGSL | not yet | Safari/iOS and older Android support is still patchy for a portfolio that must work everywhere. Three's `WebGPURenderer` (TSL) is the migration path later without a rewrite of scene code. |
| GSAP / Motion | not needed | Camera easing is about 15 lines (smootherstep along an arc). CSS handles UI transitions. Saves about 25–70 KB. |
| Rapier | not needed | Node-based navigation means no physics. Add only if a later mini-game needs it (lazy-loaded). |
| Blender → glTF/GLB + **KTX2** (Basis) + **Meshopt** | Phase 1 pipeline | For hero props (CRT, cat, door) once art matures. Procedural geometry is a prototype tool, not the final art. |
| Web Audio API | chosen | Procedural synthesis, HRTF panners, biquad "occlusion". No audio library. |
| Web Workers / OffscreenCanvas | Phase 1 | Move procedural texture generation off the main thread (see budgets). |
| Service Worker + IndexedDB | Phase 2 | Cache district bundles after first visit. Not worth it before content stabilises. |

Runtime dependency count: **1** (`three`). Dev: `vite`, `typescript`, `@types/three`.

## World architecture

```
index.html ── semantic Quick Index (real links, works without JS/WebGL), panel, hotspot buttons
src/
  content.ts   single source of truth for every claim (verified against local repos)
  main.ts      renderer, loop, routing (History API), input, adaptive quality, intro
  world.ts     the street corner: geometry, lights, CRT, cat, puddle, rain, train
  textures.ts  procedural canvas textures + environmental typography
  rail.ts      node camera (authored viewpoints, eased arcs, bounded look)
  audio.ts     procedural sound graph (opt-in)
  post.ts      bloom (tiered) → output (ACES) → film grain / vignette / fringe
  quality.ts   tiers + runtime step-down
```

**Layers as narrative.** Layer 0 is shared. Layer 1 (`LAYER_REAL`) is seen only by the visitor's camera. Layer 2 (`LAYER_REFLECT`) is seen only by the puddle's reflection camera. Both worlds live in one scene graph at one cost.

**Districts (v1).** Each location becomes a lazily imported module, `districts/<name>.ts`, exporting `build(scene) / update / dispose` and its own assets. The street is always resident. Interiors (Warehouse, Basement, Rooftop) load on approach via dynamic `import()`, with a fade through black as a free loading screen. Vite code-splits them automatically.

**Routing.** Every node has a path (`/about`, `/work/void`, `/work/crypt`, `/becoming`, `/basement`). Back and forward walk the street. Deep links skip the intro. Production hosting needs an SPA fallback, and for SEO each route should also be **pre-rendered as a plain HTML case-study page** (generated from `content.ts` at build) that the 3D world enhances. Phase 1 task: today the Quick Index HTML duplicates `content.ts` by hand.

## Performance budgets (proposed) vs. measured

Measured on Apple M4 MacBook, Chromium (in-app browser pane), 1440×900, `?debug`. Frame rate is vsync-capped, so GPU headroom is not visible in these numbers. The GTX 1650 Ti and a real mid-range Android phone are **not yet measured**.

| Budget | Desktop target | Mobile target | Measured (Phase 0) |
|---|---|---|---|
| Initial transfer (gz) | ≤ 350 KB before first interaction | ≤ 250 KB | **≈171 KB** (JS 167 KB + CSS 2.5 KB + HTML 1.8 KB), zero image/audio files |
| Time to usable index | < 1 s | < 1.5 s | Index is static HTML: instant. Intro paints before world build. |
| World build (main thread) | < 300 ms | < 600 ms | **≈1.27 s** ❌ procedural canvases (two 4096×1536 wall decals, blur filters, speckle) |
| Draw calls | ≤ 250 | ≤ 120 | **234** high / **197** low (street node, including the puddle's second pass) ⚠ |
| Triangles | ≤ 300k | ≤ 100k | **8.9k** ✅ |
| Textures resident | ≤ 128 MB | ≤ 48 MB | 36 textures. About 60 MB estimated uncompressed RGBA (two 4096×1536 decals ≈ 25 MB each with mips). Must become KTX2. ⚠ |
| Frame time | 16.7 ms @ DPR ≤ 2 | 33 ms floor, 16.7 ms goal | median **16.7**, p95 **17.6 ms** (high, DPR 2); p95 **17.1 ms** (low, DPR 1) |
| JS heap | < 80 MB | < 50 MB | **28 MB** |
| Battery | pause when hidden; idle cap | 30 fps cap when idle > 20 s | pauses on `visibilitychange` ✅; idle cap not yet |

**Fixes queued for Phase 1, ranked by impact:**
1. **Bake procedural textures at build time** (a Node script outputs KTX2/WebP). Keep the generator as the source of truth and provenance. Removes the 1.27 s stall and cuts texture memory by about 4–6× (the biggest win for mobile).
2. Merge static geometry by material (`BufferGeometryUtils.mergeGeometries`): about 234 → 90 calls.
3. Puddle reflection: render at most every 2nd frame on low/mid, and render a reduced layer set (skip rain, steam and cables).
4. Idle cap: after 20 s without input drop to 30 fps, and stop the CRT canvas updates when it's off-screen.

## Quality tiers
`low` DPR 1, shadow map 512, reflection 256², rain 700, no bloom · `mid` DPR ≤ 1.5, 1024, 384², bloom · `high` DPR ≤ 2, 2048, 512², 2600 rain. Tier chosen by pointer, screen and core count, overridable with `?q=`. At runtime, a median frame over 22 ms across 120 frames steps down DPR and bloom.

## Mobile fallback
- Portrait: wider lens (`zoom 0.62`), panel becomes a 46vh bottom sheet, and the camera biases its look downward so the subject sits above the sheet.
- Touch: drag to look (bounded), tap objects. No virtual joystick, ever.
- No WebGL: `body.nogl` shows the Quick Index as the page. `<noscript>` does the same.

## Accessibility
- The Quick Index is real HTML, first in tab order after the skip link. `I` toggles it.
- 3D objects are mirrored by real `<button>`s placed at their projected positions, so they work with Tab, screen readers and Enter.
- `prefers-reduced-motion`: no intro, camera cuts through a 180 ms fade instead of flying, no breathing bob.
- Audio is muted by default and created only on opt-in (`S`).
- Known gaps: focus trap in the open index, `aria-live` politeness review, colour-contrast audit of the panel's grey text.

## Asset provenance
| Asset | Source |
|---|---|
| All textures (concrete, asphalt, brick, corrugated, posters, stencils, tags, stickers, signs, sky, train windows) | Procedurally generated in `src/textures.ts` at load. Original. |
| All geometry | Procedural in `src/world.ts`. Original. |
| All audio (rain, hum, kick, hats, rumble, train) | Synthesised in `src/audio.ts`. Original. |
| Fonts | System fonts only (Arial Black / Helvetica / Courier / ui-monospace). Nothing bundled. |
| Code | `three` (MIT). `three/addons` Reflector, EffectComposer, UnrealBloomPass, OutputPass, ShaderPass (MIT). |
| Tags / hand-styles | Random bezier strokes, deliberately not imitating any writer. |
| VOID screen on the CRT | An original simplified impression (tiles, clock, glow), not a screenshot of the app. |
