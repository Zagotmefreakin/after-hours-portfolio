# AFTER HOURS

*An unfinished world by an unfinished person.* Manan Gulati's interactive portfolio: an industrial street at 02:43, in the rain, with a club you can hear through the wall.

**Live:** https://after-hours-navy.vercel.app

```bash
npm install
npm run dev        # http://127.0.0.1:5179
npm run build      # typecheck, production bundle, and a prerendered page per destination in dist/
```

Add `?debug` for the stats overlay (fps, draw calls, triangles, tier). Add `?q=low|mid|high` to force a quality tier.

## Walk it
| Key / gesture | Does |
|---|---|
| click / tap an object | walk to it (each has its own URL) |
| `Tab` | cycle objects (shows their markers) |
| `Esc` | back to the street |
| `←` `→` | previous / next place |
| `I` | the running order: the whole portfolio as a page |
| `S` | sound on/off (procedural, off by default) |
| drag (touch) | look around a little |

Places: **The Wall** `/about` · **the CRT** `/work/void` · **Warehouse 03** `/work/crypt` · **the puddle** `/becoming` · **the alley** `/basement`.

Things you can find:
- Look into the puddle. That street isn't this one, and there are stars in it (SymphonyGraph).
- The cat moves, but only when nobody is looking. You can pet it.
- With sound on, walk to the door. The set changes every 32 bars.
- There's a maintenance code. Try it anywhere.

## Built to be kind
- **Printed edition.** Without WebGL, every place becomes a paper page with real links, Back and the running order.
- **No JavaScript.** Each destination is prerendered as its own HTML page with its own title.
- **Accessibility.** Keyboard throughout, visible focus, focus returns to what you opened, destinations announced to screen readers, 44 px touch targets, reduced motion respected (no train, car or flicker).
- **Sound** is muted by default, resumes on the beat after a pause, and never replays missed events.
- **Performance.** Quality tiers with adaptive downgrade, a frame budget (60 fps, 30 with a page open or when idle, 10 in the background) and a capped pixel ratio, so laptops stay cool.

## Stack
Vite, TypeScript and three.js (WebGL2), with procedural canvas textures and Web Audio. Everything visible and audible is generated in code: no downloaded images, fonts, models or audio. Content lives in one place, [src/content.ts](src/content.ts).

## Docs
- [CREATIVE_DIRECTION.md](CREATIVE_DIRECTION.md): critique, competing directions, visual system
- [ARCHITECTURE.md](ARCHITECTURE.md): stack decision, budgets and measurements, provenance

Built with Codex and Claude, directed by Manan.
