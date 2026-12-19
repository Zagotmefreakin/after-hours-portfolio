// Original code by Claude for AFTER HOURS.
// §2.7 ground debris: a few wet leaves, one bottle cap, the smoker's cigarette ends by door 03 and
// broken grit lines along the kerb. Sparse on purpose (the ground reads used, not littered), kept off
// the puddle that holds the staircase, static, and baked into one vertex-coloured mesh: one draw.
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const V = THREE.Vector3

export function streetDebris(scene: THREE.Scene, left: THREE.Object3D, right: THREE.Object3D) {
  left.updateMatrixWorld(true); right.updateMatrixWorld(true)
  const parts: THREE.BufferGeometry[] = []
  const c = new THREE.Color()
  const add = (g: THREE.BufferGeometry, hex: number, at: THREE.Vector3, yaw: number, lie = false, roll = 0) => {
    if (lie) g.rotateZ(Math.PI / 2) // cylinders lie on their side
    if (roll) g.rotateX(roll)
    g.rotateY(yaw).translate(at.x, at.y, at.z)
    c.set(hex)
    const n = g.attributes.position.count, col = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3)
    g.setAttribute('color', new THREE.BufferAttribute(col, 3))
    parts.push(g)
  }
  const L = (x: number, y: number, z: number) => left.localToWorld(new V(x, y, z))
  const R = (x: number, y: number, z: number) => right.localToWorld(new V(x, y, z))
  const yawL = (left as THREE.Object3D).rotation.y, yawR = right.rotation.y

  // wet leaves: flat, dark, a slight cup; one caught on the gully grate, the rest along the wall side
  const leaf = (at: THREE.Vector3, yaw: number, s: number, hex: number) => {
    const g = new THREE.CircleGeometry(1, 7).rotateX(-Math.PI / 2)
    const p = g.attributes.position
    for (let i = 0; i < p.count; i++) p.setY(i, .12 * (p.getX(i) ** 2)) // cupped along the midrib
    g.scale(.04 * s, .04 * s, .022 * s); g.computeVertexNormals()
    add(g, hex, at, yaw)
  }
  leaf(new V(-1.32, .026, 1.93), .7, 1, 0x3a2914)
  leaf(L(-.9, .183, .38), 2.1, .9, 0x2f2813)
  leaf(L(1.7, .183, .52), -.4, 1.1, 0x45311a)
  leaf(L(-4.4, .004, .82), 1.3, .85, 0x33261a)
  leaf(R(-1.7, .004, 1.05), .3, 1, 0x3b2c16)

  // one bottle cap in the gutter, lying flat
  add(new THREE.CylinderGeometry(.0145, .0145, .006, 10), 0x4a2c22, L(-1.5, .004, .86), 0)

  // cigarette ends where the smoker leans by door 03: filter half and burnt tip
  const butts: [number, number, number][] = [[-2.02, .62, .4], [-2.36, .78, 1.9], [-1.88, .9, -.7], [-2.5, .58, 2.6]]
  for (const [x, z, yaw] of butts) {
    const at = R(x, .0045, z), dir = new V(Math.cos(yaw + yawR), 0, -Math.sin(yaw + yawR))
    add(new THREE.CylinderGeometry(.0045, .0045, .018, 6), 0x6b5a44, at.clone().addScaledVector(dir, -.007), yaw + yawR, true)
    add(new THREE.CylinderGeometry(.0045, .0045, .012, 6), 0x5e5a52, at.clone().addScaledVector(dir, .008), yaw + yawR, true)
    add(new THREE.CylinderGeometry(.0047, .0047, .002, 6), 0x1c1a18, at.clone().addScaledVector(dir, .015), yaw + yawR, true)
  }

  // grit lines: broken dark strips where water leaves silt at the kerb foot and the pavement lip
  for (const [x0, x1, z, y] of [[-6.6, -4.7, .705, .002], [-4.2, -1.9, .71, .002], [-1.3, 1.6, .705, .002], [2.0, 2.9, .71, .002], [-5.8, -3.6, .655, .181], [-.6, 1.1, .655, .181]]) {
    const len = x1 - x0, g = new THREE.BoxGeometry(len, .002, .024)
    add(g, 0x15130f, L((x0 + x1) / 2, y, z), yawL)
  }

  const geo = mergeGeometries(parts)!
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .38, metalness: 0 }))
  mesh.receiveShadow = true; mesh.name = 'debris'
  scene.add(mesh)
  return mesh
}
