// Original code by Claude for AFTER HOURS.
// Warehouse window variants for the right façade's upper bays (art direction 1A.2, section 2.4):
// intact wired glass, painted-over with warm scratches, broken (dark voids, a stapled sheet),
// boarded. Every pane, board, rust streak and crack shares one unlit material with a small canvas
// atlas and vertex colours, so the merge pass folds the whole set into a single draw call.
// Nothing here animates; the lit dancer bay keeps its own warm box, figure and mullions.
import * as THREE from 'three'

// Private PRNG so the shared texture seed (and every texture after it) stays as it was.
let s = 4271
const rnd = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646
const rr = (a: number, b: number) => a + rnd() * (b - a)

type Tile = [number, number, number, number] // canvas px: x, y, w, h on a 512 x 256 atlas
const GLASS: Tile = [0, 0, 128, 128], PAINT: Tile = [128, 0, 128, 128], STAR: Tile = [256, 0, 128, 128]
const FLAT: Tile = [400, 16, 96, 96], PLY: Tile = [0, 128, 256, 128]

function glassTile(g: CanvasRenderingContext2D, x: number) {
  g.fillStyle = '#c4cacd'; g.fillRect(x, 0, 128, 128)
  // faint interior shapes: racking, a column, boxes
  g.filter = 'blur(5px)'
  for (let i = 0; i < 4; i++) { g.fillStyle = `rgba(0,0,0,${rr(.12, .28)})`; g.fillRect(x + rr(0, 100), rr(20, 90), rr(14, 40), rr(20, 60)) }
  g.filter = 'none'
  // grime heavier toward the bottom rail
  const grd = g.createLinearGradient(0, 40, 0, 128); grd.addColorStop(0, 'rgba(40,32,24,0)'); grd.addColorStop(1, 'rgba(40,32,24,.6)')
  g.fillStyle = grd; g.fillRect(x, 0, 128, 128)
  // the wire mesh in the glass
  g.save(); g.beginPath(); g.rect(x, 0, 128, 128); g.clip()
  g.strokeStyle = 'rgba(25,25,25,.4)'; g.lineWidth = 1
  for (let d = -128; d < 256; d += 14) {
    g.beginPath(); g.moveTo(x + d, 0); g.lineTo(x + d + 128, 128); g.stroke()
    g.beginPath(); g.moveTo(x + d + 128, 0); g.lineTo(x + d, 128); g.stroke()
  }
  g.restore()
}

function atlas() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256
  const g = c.getContext('2d')!
  glassTile(g, GLASS[0])
  // painted over from inside: uneven whitewash, scratched through where warm light leaks
  g.fillStyle = '#cfcbc1'; g.fillRect(PAINT[0], 0, 128, 128)
  for (let i = 0; i < 40; i++) { g.fillStyle = rnd() < .5 ? 'rgba(170,165,152,.35)' : 'rgba(235,231,222,.35)'; g.fillRect(PAINT[0] + rr(-20, 110), rr(0, 124), rr(30, 80), rr(3, 9)) }
  g.strokeStyle = '#ffb060'; g.lineCap = 'round'
  for (let i = 0; i < 9; i++) {
    const x0 = PAINT[0] + rr(10, 118), y0 = rr(10, 118), a = rr(0, Math.PI)
    g.lineWidth = rr(.8, 1.8); g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0 + Math.cos(a) * rr(8, 26), y0 + Math.sin(a) * rr(8, 26)); g.stroke()
  }
  // starred pane: a punched hole with radiating cracks
  glassTile(g, STAR[0])
  const cx = STAR[0] + 58, cy = 62
  g.strokeStyle = 'rgba(235,235,235,.75)'; g.lineWidth = 1
  for (let i = 0; i < 11; i++) { const a = i / 11 * Math.PI * 2 + rr(-.2, .2), l = rr(30, 80); g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * l * .5 + rr(-4, 4), cy + Math.sin(a) * l * .5 + rr(-4, 4)); g.lineTo(cx + Math.cos(a) * l, cy + Math.sin(a) * l); g.stroke() }
  g.fillStyle = '#050505'; g.beginPath()
  for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2, r = rr(9, 20); g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r) }
  g.fill()
  g.fillStyle = '#fff'; g.fillRect(FLAT[0], FLAT[1], FLAT[2], FLAT[3])
  // plywood: grain, a sheet seam, nails and a faded stencilled bay number
  const py = PLY[1]
  g.fillStyle = '#ad895d'; g.fillRect(0, py, 256, 128)
  g.strokeStyle = 'rgba(80,50,25,.22)'; g.lineWidth = 1
  for (let y = py + 2; y < py + 128; y += rr(2, 5)) { g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= 256; x += 32) g.lineTo(x, y + rr(-1.5, 1.5)); g.stroke() }
  const grime = g.createLinearGradient(0, py, 0, py + 128); grime.addColorStop(0, 'rgba(30,22,15,.1)'); grime.addColorStop(1, 'rgba(30,22,15,.55)')
  g.fillStyle = grime; g.fillRect(0, py, 256, 128)
  g.fillStyle = 'rgba(20,14,9,.8)'; g.fillRect(127, py, 2, 128)
  for (const x of [6, 121, 135, 250]) for (let y = py + 8; y < py + 128; y += 28) g.fillRect(x, y, 2, 2)
  g.font = 'bold 64px "Arial Narrow", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'
  g.fillStyle = 'rgba(222,216,200,.55)'; g.fillText('B4', 190, py + 66)
  g.fillStyle = '#8a6c48'; g.fillRect(160, py + 64, 60, 3) // stencil bridges
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4
  return t
}

