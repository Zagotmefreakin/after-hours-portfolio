// AFTER HOURS · VOID idle screen (512 × 384 px, opaque, sRGB, full 4:3 CRT face)
// Provenance: drawn by Claude, 19 Dec 2026, after the owner's own VOID v1.0.0 identity
// (docs/screenshots/v1.0.0/audit-home.png): dot-matrix wordmark, red full stop, black field, grey type.
// A recreation for a browser scene, not a capture of the app. Codex adds glass, curvature, scanlines.
// The 16:9 picture area is centred (512 × 288 at y 48); the 4:3 bands above and below stay black,
// as a widescreen launcher letterboxes on an old set.

import type { Painter } from '../contracts/establishing'
import { dotWord } from './glyphs'
import { MONO } from './paper'

const W = 512, H = 384

export const paintVoidIdle: Painter = (ctx, width, height) => {
  ctx.save()
  ctx.scale(width / W, height / H)
  ctx.fillStyle = '#030303'; ctx.fillRect(0, 0, W, H)
  const g = ctx.createRadialGradient(W / 2, H / 2, 10, W / 2, H / 2, 300)
  g.addColorStop(0, '#111111'); g.addColorStop(1, '#070707')
  ctx.fillStyle = g; ctx.fillRect(0, 48, W, 288)

  // wordmark: 4 glyphs × 6 columns + stop = 25 pitches, sized to read from across the street
  const pitch = 16
  const wordW = 25 * pitch
  dotWord(ctx, 'VOID', (W - wordW) / 2, 116, pitch, '#f2f0ea', '#1c1c1c', '#e5322d')

  ctx.fillStyle = '#7d7a74'; ctx.font = MONO(15, 700); ctx.textAlign = 'center'
  ctx.fillText('v1.0.0 · android tv launcher', W / 2, 282)
  ctx.restore()
}
