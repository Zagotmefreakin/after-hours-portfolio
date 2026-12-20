// AFTER HOURS · the Manan Gulati wall (2048 × 1280 px for 6.4 × 4 m, transparent, sRGB)
// Provenance: original artwork painted procedurally by Claude for this project, 18–19 Dec 2026.
// Visual benchmark: the owner's entrance concept (references/After-Hours-Entrance.png) — matched in
// spirit (off-white brush name, halftone paste-ups, acid accents), not copied. Every poster, illustration
// and slogan is original. Biography and VOID facts come only from the project's own content and the VOID
// README at v1.0.0. Fictional: the events, the lost-cat notice and the handwriting.
//
// Layering, oldest first: torn remnants of older nights → the painted name → weathering → newer
// paste-ups low and at the edges → stickers, marker and spray marks. The camera sits nearer the LEFT
// edge, so the largest paper is on the left and the right edge stays quieter.

import type { Painter } from '../contracts/establishing'
import { brushStroke, rng, sprayStroke, weather, type P, type Rand } from './brush'
import { BRUSH, dotWord } from './glyphs'
import { ACID, HAND, HEAVY, INK, MONO, RED, halftone, paper, print, sticker } from './paper'

const W = 2048, H = 1280

function word(ctx: CanvasRenderingContext2D, r: Rand, text: string, x0: number, y0: number, h: number, coat: 0 | 1) {
  const slant = 0.13
  let x = x0
  for (const ch of text) {
    const g = BRUSH[ch]
    const s = 1 + (r() - 0.5) * 0.08, lh = h * s, lw = g.w * h * s
    const dy = (r() - 0.5) * h * 0.06 - (x - x0) * 0.025 // line climbs slightly as it goes
    for (const stroke of g.s) {
      const pts = stroke.map(([u, v]) => [x + u * lw + (1 - v) * lh * slant, y0 + dy + v * lh] as P)
      brushStroke(ctx, pts, r, coat === 0
        ? { width: h * 0.24, color: '#d8cfb8', dry: 0.5, drips: r() < 0.7 ? 1 + Math.floor(r() * 3) : 0, spatter: 6 }
        : { width: h * 0.2, color: '#ece5d3', dry: 1.05, alpha: 0.75 })
    }
    x += lw + h * 0.2
  }
}

function name(ctx: CanvasRenderingContext2D, r: Rand) {
  // two coats: an absorbed first pass, then a brighter, drier second pass that leaves the first showing
  for (const coat of [0, 1] as const) {
    const rr = rng(coat ? 0x51 : 0x50)
    ctx.save()
    if (coat) ctx.translate(2, -1)
    word(ctx, rr, 'MANAN', 110, 92, 318, coat)
    word(ctx, rr, 'GULATI', 236, 476, 300, coat)
    ctx.restore()
  }
  // the underline swoosh, flicked off at speed so it runs dry
  brushStroke(ctx, [[290, 862], [760, 846], [1300, 822], [1700, 786]], r, { width: 34, color: '#e4dcc8', dry: 1.25, drips: 3, spatter: 10 })
}

function remnants(ctx: CanvasRenderingContext2D, r: Rand) {
  const old = (x: number, y: number, w: number, h: number, rot: number, words: string[], seed: number) =>
    paper(ctx, r, x, y, w, h, rot, (c) => {
      const s = rng(seed)
      halftone(c, 0, h * 0.28, w, h * 0.72, (u, v) => 0.45 + 0.4 * Math.sin(u * 7 + s() * 6) * Math.cos(v * 5 + s() * 6), 7, 0.26, '#3a3732')
      words.forEach((t, i) => print(c, t, 14, 58 + i * 58, HEAVY(52), '#2a2826'))
    }, { base: '#c9c2b0', rip: 0.55, fade: 0.82, bite: true })
  old(28, 150, 300, 420, -0.03, ['NACHT', 'SA 14.11'], 7)
  old(1690, 210, 330, 360, 0.02, ['…TECHNO', 'BIS 10'], 8)
  old(1100, 1020, 260, 300, 0.05, ['HALLE'], 9)
}