export function windowBays(parent: THREE.Object3D, skip: (i: number, k: number, j: number) => boolean) {
  const mat = new THREE.MeshBasicMaterial({ map: atlas(), vertexColors: true })
  const col = new THREE.Color()
  const piece = (w: number, h: number, d: number, tile: Tile, color: number, scale: number, x: number, y: number, z: number, rotZ = 0) => {
    const geo = new THREE.BoxGeometry(w, h, d), uv = geo.attributes.uv
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (tile[0] + uv.getX(i) * tile[2]) / 512, 1 - (tile[1] + (1 - uv.getY(i)) * tile[3]) / 256)
    col.set(color).multiplyScalar(scale)
    const c = new Float32Array(uv.count * 3)
    for (let i = 0; i < uv.count; i++) col.toArray(c, i * 3)
    geo.setAttribute('color', new THREE.BufferAttribute(c, 3))
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.z = rotZ
    m.castShadow = m.receiveShadow = false; parent.add(m)
  }
  const tones = [0x222c33, 0x313c46, 0x181c20]
  // one variant per bay, no two neighbours alike: dancer (lit, intact wired) · painted · broken · boarded
  const variant = ['intact', 'painted', 'broken', 'boarded']
  const voids = new Set(['1,1', '2,1', '3,2']), starred = new Set(['0,2', '4,0'])
  for (let i = -1; i <= 2; i++) {
    const x = i * 2.47, v = variant[i + 1]
    for (let k = 0; k < 5; k++) for (let j = 0; j < 4; j++) {
      if (skip(i, k, j) || (v === 'boarded' && j < 2)) continue
      const px = x - .88 + .44 * k, py = 4.52 + j * .56, grime = j === 0 ? .82 : 1
      const tone = tones[(i + 9 + j * k) % 3]
      if (v === 'painted') piece(.413, .54, .035, PAINT, 0x272420, rr(.9, 1.08), px, py, .118)
      else if (v === 'broken' && voids.has(`${k},${j}`)) piece(.413, .54, .01, FLAT, 0x030304, 1, px, py, .108)
      else if (v === 'broken' && starred.has(`${k},${j}`)) piece(.413, .54, .035, STAR, tone, grime, px, py, .118)
      else piece(.413, .54, .035, GLASS, tone, grime * (v === 'broken' ? .8 : 1), px, py, .118)
    }
    if (v === 'broken') piece(.36, .44, .006, FLAT, 0x1b1e20, 1, x - .88 + .44 * 2 + .03, 4.52 + .56 - .03, .14, .05) // the stapled sheet
    if (v === 'boarded') piece(2.2, 1.12, .03, PLY, 0x4a4540, 1, x, 4.8, .15)
    // rust bleeding from each sill down the brick
    for (let r = 0; r < 2; r++) {
      const sx = x + rr(-.9, .9)
      piece(.07, .32, .004, FLAT, 0x2a160b, 1, sx, 3.86, .003)
      piece(.025, rr(.6, 1.1), .004, FLAT, 0x1e1109, 1, sx + rr(-.015, .015), 3.5, .003)
    }
  }
  // lintel crack over one bay in three
  for (let n = 0; n < 4; n++) piece(.012, .1, .004, FLAT, 0x0a0908, 1, 2.47 - .2 + n * .045, 6.72 + n * .07, .003, n % 2 ? .5 : -.4)
}
