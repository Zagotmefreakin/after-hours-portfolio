// Original code by Claude for AFTER HOURS.
// Water story on the concrete (art direction 1A.2, sections 2.5 and 2.6): runoff streaks under
// ledges and brackets, a damp band at the wall foot, a wet fan under a downpipe shoe and a wet ring
// round the gully grate. All canvas-drawn decals: no lights, one draw call each, nothing animated.
import * as THREE from 'three'

// Private PRNG so the shared texture seed (and every texture after it) stays as it was.
let s = 911
const rnd = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646
const rr = (a: number, b: number) => a + rnd() * (b - a)

function canvas(w: number, h: number) {
  const c = document.createElement('canvas'); c.width = w; c.height = h
  return { c, g: c.getContext('2d')! }
}

function decalMat(c: HTMLCanvasElement, roughness: number) {
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4
  return new THREE.MeshStandardMaterial({
    map: t, transparent: true, depthWrite: false, roughness, metalness: 0, envMapIntensity: .9,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  })
}

/**
 * A wall-sized wet overlay in metres: `w` wide, `h` tall, bottom edge on the ground.
 * `sources` are x positions (m, from the left edge) and heights where runoff starts (sills, brackets).
 * Dark, glossy where wet; transparent where dry, so the concrete underneath stays matte.
 */
export function wetWall(w: number, h: number, sources: [number, number][], ledge: boolean, small: boolean) {
  const ppm = small ? 60 : 100, W = Math.round(w * ppm), H = Math.round(h * ppm)
  const { c, g } = canvas(W, H)
  const Y = (m: number) => H - m * ppm
  const streak = (x: number, y0: number, len: number, wide: number, a: number) => {
    const grd = g.createLinearGradient(0, Y(y0), 0, Y(y0 - len))
    grd.addColorStop(0, `rgba(14,13,11,${a})`); grd.addColorStop(.7, `rgba(14,13,11,${a * .55})`); grd.addColorStop(1, 'rgba(14,13,11,0)')
    g.fillStyle = grd
    // a slightly wandering run: a few stacked rectangles shifted sideways
    let px = x * ppm
    for (let y = Y(y0); y < Y(y0 - len); y += 6) { px += rr(-.6, .6); g.fillRect(px - wide * ppm / 2, y, wide * ppm, 7) }
  }
  // runoff from the roof ledge along its whole length
  if (ledge) for (let x = .05; x < w; x += rr(.05, .32)) streak(x, h, rr(.4, h * .8), rr(.015, .06), rr(.18, .46))
  // under every sill, bolt and bracket
  for (const [x, y] of sources) for (let i = 0; i < 4; i++) streak(x + rr(-.08, .08), y, rr(.5, y), rr(.012, .04), rr(.3, .55))
  // the damp band: ~30 cm, ragged on top, darkest at the ground
  for (let x = 0; x < W; x += 3) {
    const top = rr(.22, .36) + .05 * Math.sin(x * .013) + (rnd() < .04 ? rr(.05, .2) : 0)
    const grd = g.createLinearGradient(0, Y(top), 0, H)
    grd.addColorStop(0, 'rgba(12,11,9,0)'); grd.addColorStop(.35, 'rgba(12,11,9,.42)'); grd.addColorStop(1, 'rgba(10,9,8,.68)')
    g.fillStyle = grd; g.fillRect(x, Y(top), 3, top * ppm)
  }
  // efflorescence: a faint salt bloom just above the splash line
  for (let i = 0; i < w * 70; i++) {
    g.fillStyle = `rgba(206,204,192,${rr(.03, .12)})`
    g.beginPath(); g.arc(rnd() * W, Y(rr(.3, .55)), rr(1, 5), 0, 6.283); g.fill()
  }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), decalMat(c, .28))
  m.receiveShadow = true
  return m
}

/** Dark, glossy splash fan on the ground at a downpipe shoe, lying flat, spreading along -z→+z. */
export function wetFan(len: number, wide: number) {
  const { c, g } = canvas(128, 256)
  const grd = g.createRadialGradient(64, 8, 4, 64, 60, 250)
  grd.addColorStop(0, 'rgba(6,6,5,.85)'); grd.addColorStop(.45, 'rgba(8,8,7,.5)'); grd.addColorStop(1, 'rgba(8,8,7,0)')
  g.fillStyle = grd; g.beginPath(); g.moveTo(52, 0); g.lineTo(76, 0); g.lineTo(128, 256); g.lineTo(0, 256); g.closePath(); g.fill()
  const m = new THREE.Mesh(new THREE.PlaneGeometry(wide, len), decalMat(c, .08))
  m.rotation.x = -Math.PI / 2; m.receiveShadow = true
  return m
}

/** Dark wet ring round the existing gully grate, lying flat (the grate itself is geometry). */
export function drainRing() {
  const { c, g } = canvas(256, 128)
  const ring = g.createRadialGradient(128, 64, 20, 128, 64, 128)
  ring.addColorStop(0, 'rgba(6,6,5,.85)'); ring.addColorStop(.5, 'rgba(6,6,5,.5)'); ring.addColorStop(1, 'rgba(6,6,5,0)')
  g.fillStyle = ring; g.fillRect(0, 0, 256, 128)
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1.5, .75), decalMat(c, .06))
  m.rotation.x = -Math.PI / 2; m.receiveShadow = true
  return m
}
