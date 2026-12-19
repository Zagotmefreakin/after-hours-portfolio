// AFTER HOURS · street art toolkit (brush, spray, drips, weathering)
// Provenance: original procedural code written by Claude for this project, 18 Dec 2026.
// No images, traced artwork or downloaded fonts. Deterministic: same seed, same wall.

export type Rand = () => number
export type P = readonly [number, number]
type V = [number, number]

/** mulberry32, so every painter is repeatable between loads and devices. */
export function rng(seed: number): Rand {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export const gauss = (r: Rand) => (r() + r() + r() + r() - 2) / 2

/** Catmull-Rom resample: hand-placed skeleton points become an even, smooth gesture. */
export function resample(pts: readonly P[], step: number): V[] {
  const out: V[] = []
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)]
    const n = Math.max(2, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / step))
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t
      const f = (a: number, b: number, c: number, d: number) =>
        0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3)
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])])
    }
  }
  const last = pts[pts.length - 1]
  out.push([last[0], last[1]])
  return out
}

/** A run of paint: tapers, wobbles slightly and ends in a round bead. */
export function drip(ctx: CanvasRenderingContext2D, x: number, y: number, len: number, w: number, r: Rand) {
  let px = x, py = y
  const sway = (r() - 0.5) * 0.06
  for (let j = 0; j < len; j += 2) {
    const k = j / len
    ctx.lineWidth = w * (1 - 0.55 * k)
    ctx.beginPath(); ctx.moveTo(px, py)
    px += sway * 2 + (r() - 0.5) * 0.35; py += 2
    ctx.lineTo(px, py); ctx.stroke()
  }
  ctx.beginPath(); ctx.ellipse(px, py + w * 0.15, w * 0.42, w * 0.55, 0, 0, Math.PI * 2); ctx.fill()
}

export interface BrushOpts { width: number; color: string; dry?: number; drips?: number; spatter?: number; alpha?: number }

/**
 * A loaded flat brush dragged along a path. The core carries the colour; individual bristles carry the
 * edge texture and run dry towards the end of the gesture (edges first), which gives dry-brush breakup
 * that follows the movement instead of random noise laid over clean type.
 */
export function brushStroke(ctx: CanvasRenderingContext2D, pts: readonly P[], r: Rand, o: BrushOpts) {
  const path = resample(pts, 3)
  const n = path.length
  const L = [0]
  for (let i = 1; i < n; i++) L.push(L[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]))
  const total = L[n - 1] || 1
  const nx: number[] = [], ny: number[] = []
  for (let i = 0; i < n; i++) {
    const a = path[Math.max(0, i - 1)], b = path[Math.min(n - 1, i + 1)]
    const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1
    nx.push(-dy / d); ny.push(dx / d)
  }
  const dry = o.dry ?? 0.5, alpha = o.alpha ?? 1
  const ph = r() * 6.28
  // pressure: lands lighter, swells and thins with the arm, lifts at the end
  const press = (t: number) => Math.min(1, 0.6 + t * 5) * (t > 0.78 ? 1 - (t - 0.78) * 1.5 : 1) * (0.86 + 0.2 * Math.sin(t * 4.1 + ph))

  ctx.save()
  ctx.strokeStyle = o.color; ctx.fillStyle = o.color; ctx.lineCap = 'round'; ctx.lineJoin = 'round'

  // core
  ctx.globalAlpha = 0.88 * alpha
  ctx.lineCap = 'butt'
  ctx.lineWidth = o.width * 0.74
  ctx.beginPath()
  let started = false
  for (let i = 0; i < n; i++) {
    const t = L[i] / total
    if (t < 0.05 || t > 0.86 - dry * 0.12) continue
    if (!started) { ctx.moveTo(path[i][0], path[i][1]); started = true } else ctx.lineTo(path[i][0], path[i][1])
  }
  ctx.stroke()
  ctx.lineCap = 'round'

  // bristles
  const count = Math.max(8, Math.round(o.width / 1.3))
  for (let b = 0; b < count; b++) {
    const u = (b / (count - 1)) * 2 - 1 + (r() - 0.5) * 0.06
    const edge = Math.abs(u)
    const load = 0.95 + r() * 0.2 - edge * 0.3
    ctx.lineWidth = 2 + r() * 3.2
    ctx.globalAlpha = (0.65 + r() * 0.35) * alpha
    const wob = r() * 6.28, wobF = 0.004 + r() * 0.012
    let nz = 0, pen = false
    ctx.beginPath()
    for (let i = 0; i < n; i++) {
      const t = L[i] / total
      nz = nz * 0.95 + (r() - 0.5) * 0.11
      const paint = load - t * dry * (0.55 + edge * 1.1) + nz
      if (paint < 0.22 + edge * 0.12) { pen = false; continue }
      const off = u * o.width * 0.5 * press(t) + Math.sin(L[i] * wobF + wob) * 1.6
      const x = path[i][0] + nx[i] * off, y = path[i][1] + ny[i] * off
      if (!pen) { ctx.moveTo(x, y); pen = true } else ctx.lineTo(x, y)
    }
    ctx.stroke()
  }

  // drips from the lower edge of the gesture
  ctx.globalAlpha = 0.9 * alpha
  for (let k = 0; k < (o.drips ?? 0); k++) {
    const i = Math.floor((0.1 + r() * 0.75) * n)
    const side = ny[i] >= 0 ? 1 : -1
    const half = o.width * 0.5 * press(L[i] / total) * 0.78
    drip(ctx, path[i][0] + nx[i] * half * side, path[i][1] + ny[i] * half * side, 14 + Math.pow(r(), 2.4) * 210, 3 + r() * 5, r)
  }

  // flicked spatter where the brush landed and lifted
  for (let k = 0; k < (o.spatter ?? 0); k++) {
    const i = r() < 0.5 ? Math.floor(r() * n * 0.12) : n - 1 - Math.floor(r() * n * 0.12)
    const d = o.width * (0.5 + r() * 1.4)
    const a = r() * 6.28
    ctx.globalAlpha = (0.4 + r() * 0.5) * alpha
    ctx.beginPath(); ctx.arc(path[i][0] + Math.cos(a) * d, path[i][1] + Math.sin(a) * d, 0.6 + r() * 2.4, 0, 6.283); ctx.fill()
  }
  ctx.restore()
}

