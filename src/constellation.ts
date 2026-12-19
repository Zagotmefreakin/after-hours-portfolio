// Original procedural code by Claude for AFTER HOURS.
// SymphonyGraph in the puddle: a small constellation hung in the reflected sky. It lives on the
// reflection layer, so only the puddle ever shows it. Two draws (points + lines), fixed buffers,
// nothing allocated per frame. Click/tap/Enter rearranges it and shows a caption with a real link.
import * as THREE from 'three'
import { beatAt } from './beat'

const N = 28
const EYE = new THREE.Vector3(0, 1.58, 7.52) // street view; the layout is solved for this eye
const CX = 2.0, CZ = 2.2, RX = .55, RZ = .8 // where it sits in the puddle, seen from the street

function rng(seed: number) {
  return () => { seed |= 0; seed = seed + 0x6d2b79f5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed)
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 }
}
// a seeded layout in puddle space (xr, zr) plus a height, solved back to world space so the
// reflection lands where we want it: a point at height y reflects at (eye.y*p + y*eye) / (eye.y + y)
function layout(seed: number, out: Float32Array) {
  const r = rng(seed)
  for (let i = 0; i < N; i++) {
    const a = r() * Math.PI * 2, d = Math.pow(r(), .7)
    const xr = CX + Math.cos(a) * d * RX, zr = CZ + Math.sin(a) * d * RZ, y = .9 + r() * .4
    out[i * 3] = (xr * (EYE.y + y) - y * EYE.x) / EYE.y
    out[i * 3 + 1] = y
    out[i * 3 + 2] = (zr * (EYE.y + y) - y * EYE.z) / EYE.y
  }
}

export function constellation(scene: THREE.Scene, calm: boolean) {
  const from = new Float32Array(N * 3), to = new Float32Array(N * 3), pos = new Float32Array(N * 3)
  let seed = 7
  layout(seed, to); pos.set(to); from.set(to)
  // topology: each star links to its two nearest neighbours in the first layout; kept on rearrange
  const pairs: number[] = []
  for (let i = 0; i < N; i++) {
    const near = [-1, -1], dist = [Infinity, Infinity]
    for (let j = 0; j < N; j++) {
      if (j === i) continue
      const dx = to[i * 3] - to[j * 3], dz = to[i * 3 + 2] - to[j * 3 + 2], d = dx * dx + dz * dz
      if (d < dist[0]) { dist[1] = dist[0]; near[1] = near[0]; dist[0] = d; near[0] = j } else if (d < dist[1]) { dist[1] = d; near[1] = j }
    }
    for (const j of near) if (!pairs.some((_, k) => k % 2 === 0 && ((pairs[k] === j && pairs[k + 1] === i) || (pairs[k] === i && pairs[k + 1] === j)))) pairs.push(i, j)
  }
  const E = pairs.length / 2
  const linePos = new Float32Array(E * 6)
  // additive colour, alpha written as 0: the water shader then keeps it inside the pool only
  const blend = { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.ZeroFactor, transparent: true, depthTest: false, depthWrite: false } as const
  const starMat = new THREE.PointsMaterial({ color: new THREE.Color(.12, .16, .25), size: 2, sizeAttenuation: false, ...blend })
  const lineMat = new THREE.LineBasicMaterial({ color: new THREE.Color(.04, .055, .09), ...blend })
  const pGeo = new THREE.BufferGeometry(); pGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  const lGeo = new THREE.BufferGeometry(); lGeo.setAttribute('position', new THREE.BufferAttribute(linePos, 3))
  const stars = new THREE.Points(pGeo, starMat), lines = new THREE.LineSegments(lGeo, lineMat)
  for (const o of [stars, lines]) { o.layers.set(2); o.frustumCulled = false; o.renderOrder = 6; scene.add(o) }
  const syncLines = () => {
    for (let e = 0; e < E; e++) for (let k = 0; k < 2; k++) {
      const p = pairs[e * 2 + k] * 3, q = e * 6 + k * 3
      linePos[q] = pos[p]; linePos[q + 1] = pos[p + 1]; linePos[q + 2] = pos[p + 2]
    }
    lGeo.attributes.position.needsUpdate = true; pGeo.attributes.position.needsUpdate = true
  }
  syncLines()

  // the click target: a small patch of water over the reflection, inside the puddle's own target
  const proxy = new THREE.Mesh(new THREE.BoxGeometry(RX * 2.2, .1, RZ * 1.6), new THREE.MeshBasicMaterial({ visible: false }))
  proxy.position.set(CX, .06, CZ); scene.add(proxy)
  const anchor = new THREE.Vector3(CX, .05, CZ)

  let sound = false
  const btn = document.getElementById('btn-sound')
  if (btn) {
    const read = () => { sound = btn.getAttribute('aria-pressed') === 'true' }
    read(); new MutationObserver(read).observe(btn, { attributes: true, attributeFilter: ['aria-pressed'] })
  }
  let tween = -1 // seconds into a rearrange, -1 when idle
  let age = 0 // one shimmer ~20 s in, after the opening settles and before the first train (~35 s)
  const base = starMat.color.r, k1 = starMat.color.g / base, k2 = starMat.color.b / base
  return {
    proxy, anchor,
    rearrange() {
      seed = (seed * 31 + 11) % 100003
      from.set(pos); layout(seed, to)
      if (calm) { pos.set(to); syncLines() } else tween = 0
    },
    update(dt: number) {
      if (tween >= 0) {
        tween = Math.min(1.2, tween + dt)
        const u = tween / 1.2, e = u < .5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2
        for (let i = 0; i < N * 3; i++) pos[i] = from[i] + (to[i] - from[i]) * e
        syncLines()
        if (tween >= 1.2) tween = -1
      }
      age += dt
      const glint = calm || age < 20 || age > 22.5 ? 0 : Math.sin(Math.PI * (age - 20) / 2.5)
      const kick = calm || !sound ? 0 : Math.exp(-beatAt(performance.now() / 1000).f * 6)
      const b = base * (1 + .45 * kick + 1.6 * glint)
      starMat.color.setRGB(b, b * k1, b * k2)
      starMat.size = 2 + kick + 1.5 * glint
    },
  }
}

// a small polite caption with a real link; hides after 8 s or on Esc
export function constellationCaption() {
  const el = document.createElement('div')
  el.className = 'sg-caption'; el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'polite'); el.hidden = true
  const text = document.createElement('span'); text.textContent = 'SymphonyGraph — a live music-taste universe '
  const a = document.createElement('a')
  a.href = 'https://music-taste-graph.vercel.app/'; a.target = '_blank'; a.rel = 'noopener'; a.textContent = 'open ↗'
  el.append(text, a); document.body.appendChild(el)
  let timer = 0
  const hide = () => { el.hidden = true; clearTimeout(timer) }
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && !el.hidden) hide() })
  // keep it up while the pointer or focus is on it
  el.addEventListener('focusin', () => clearTimeout(timer))
  el.addEventListener('focusout', () => { timer = window.setTimeout(hide, 8000) })
  return {
    show() { el.hidden = false; clearTimeout(timer); timer = window.setTimeout(hide, 8000) },
  }
}
