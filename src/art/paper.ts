// AFTER HOURS · paper: wheatpasted sheets, halftone, photocopy distress
// Provenance: original procedural code by Claude for this project, 18 Dec 2026. Poster text uses only
// system fonts already on the device (no downloads); every illustration is generated here.

import type { Rand } from './brush'

export const HEAVY = (px: number) => `900 ${px}px "Arial Black", "Helvetica Neue", Helvetica, Arial, sans-serif`
export const MONO = (px: number, w = 400) => `${w} ${px}px "Courier New", Courier, monospace`
export const HAND = (px: number) => `${px}px "Bradley Hand", "Marker Felt", "Segoe Print", cursive`
export const INK = '#151413'
export const RED = '#d8321f'
export const ACID = '#c9ee3a'

/** Hand-torn outline. `rip` (0..1) tears the bottom away, `bite` removes a corner. */
function torn(r: Rand, w: number, h: number, rip: number, bite: boolean): Path2D {
  const p = new Path2D()
  const j = () => (r() - 0.5) * 3.2
  p.moveTo(j(), j())
  for (let x = 6; x < w; x += 6) p.lineTo(x, j())
  for (let y = 6; y < h; y += 6) p.lineTo(w + j(), y)
  let b = 0
  for (let x = w; x > 0; x -= 7) {
    b = Math.max(0, Math.min(h * rip, b + (r() - 0.45) * h * rip * 0.22))
    p.lineTo(x, h - b + j())
  }
  for (let y = h; y > 0; y -= 6) {
    if (bite && y < h * 0.22) { p.lineTo(h * 0.2 - y + j(), y); continue }
    p.lineTo(j(), y)
  }
  p.closePath()
  return p
}

function grime(ctx: CanvasRenderingContext2D, r: Rand, w: number, h: number, base: string) {
  ctx.save()
  // wheatpaste wrinkles: a light and a dark crease side by side
  for (let k = 0; k < 5 + r() * 6; k++) {
    const x0 = r() * w, y0 = r() * h * 0.3, x1 = x0 + (r() - 0.5) * w * 0.5, y1 = y0 + h * (0.3 + r() * 0.7)
    const mx = (x0 + x1) / 2 + (r() - 0.5) * 30
    for (const [c, o] of [['rgba(255,255,255,0.2)', 0], ['rgba(0,0,0,0.2)', 1.6]] as const) {
      ctx.strokeStyle = c; ctx.lineWidth = 1.1
      ctx.beginPath(); ctx.moveTo(x0 + o, y0); ctx.quadraticCurveTo(mx + o, (y0 + y1) / 2, x1 + o, y1); ctx.stroke()
    }
  }
  // rain streaks and damp stains
  for (let k = 0; k < 18; k++) {
    ctx.fillStyle = `rgba(70,52,30,${0.03 + r() * 0.06})`
    ctx.fillRect(r() * w, 0, 1.5 + r() * 5, h * (0.2 + r() * 0.8))
  }
  for (let k = 0; k < 3; k++) {
    const x = r() * w, y = r() * h, R = 30 + r() * w * 0.4
    const g = ctx.createRadialGradient(x, y, 0, x, y, R)
    g.addColorStop(0, 'rgba(105,80,40,0.16)'); g.addColorStop(1, 'rgba(105,80,40,0)')
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h)
  }
  // toner dropout (paper-coloured specks show only on ink) and dust
  for (let k = 0; k < w * h / 160; k++) {
    ctx.fillStyle = r() < 0.7 ? base : 'rgba(0,0,0,0.5)'
    ctx.globalAlpha = 0.3 + r() * 0.6
    ctx.fillRect(r() * w, r() * h, 0.8 + r() * 1.6, 0.8 + r() * 1.6)
  }
  ctx.restore()
}