/** Aerosol: a soft core plus gaussian overspray dots. Used for marks and stencils, not the name. */
export function sprayStroke(ctx: CanvasRenderingContext2D, pts: readonly P[], width: number, color: string, r: Rand, density = 1) {
  const path = resample(pts, 2)
  ctx.save()
  ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineCap = 'round'; ctx.lineJoin = 'round'
  ctx.globalAlpha = 0.75; ctx.lineWidth = width * 0.7
  ctx.beginPath(); path.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke()
  for (const [x, y] of path) {
    for (let k = 0; k < 7 * density; k++) {
      const d = gauss(r) * width * 1.3
      const a = r() * 6.283
      ctx.globalAlpha = 0.25 + r() * 0.45
      ctx.beginPath(); ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, 0.4 + r() * 1.1, 0, 6.283); ctx.fill()
    }
  }
  ctx.restore()
}

/**
 * Age everything painted so far: pitted concrete eats the paint, rain scrapes it horizontally where
 * the wall was cleaned, and a few large patches have flaked away. Runs before newer posters go up.
 */
export function weather(ctx: CanvasRenderingContext2D, w: number, h: number, r: Rand, amount = 1) {
  ctx.save()
  ctx.globalCompositeOperation = 'destination-out'
  ctx.fillStyle = '#000'
  for (let k = 0; k < (w * h / 1400) * amount; k++) {
    ctx.globalAlpha = 0.25 + r() * 0.5
    ctx.beginPath(); ctx.arc(r() * w, r() * h, 0.4 + Math.pow(r(), 4) * 1.8, 0, 6.283); ctx.fill()
  }
  for (let k = 0; k < 26 * amount; k++) {
    const cx = r() * w, cy = r() * h, R = 14 + r() * 60
    for (let j = 0; j < 90; j++) {
      const a = r() * 6.283, d = Math.sqrt(r()) * R
      ctx.globalAlpha = 0.2 + r() * 0.6
      ctx.beginPath(); ctx.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.7, 1 + r() * 4, 0, 6.283); ctx.fill()
    }
  }
  for (let k = 0; k < 60 * amount; k++) {
    ctx.globalAlpha = 0.08 + r() * 0.22
    ctx.fillRect(r() * w, r() * h, 40 + r() * 340, 0.8 + r() * 2.2)
  }
  ctx.restore()
}
