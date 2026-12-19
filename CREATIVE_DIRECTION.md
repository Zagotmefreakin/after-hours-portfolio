# AFTER HOURS — Creative Direction (Phase 0)

> Status: proposal + one working experiment. Everything here is open to argument.

## A. Independent critique

**About the concept artwork.** The brief refers to an attached concept image. It did not reach this session, so I could not study it. This critique covers the written brief only. Before Phase 1, put the image in `reports/reference/` and re-run this section against it.

### What is genuinely distinctive
- **The honesty clause.** "Learning to DJ. Reflect that honestly." That one line is the most original idea in the brief. Portfolio sites inflate, and a world that labels itself unfinished is rare and memorable. I built the whole status vocabulary around it: RELEASE CANDIDATE, IN BUILD, PLANNED, NOT A PROMISE.
- **Real projects with a real spread.** A Kotlin TV launcher running on Manan's own TV, a music-discovery research engine, a styling engine and a music-taste universe. That's hardware, data, taste and sound. The neighbourhood metaphor works because the projects really are different buildings.
- **The 02:43 timestamp.** A specific time beats "night". It became the clock, the intro and the Quick Index running order.

### What feels predictable or generic
- **"Berghain-inspired" plus rain plus neon-adjacent red** is the default aesthetic for techno-adjacent creative portfolios. Without a twist it reads as a moodboard, not a person.
- **Eleven locations.** Each one dilutes the others. Many are labels ("The Boutique" = VAEL) rather than places with a reason to exist. Most visitors will see three.
- **The DJ booth, as briefed** (two decks, EQ, crossfader, filters). Building it is a large job, it would compete with real DJ software, and it contradicts "learning, reflect honestly". A booth with *Manan's own practice mixes and mistakes* beats a toy mixer.
- **The disposable camera, CCTV, vending machine, skateboards and weather controls** are fun individually but together become a theme park. I'd keep at most two, and only ones tied to identity.

### What might become technically unrealistic
- **Free first-person WASD across ten locations** on mid-range Android, with spatial audio, reflections and posters you can peel. That's a game-studio scope. The asset pipeline (Blender → glTF → KTX2) for ten bespoke interiors is months of solo work.
- **Sound occlusion.** A real acoustic simulation isn't needed. A low-pass filter driven by distance and door state (built in the prototype) gives 90% of the feeling for 1% of the cost.
- **Puddles reflecting alternate realities everywhere.** One planar reflection is affordable. Several are not. Use it once, as the signature.

### What emotional experience is missing
- **Arrival and leaving.** The brief designs the middle of the night but not the end. What happens at 05:00? I'd add a dawn state: stay long enough and the sky in the real world starts to look like the one in the puddle. That's the "becoming" told without words.
- **Other people.** Underground culture is social, and an empty street feels like a museum after hours. Cheap fix: traces of visitors (anonymous sticker counts, a shared photocopier wall), no live multiplayer.
- **Manan's voice.** Literally. Thirty seconds of him talking, a voice memo on the phone-booth handset, would do more than any shader.

### What I'd personally change
1. Cut to **five places** for v1: the Wall, the CRT, the Door, the Puddle and the Alley (which leads to the Basement). Those five are what the prototype implements.
2. Replace the DJ playground with a **practice-mix crate**: real recordings, dated, with honest notes ("lost the beat at 14:20").
3. Make **the puddle the identity**, not the wall. The wall says who he is. The puddle shows who he's becoming. That's the tagline as a mechanic.
4. Rename the tagline candidates (see the end of this document).

---

## B. Three competing directions

The same criteria apply to each: **identity fit, memorability, usability, mobile feasibility, solo build cost.**