/** Paste one sheet. `draw` paints content in the sheet's own pixel space (0..w, 0..h). */
export function paper(
  ctx: CanvasRenderingContext2D, r: Rand, x: number, y: number, w: number, h: number, rot: number,
  draw: (ctx: CanvasRenderingContext2D) => void, o: { base?: string; rip?: number; bite?: boolean; fade?: number } = {},
) {
  const base = o.base ?? '#dcd6c6'
  ctx.save()
  ctx.translate(x + w / 2, y + h / 2); ctx.rotate(rot); ctx.translate(-w / 2, -h / 2)
  ctx.globalAlpha = o.fade ?? 1
  const edge = torn(r, w, h, o.rip ?? 0.04, o.bite ?? false)
  // paste glaze that spread past the paper
  ctx.save(); ctx.globalAlpha *= 0.16; ctx.strokeStyle = '#cfc4a2'; ctx.lineWidth = 12; ctx.stroke(edge); ctx.restore()
  ctx.save()
  ctx.clip(edge)
  ctx.fillStyle = base; ctx.fillRect(-4, -4, w + 8, h + 8)
  draw(ctx)
  grime(ctx, r, w, h, base)
  ctx.restore()
  ctx.globalAlpha *= 0.45; ctx.strokeStyle = '#000'; ctx.lineWidth = 1.4; ctx.stroke(edge)
  ctx.restore()
}

/** Rotated dot screen of any density function f(u, v) → 0..1. */
export function halftone(
  ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number,
  f: (u: number, v: number) => number, cell: number, angle: number, color: string,
) {
  ctx.save()
  ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip()
  ctx.fillStyle = color
  const cx = x + w / 2, cy = y + h / 2, R = Math.hypot(w, h) / 2 + cell
  const c = Math.cos(angle), s = Math.sin(angle)
  for (let i = -R; i < R; i += cell) for (let j = -R; j < R; j += cell) {
    const px = cx + i * c - j * s, py = cy + i * s + j * c
    if (px < x - cell || px > x + w + cell || py < y - cell || py > y + h + cell) continue
    const d = Math.min(1, f((px - x) / w, (py - y) / h))
    if (d < 0.03) continue
    ctx.beginPath(); ctx.arc(px, py, Math.sqrt(d) * cell * 0.64, 0, 6.283); ctx.fill()
  }
  ctx.restore()
}

/** Text with an optional misregistered second pass, like a cheap two-colour print run. */
export function print(
  ctx: CanvasRenderingContext2D, text: string, x: number, y: number, font: string, color: string,
  mis?: { color: string; dx: number; dy: number },
) {
  ctx.save()
  ctx.font = font; ctx.textBaseline = 'alphabetic'
  if (mis) { ctx.fillStyle = mis.color; ctx.globalAlpha = 0.85; ctx.fillText(text, x + mis.dx, y + mis.dy); ctx.globalAlpha = 1 }
  ctx.fillStyle = color; ctx.fillText(text, x, y)
  ctx.restore()
}

export function sticker(ctx: CanvasRenderingContext2D, r: Rand, x: number, y: number, rad: number, fill: string, text: string, ink: string) {
  ctx.save()
  ctx.translate(x, y); ctx.rotate((r() - 0.5) * 0.9)
  ctx.fillStyle = fill
  ctx.beginPath(); ctx.arc(0, 0, rad, 0, 6.283); ctx.fill()
  ctx.fillStyle = ink; ctx.font = HEAVY(rad * 0.78); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
  ctx.fillText(text, 0, rad * 0.06)
  // scuffed vinyl and a peeled edge
  ctx.globalCompositeOperation = 'destination-out'
  for (let k = 0; k < 60; k++) { ctx.globalAlpha = r(); ctx.fillRect((r() - 0.5) * rad * 2, (r() - 0.5) * rad * 2, 1 + r() * 2, 1) }
  ctx.globalAlpha = 1
  ctx.beginPath(); ctx.moveTo(rad * 0.55, -rad); ctx.lineTo(rad * 1.1, -rad); ctx.lineTo(rad * 1.1, -rad * 0.4); ctx.closePath(); ctx.fill()
  ctx.restore()
}