function posterAfterHours(c: CanvasRenderingContext2D, w: number, h: number) {
  c.fillStyle = INK; c.fillRect(0, 0, w, h * 0.34)
  print(c, 'AFTER', 18, 70, HEAVY(66), '#ece6d6')
  print(c, 'HOURS', 18, 134, HEAVY(66), '#ece6d6')
  // a loudspeaker cone, photocopied: rings, dust cap and a hard key light from the upper left
  halftone(c, 0, h * 0.34, w, h * 0.5, (u, v) => {
    const dx = u - 0.5, dy = (v - 0.5) * 0.66, r = Math.hypot(dx, dy) * 2
    if (r > 0.92) return 0.96
    if (r < 0.2) return 0.85 - (dx + dy) * 1.2
    return 0.42 + 0.3 * Math.cos(r * 34) + (dx + dy) * 0.6
  }, 5.5, 0.785, INK)
  print(c, '02:43', 18, h * 0.84 + 44, HEAVY(46), INK, { color: RED, dx: 4, dy: -3 })
  print(c, 'an unfinished world', 20, h * 0.84 + 70, MONO(15, 700), INK)
  print(c, 'doors when it is dark · no photos', 20, h * 0.84 + 90, MONO(13), INK)
}

function posterBpm(c: CanvasRenderingContext2D, _w: number, h: number) {
  print(c, '132', 10, 118, HEAVY(118), INK)
  print(c, 'BPM', 14, 182, HEAVY(64), INK)
  for (let i = 0; i < 4; i++) { c.fillStyle = RED; c.fillRect(16 + i * 52, 206, 42, 42) }
  print(c, 'four on the floor', 16, 280, MONO(16, 700), INK)
  print(c, 'through cold concrete', 16, 300, MONO(16, 700), INK)
  print(c, 'learning to mix. be patient.', 16, h - 18, MONO(13), INK)
}

function posterAcid(c: CanvasRenderingContext2D, w: number, h: number) {
  // a resonant saw: each ramp resets and rings, the way a 303 filter squelches
  c.strokeStyle = INK; c.lineWidth = 7; c.lineJoin = 'round'
  c.beginPath()
  for (let x = 0; x <= w; x += 2) {
    const ph = (x / (w / 3.2)) % 1
    const y = h * 0.62 - ph * h * 0.36 + Math.sin(ph * 46) * Math.exp(-ph * 7) * h * 0.14
    x ? c.lineTo(x, y) : c.moveTo(x, y)
  }
  c.stroke()
  print(c, '303', 14, 58, HEAVY(56), INK)
  print(c, 'squelch until the sky changes', 14, h - 16, MONO(12, 700), INK)
}

function posterLostCat(c: CanvasRenderingContext2D, w: number, h: number) {
  print(c, 'LOST', 16, 60, HEAVY(56), INK)
  // photocopied snapshot: grey halftone ground, a black sitting cat, two lit eyes
  halftone(c, 16, 74, w - 32, 120, (u, v) => 0.35 + v * 0.3 - u * 0.1, 4.5, 0.4, '#2b2a28')
  c.fillStyle = INK
  c.beginPath(); c.ellipse(w / 2, 166, 34, 30, 0, 0, 6.283); c.fill()
  c.beginPath(); c.arc(w / 2 + 4, 118, 19, 0, 6.283); c.fill()
  c.beginPath(); c.moveTo(w / 2 - 12, 106); c.lineTo(w / 2 - 8, 88); c.lineTo(w / 2 + 2, 101); c.fill()
  c.beginPath(); c.moveTo(w / 2 + 8, 100); c.lineTo(w / 2 + 19, 87); c.lineTo(w / 2 + 21, 106); c.fill()
  c.lineWidth = 8; c.strokeStyle = INK; c.lineCap = 'round'
  c.beginPath(); c.moveTo(w / 2 + 28, 186); c.quadraticCurveTo(w / 2 + 70, 190, w / 2 + 58, 150); c.stroke()
  c.fillStyle = '#e8e3d4'; c.fillRect(w / 2 - 4, 115, 4, 3); c.fillRect(w / 2 + 9, 115, 4, 3)
  print(c, 'black cat', 16, 222, MONO(17, 700), INK)
  print(c, 'answers to nothing', 16, 242, MONO(14), INK)
  print(c, 'moves when unobserved', 16, 260, MONO(14), INK)
  // tear-off tabs
  for (let i = 0; i < 6; i++) {
    c.strokeStyle = 'rgba(0,0,0,0.5)'; c.lineWidth = 1; c.setLineDash([3, 3])
    c.beginPath(); c.moveTo(16 + i * ((w - 32) / 6), 274); c.lineTo(16 + i * ((w - 32) / 6), h); c.stroke()
  }
  c.setLineDash([])
  c.save(); c.translate(26, 300); c.rotate(-0.08); print(c, '→ try the TV', 0, 0, HAND(20), '#1d3fae'); c.restore()
}