### 1. NIGHT SHIFT — *the street corner* (recommended, prototyped)
- **Visual language:** stylised-real night street. Board-formed concrete, wheatpaste, sodium against one emergency red, acid green used only for things that are secret or alive. Mixed media comes in through posters, stencils and tags painted as textures, not as UI.
- **Navigation:** authored viewpoints (nodes) with eased moves along an arc, plus a few degrees of bounded look. No WASD and no free camera, so you can't get lost. Every node has a URL.
- **Signature interaction:** **the puddle.** Its reflection shows a different world: a storey-shorter building with a lit roof terrace, a dawn sky, "WHO HE IS BECOMING" in place of his name, and a cat that's always there. The text in the water reads the right way round, which is physically impossible.
- **Sound:** procedural. Rain, 50 Hz transformer hum (India's mains frequency), and a club behind concrete, low-passed by distance and opening up when the door goes ajar.
- **Technical approach:** Three.js plus vanilla TypeScript, procedural textures, a single scene with layered visibility.
- **Risks:** "moody rainy street" is a crowded aesthetic, and the CPU cost of procedural texture generation at load.
- **Original contribution:** layers as narrative. The visitor and the reflection see different subsets of one scene graph, so "becoming" is literally a render layer.

### 2. PHOTOCOPY — *the zine that unfolds* (challenges the 3D assumption)
- **Visual language:** no 3D. A single photocopied A3 zine, folded. Toner noise, misregistration, staples, handwritten margins. Rendered in WebGL as paper (real fold geometry, shadow, curl) rather than as a scene.
- **Navigation:** you unfold it. Each fold opens a spread (one per project). Scroll maps to the unfolding, and pages tear off as downloadable PDFs (résumé, contact sheet).
- **Signature interaction:** **the copier.** Put anything (a project, your own webcam frame, a sticker) on the glass and get a degraded, dated copy that joins a public wall of copies.
- **Sound:** copier motor, paper, a cassette of Manan's practice mixes on the inside back cover.
- **Technical:** one deformable plane mesh, about 40 KB of JS beyond the renderer, works on any phone.
- **Risks:** less "world", less spatial wonder, and closer to known editorial portfolio patterns.
- **Original contribution:** the portfolio as a physical object you can take home, and visitor-made copies as the "other people" layer.

### 3. SIGNAL CHAIN — *the site is an instrument* (challenges the "world" assumption)
- **Visual language:** a modular-synth patchbay drawn as industrial wiring: panels, jacks, VU meters, hand-labelled tape. Each project is a module.
- **Navigation:** you patch cables. Connecting VOID's output to the speaker plays its story. Connecting CRYPT to SymphonyGraph shows what links them. The page is an audio graph you build.
- **Signature interaction:** the **acid line** that the visitor's patch makes, always musical (quantised to scale and tempo), recordable as a 16-bar WAV with a Manan-signed sleeve.
- **Sound:** the main medium. Web Audio, a TB-style original synth, no samples.
- **Technical:** Canvas2D/SVG plus Web Audio, very light on GPU, heavier on audio-thread design.
- **Risks:** abstract. A recruiter may never find the résumé, so it needs a dead-obvious Quick Index. It also leans hard on music, which Manan is still learning.
- **Original contribution:** turns "learning to produce" into the interface, with the visitor as co-producer.

### Comparison
| Criterion | Night Shift | Photocopy | Signal Chain |
|---|---|---|---|
| Identity fit | ●●●● | ●●● | ●●●● |
| Memorability | ●●●● (puddle) | ●●● | ●●●● |
| Usability for recruiters | ●●● (index) | ●●●● | ●● |
| Mobile feasibility | ●●● | ●●●● | ●●●● |
| Solo build cost (more = cheaper) | ●● | ●●●● | ●●● |

**Recommendation:** Night Shift as the spine, stealing two things. The **copier** from Photocopy becomes the Newspaper Stand / résumé object. The **acid patchbay** from Signal Chain becomes the Basement. One world, three textures.

---

## Visual system (as implemented)

| Token | Hex | Use |
|---|---|---|
| Asphalt | `#101011` | base, type on paper |
| Dirty White | `#E8E5DA` | paper, stencils, UI |
| Concrete | `#777773` | secondary text |
| Oxidised Steel | `#393B38` | metal |
| Emergency Red | `#FF321E` | **signal only**: the door lamp, IN BUILD tags, the clock |
| Sodium | `#FF9D35` (light `#FF9D45`) | the only "key" light |
| Acid Green | `#C3FF00` | secrets and life: the cat's eyes, the basement, the reflected words |

Rule: **one warm key, one red signal, green means a secret.** No neon tubes.

**Type:** a heavy grotesk (system Arial Black / Helvetica fallback in Phase 0) for stencils and titles, monospace for everything spoken. Phase 1 should commission or license one display face and self-host it.

## Tagline candidates
- *An unfinished world by an unfinished person.* (Keep it: it's good. It sits on the main poster.)
- *Doors 02:43. No closing time.* (Used on the poster. Works as the site's "about time".)
- *Somewhere between sound, software and human experience.* (Too long for a hero line. Used under the stencil.)
- New: *Still in the build.* / *Work in progress, on purpose.*

## Experiments that failed or taught something
- **First light was far too dark** (`reports/screenshots/iteration-01-first-light.jpg`). Physically based spot falloff plus heavy exp² fog swallowed the wall. Fix: a grazing bulkhead lamp. Low-angle light is what makes concrete read, and it beats raising exposure.
- **A physically correct reflection kills the idea.** Mirrored words read as noise. Painting the reflected-world text upside down so it reads correctly in the water is the moment the puddle becomes surreal rather than just shiny.
- **The reflection mostly shows the wall, not the sky.** Puddle geometry means the dawn sky only appears at steep angles. Fix: make the reflected building a storey shorter, so the impossible geometry earns the sky.
