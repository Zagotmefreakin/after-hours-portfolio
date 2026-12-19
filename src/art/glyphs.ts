// AFTER HOURS · letterforms
// Provenance: original skeletons drawn by Claude for this project, 18 Dec 2026. Not derived from any font.
// BRUSH letters are gesture paths (one entry per brush movement, in painting order) inside a unit box,
// x across the letter's own width, y down. DOTS is a 5×7 matrix after VOID v1.0.0's dot clock and
// wordmark (owner's own app, docs/screenshots/v1.0.0/audit-home.png), redrawn, not copied.

import type { P } from './brush'

const arc = (cx: number, cy: number, rx: number, ry: number, a0: number, a1: number, steps = 12): P[] =>
  Array.from({ length: steps + 1 }, (_, i) => {
    const a = ((a0 + ((a1 - a0) * i) / steps) * Math.PI) / 180
    return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry] as P
  })

export const BRUSH: Record<string, { w: number; s: P[][] }> = {
  M: { w: 1.02, s: [
    [[0.05, 0.02], [0.03, 0.5], [0.0, 1.0]],
    [[0.07, 0.0], [0.3, 0.38], [0.5, 0.68]],
    [[0.5, 0.68], [0.72, 0.32], [0.95, 0.0]],
    [[0.95, 0.02], [0.98, 0.52], [1.0, 1.0]],
  ] },
  A: { w: 0.86, s: [
    [[0.5, 0.0], [0.26, 0.5], [0.0, 1.0]],
    [[0.52, 0.02], [0.77, 0.52], [1.0, 1.0]],
    [[0.14, 0.66], [0.5, 0.62], [0.9, 0.6]],
  ] },
  N: { w: 0.82, s: [
    [[0.02, 0.0], [0.01, 0.5], [0.0, 1.0]],
    [[0.03, 0.0], [0.5, 0.5], [0.97, 1.0]],
    [[1.0, 1.0], [1.0, 0.5], [0.99, 0.0]],
  ] },
  G: { w: 0.88, s: [
    arc(0.5, 0.5, 0.5, 0.5, -38, -338, 22),
    [[0.56, 0.56], [0.8, 0.55], [1.0, 0.56], [0.99, 0.9]],
  ] },
  U: { w: 0.78, s: [
    [[0.0, 0.0], [0.0, 0.35], ...arc(0.5, 0.62, 0.5, 0.38, 180, 0, 14), [1.0, 0.35], [1.0, 0.0]],
  ] },
  L: { w: 0.62, s: [
    [[0.05, 0.0], [0.02, 0.5], [0.0, 0.99]],
    [[0.0, 0.97], [0.45, 0.96], [0.9, 0.94]],
  ] },
  T: { w: 0.8, s: [
    [[-0.04, 0.06], [0.5, 0.01], [1.04, 0.03]],
    [[0.51, 0.03], [0.5, 0.5], [0.48, 1.0]],
  ] },
  I: { w: 0.24, s: [[[0.5, 0.0], [0.51, 0.5], [0.52, 1.0]]] },
}

export const DOTS: Record<string, string[]> = {
  V: ['X...X', 'X...X', 'X...X', 'X...X', 'X...X', '.X.X.', '..X..'],
  O: ['.XXX.', 'X...X', 'X...X', 'X...X', 'X...X', 'X...X', '.XXX.'],
  I: ['.XXX.', '..X..', '..X..', '..X..', '..X..', '..X..', '.XXX.'],
  D: ['XXXX.', 'X...X', 'X...X', 'X...X', 'X...X', 'X...X', 'XXXX.'],
}

/**
 * Dot-matrix word. `off` dots are drawn faintly so the matrix reads as an LED panel; `dot` is the lit colour.
 * A red full stop follows when `stop` is given. Returns total width.
 */
export function dotWord(
  ctx: CanvasRenderingContext2D, word: string, x: number, y: number, pitch: number,
  dot: string, off: string | null, stop: string | null,
) {
  const rad = pitch * 0.36
  let cx = x
  for (const ch of word) {
    const g = DOTS[ch]
    for (let row = 0; row < 7; row++) for (let col = 0; col < 5; col++) {
      const on = g[row][col] === 'X'
      if (!on && !off) continue
      ctx.fillStyle = on ? dot : (off as string)
      ctx.beginPath(); ctx.arc(cx + col * pitch + pitch / 2, y + row * pitch + pitch / 2, on ? rad : rad * 0.82, 0, 6.283); ctx.fill()
    }
    cx += 6 * pitch
  }
  if (stop) {
    ctx.fillStyle = stop
    ctx.fillRect(cx, y + 6 * pitch + pitch * 0.12, pitch * 0.76, pitch * 0.76)
    cx += pitch
  }
  return cx - x
}
