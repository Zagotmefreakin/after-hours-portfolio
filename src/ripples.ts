// Original procedural code by Claude for AFTER HOURS.
// Rain landing in the puddle: small rings that open and fade where drops hit, so the water reads
// as water. One instanced draw, a fixed pool, nothing allocated per frame.
import * as THREE from 'three'

export function ripples(scene: THREE.Scene, calm: boolean) {
  const N = 22
  const mat = new THREE.MeshBasicMaterial({ color: 0xb9c6d4, transparent: true, opacity: .45, depthWrite: false, blending: THREE.AdditiveBlending })
  const rings = new THREE.InstancedMesh(new THREE.RingGeometry(.82, 1, 20).rotateX(-Math.PI / 2), mat, N)
  rings.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3)
  rings.frustumCulled = false; rings.castShadow = rings.receiveShadow = false
  scene.add(rings)
  const drops = Array.from({ length: N }, (_, i) => ({ x: 0, z: 0, age: -i * .09, size: .1 }))
  const m = new THREE.Matrix4(), c = new THREE.Color()
  const place = (d: typeof drops[number]) => {
    // the pool around the stair's reflection, a loose ellipse
    const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random())
    d.x = .9 + Math.cos(a) * r * 1.4; d.z = 2.6 + Math.sin(a) * r * 1.1 // where the puddle sits in view
    d.size = .1 + Math.random() * .1; d.age = 0
  }
  if (calm) { rings.visible = false; return { update() {}, splash() {} } }
  return {
    // a touch on the water: a few wider rings, staggered, from one point
    splash(x: number, z: number) {
      for (let i = 0; i < 4; i++) { const d = drops[i]; d.x = x; d.z = z; d.size = .28 + i * .08; d.age = -i * .14 }
    },
    update(dt: number) {
      for (let i = 0; i < N; i++) {
        const d = drops[i]
        d.age += dt
        if (d.age > .75) place(d)
        const k = Math.max(0, d.age) / .75, s = d.size * (.15 + k)
        m.makeScale(s, 1, s).setPosition(d.x, .006, d.z)
        rings.setMatrixAt(i, m)
        rings.setColorAt(i, c.setScalar(d.age < 0 ? 0 : (1 - k) * (1 - k)))
      }
      rings.instanceMatrix.needsUpdate = true
      rings.instanceColor!.needsUpdate = true
    },
  }
}