function posterVoid(c: CanvasRenderingContext2D, w: number, _h: number) {
  dotWord(c, 'VOID', 22, 34, 7.2, '#f0ede4', '#262422', RED)
  print(c, 'v1.0.0', 22, 128, HEAVY(34), '#f0ede4')
  print(c, 'OUT NOW', 22, 162, HEAVY(26), RED)
  print(c, 'android tv launcher', 22, 200, MONO(14, 700), '#d8d4c8')
  print(c, 'no ads · no clutter', 22, 220, MONO(14), '#d8d4c8')
  print(c, 'drive it with the remote', 22, 238, MONO(14), '#d8d4c8')
  c.fillStyle = '#d8d4c8'; c.fillRect(22, 256, w - 44, 1.5)
  print(c, 'github.com/Zagotmefreakin/VOID', 22, 280, MONO(13, 700), '#f0ede4')
}

type Tear = 'tl' | 'tr' | 'bl' | 'br' | 'l' | 'r'

/** Paste-up weathering, all inside the poster's own frame. Uses its own seed so the wall's main
 *  random stream (and every other shape on it) is unchanged. */
function pasted(
  ctx: CanvasRenderingContext2D, r: Rand, x: number, y: number, w: number, h: number, rot: number,
  draw: (c: CanvasRenderingContext2D) => void, o: Parameters<typeof paper>[8], seed: number, tear: Tear,
) {
  const s = rng(seed)
  // an older night underneath: bleached, pulpy, a little larger and skewed, its print sun-ghosted
  paper(ctx, s, x - 10 + s() * 8, y - 14 + s() * 10, w + 18, h + 20, rot + (s() - 0.5) * 0.05, (c) => {
    halftone(c, 0, h * 0.5, w + 18, h * 0.5, (u, v) => 0.3 + 0.25 * Math.sin(u * 9 + v * 4), 6, 0.6, '#8f897b')
    print(c, s() < 0.5 ? 'SA 21' : 'FR 03', 12, 52, HEAVY(44), '#a49d8c')
  }, { base: '#d6cfbd', rip: 0.3, fade: 0.9, bite: true })
  paper(ctx, r, x, y, w, h, rot, draw, o)

  ctx.save()
  ctx.translate(x + w / 2, y + h / 2); ctx.rotate(rot); ctx.translate(-w / 2, -h / 2)
  ctx.save(); ctx.beginPath(); ctx.rect(2, 2, w - 4, h - 4); ctx.clip()

  // soaked foot: darker, slightly see-through where rain wicks up from the bottom
  const sh = h * (0.16 + s() * 0.08)
  let g = ctx.createLinearGradient(0, h - sh, 0, h)
  g.addColorStop(0, 'rgba(20,16,10,0)'); g.addColorStop(1, 'rgba(20,16,10,0.42)')
  ctx.fillStyle = g; ctx.fillRect(0, h - sh, w, sh)
  ctx.globalCompositeOperation = 'destination-out'
  g = ctx.createLinearGradient(0, h - sh * 0.7, 0, h)
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.22)')
  ctx.fillStyle = g; ctx.fillRect(0, h - sh, w, sh)
  ctx.globalCompositeOperation = 'source-over'
  // tide line where the wet stopped
  ctx.strokeStyle = 'rgba(60,46,28,0.28)'; ctx.lineWidth = 2
  ctx.beginPath()
  for (let u = 0; u <= w; u += 8) { const yy = h - sh * 0.82 + Math.sin(u * 0.05 + seed) * 5 + (s() - 0.5) * 3; u ? ctx.lineTo(u, yy) : ctx.moveTo(u, yy) }
  ctx.stroke()

  // wheat-paste wrinkles: short vertical ripples hanging from the top edge, lit from above
  for (let i = 0, n = Math.round(w / 22); i < n; i++) {
    const u = 6 + s() * (w - 12), len = 14 + s() * h * 0.14, bend = (s() - 0.5) * 8
    ctx.lineWidth = 2.2 + s() * 1.5
    ctx.strokeStyle = 'rgba(255,250,235,0.22)'
    ctx.beginPath(); ctx.moveTo(u, 2); ctx.quadraticCurveTo(u + bend, len * 0.5, u + bend * 0.4, len); ctx.stroke()
    ctx.strokeStyle = 'rgba(0,0,0,0.2)'; ctx.lineWidth *= 0.7
    ctx.beginPath(); ctx.moveTo(u + 2.5, 2); ctx.quadraticCurveTo(u + 2.5 + bend, len * 0.5, u + 2.5 + bend * 0.4, len); ctx.stroke()
  }
  ctx.restore()

  // torn-away chunk: the older bleached paper shows through, ringed by the white fibrous core
  const tw = w * (0.28 + s() * 0.14), th = h * (0.2 + s() * 0.12)
  const [cx, cy, ax, ay] = ({
    tl: [0, 0, 1, 1], tr: [w, 0, -1, 1], bl: [0, h, 1, -1], br: [w, h, -1, -1],
    l: [0, h * (0.35 + s() * 0.3), 1, 0], r: [w, h * (0.35 + s() * 0.3), -1, 0],
  } as Record<Tear, number[]>)[tear]
  const pts: P[] = []
  const N = 22
  for (let i = 0; i <= N; i++) {
    const a = i / N, j = 1 + (s() - 0.5) * 0.35
    if (ay === 0) { // a bite out of the side
      const t = a * Math.PI
      pts.push([cx + ax * Math.sin(t) * tw * j, cy - Math.cos(t) * th * j])
    } else {
      const t = a * Math.PI / 2
      pts.push([cx + ax * Math.cos(t) * tw * j, cy + ay * Math.sin(t) * th * j])
    }
  }
  const edge = new Path2D()
  if (ay !== 0) edge.moveTo(cx, cy); else edge.moveTo(cx, cy - th)
  for (const p of pts) edge.lineTo(p[0], p[1])
  edge.closePath()
  ctx.save(); ctx.beginPath(); ctx.rect(0, 0, w, h); ctx.clip()
  ctx.fillStyle = '#d3ccb9'; ctx.fill(edge)
  ctx.save(); ctx.clip(edge)
  for (let i = 0; i < 70; i++) { // pulp: blotchy fibres and sun-bleach
    ctx.fillStyle = s() < 0.5 ? 'rgba(255,252,240,0.35)' : 'rgba(120,110,90,0.18)'
    ctx.beginPath(); ctx.arc(cx + ax * s() * tw - (ax === 0 ? 0 : 0), cy + (ay || (s() - 0.5) * 2) * s() * th, 1 + s() * 3.5, 0, 6.283); ctx.fill()
  }
  ctx.restore()
  ctx.strokeStyle = '#f2ecdc'; ctx.lineWidth = 3.2; ctx.lineJoin = 'round'
  ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.stroke()
  ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 1
  ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0] - ax * 2.5, p[1] - (ay || 0) * 2.5) : ctx.moveTo(p[0] - ax * 2.5, p[1] - (ay || 0) * 2.5)); ctx.stroke()
  ctx.restore()
  ctx.restore()
}

