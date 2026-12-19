// AFTER HOURS · warehouse number 03 (512 × 640 px for 1 × 1.25 m, transparent, sRGB)
// Provenance: original stencil drawn procedurally by Claude, 19 Dec 2026. "03" is the owner's choice
// (his birthday date). Off-white aerosol through a cut stencil: bridges, overspray, runs, wear.

import type { Painter } from '../contracts/establishing'
import { drip, gauss, rng, weather } from './brush'

const W = 512, H = 640, T = 58

function digits(): Path2D {
  const p = new Path2D()
  p.roundRect(64, 132, 148, 372, 74)
  p.moveTo(282, 196)
  p.bezierCurveTo(318, 110, 470, 112, 458, 220)
  p.bezierCurveTo(450, 288, 396, 314, 352, 318)
  p.moveTo(352, 318)
  p.bezierCurveTo(432, 320, 482, 372, 466, 448)
  p.bezierCurveTo(450, 538, 306, 548, 276, 456)
  return p
}

export const paintNumber: Painter = (ctx, width, height) => {
  const r = rng(0x03)
  ctx.save()
  ctx.scale(width / W, height / H)
  const p = digits()
  const paint = '#e6dfcd'

  // overspray: dots that escaped around the stencil edge
  ctx.lineWidth = T + 34
  const probe = new Path2D(p)
  ctx.fillStyle = paint
  for (let k = 0; k < 9000; k++) {
    const x = 30 + r() * 460, y = 90 + r() * 470
    if (!ctx.isPointInStroke(probe, x, y)) continue
    ctx.globalAlpha = 0.15 + r() * 0.35
    ctx.fillRect(x + gauss(r) * 3, y + gauss(r) * 3, 1 + r() * 1.4, 1 + r() * 1.4)
  }

  // the cut shape, slightly uneven pressure left to right
  ctx.globalAlpha = 0.93
  ctx.strokeStyle = paint; ctx.lineWidth = T; ctx.lineCap = 'butt'; ctx.lineJoin = 'round'
  ctx.stroke(p)

  // stencil bridges
  ctx.save()
  ctx.globalCompositeOperation = 'destination-out'; ctx.globalAlpha = 1
  for (const [x, y, w, h] of [[128, 96, 18, 72], [128, 470, 18, 72], [384, 92, 16, 70], [318, 296, 18, 44], [372, 498, 16, 70]]) ctx.fillRect(x, y, w, h)
  ctx.restore()

  // runs where the can was held too long
  ctx.fillStyle = paint; ctx.strokeStyle = paint; ctx.lineCap = 'round'; ctx.globalAlpha = 0.85
  for (const [x, y, l] of [[92, 470, 70], [190, 482, 120], [300, 488, 46], [438, 476, 96], [208, 210, 34]]) drip(ctx, x, y, l, 4 + r() * 3, r)

  ctx.globalAlpha = 1
  weather(ctx, W, H, r, 1.1)
  ctx.restore()
}