function posters(ctx: CanvasRenderingContext2D, r: Rand) {
  pasted(ctx, r, 52, 856, 300, 404, -0.025, (c) => posterAfterHours(c, 300, 420), {}, 0xa1, 'r')
  pasted(ctx, r, 372, 904, 230, 330, 0.03, (c) => posterBpm(c, 230, 330), { rip: 0.08 }, 0xa2, 'bl')
  pasted(ctx, r, 618, 992, 196, 196, -0.06, (c) => posterAcid(c, 196, 196), { base: ACID }, 0xa3, 'r')
  pasted(ctx, r, 1530, 900, 250, 300, 0.018, (c) => posterVoid(c, 250, 300), { base: '#121212' }, 0xa4, 'br')
  pasted(ctx, r, 1812, 868, 196, 330, -0.035, (c) => posterLostCat(c, 196, 330), { base: '#e6e2d6', rip: 0.12 }, 0xa5, 'br')
}

function marks(ctx: CanvasRenderingContext2D, r: Rand) {
  sticker(ctx, r, 586, 932, 30, ACID, '303', INK)
  sticker(ctx, r, 1470, 1150, 26, ACID, '303', INK)
  sticker(ctx, r, 1014, 1134, 22, RED, '03', '#f3eee2')
  // the only handwriting on the wall: chalk-pale marker, small, where someone would lean
  ctx.save(); ctx.translate(850, 1184); ctx.rotate(-0.04); ctx.globalAlpha = 0.78
  print(ctx, 'still unfinished.', 0, 0, HAND(30), '#d9d4c6'); ctx.restore()
  // utility spray at the right edge pointing towards the warehouse door
  const red = '#c9442e'
  sprayStroke(ctx, [[1850, 1248], [1990, 1248]], 9, red, r)
  sprayStroke(ctx, [[1964, 1228], [1994, 1248], [1964, 1268]], 9, red, r)
}

export const paintWall: Painter = (ctx, width, height) => {
  const r = rng(0x0243)
  ctx.save()
  ctx.scale(width / W, height / H)
  remnants(ctx, r)
  name(ctx, r)
  weather(ctx, W, H, r)
  posters(ctx, r)
  marks(ctx, r)
  ctx.restore()
}
