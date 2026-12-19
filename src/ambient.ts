// Original procedural code by Claude for AFTER HOURS
// Moths worrying the wall lamp, and drips sliding off the club canopy into rings.
import * as THREE from 'three'

export function ambient(left: THREE.Object3D, right: THREE.Object3D, calm: boolean) {
  // moths: one instanced draw, orbiting the bulb housing in left-local space
  const N = 8, bulb = new THREE.Vector3(.18, 4.73, .86)
  const wing = new THREE.PlaneGeometry(.05, .032)
  const moths = new THREE.InstancedMesh(wing, new THREE.MeshBasicMaterial({ color: 0xffd9a0, side: THREE.DoubleSide, transparent: true, depthWrite: false }), N)
  moths.castShadow = moths.receiveShadow = false; moths.frustumCulled = false
  moths.renderOrder = 3 // drawn after the additive lamp halo so it doesn't wash them out
  left.add(moths)
  const ph = Array.from({ length: N }, (_, i) => ({ a: i * 2.39, f: .7 + (i * .37) % .6, r: .22 + (i * .13) % .28, s: .8 + (i % 3) * .25, dart: 0 }))
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), sc = new THREE.Vector3()

  // drips: a pool of 4 streaks (one instanced draw) and 4 rings (one instanced draw) in right-local space
  const D = 4, edgeY = 3.5, edgeZ = 1.13
  // the stoop steps sit under the canopy edge: centre steps top out at .45 there, beyond them the pavement
  const landY = (x: number) => Math.abs(x) < 1.45 ? .455 : .02
  const streaks = new THREE.InstancedMesh(new THREE.BoxGeometry(.014, .11, .014),
    new THREE.MeshBasicMaterial({ color: 0xdfe6ee, transparent: true, opacity: .45, depthWrite: false }), D)
  const rings = new THREE.InstancedMesh(new THREE.RingGeometry(.86, 1, 24).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0xc8d4e0, transparent: true, opacity: .25, depthWrite: false, blending: THREE.AdditiveBlending }), D)
  rings.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(D * 3), 3)
  for (const o of [streaks, rings]) { o.castShadow = o.receiveShadow = false; o.frustumCulled = false; right.add(o) }
  const drops = Array.from({ length: D }, (_, i) => ({ x: 0, y: 0, v: 0, ring: -1, wait: .4 + i * .9 }))
  const zero = new THREE.Matrix4().makeScale(0, 0, 0)
  for (let i = 0; i < D; i++) { streaks.setMatrixAt(i, zero); rings.setMatrixAt(i, zero) }
  if (calm) { streaks.visible = rings.visible = false }

  return {
    update(t: number, dt: number) {
      const k = calm ? .06 : 1, tt = t * k
      for (let i = 0; i < N; i++) {
        const o = ph[i]
        // occasional dart: a brief pull straight into the bulb, then back out
        if (!calm && o.dart <= 0 && Math.random() < dt * .25) o.dart = 1
        if (o.dart > 0) o.dart = Math.max(0, o.dart - dt * 2.2)
        const pull = 1 - Math.sin(o.dart * Math.PI) * .85, w = tt * o.s
        p.set(
          Math.sin(w * 1.7 + o.a) * o.r + Math.sin(w * 4.3 + o.a * 2) * .05,
          Math.sin(w * 1.1 + o.a * 1.3) * o.r * .6 + Math.sin(w * 5.1 + o.a) * .04 - .04,
          Math.cos(w * 1.5 + o.a) * o.r * .8 + Math.sin(w * 3.7 + o.a * .7) * .05 + .12
        ).multiplyScalar(pull).add(bulb)
        const flap = calm ? 1 : .35 + .65 * Math.abs(Math.sin(t * 38 * o.f + o.a))
        e.set(Math.sin(w * 3 + o.a), w * 2 + o.a, Math.cos(w * 2.3 + o.a)); q.setFromEuler(e)
        m.compose(p, q, sc.set(1, flap, 1)); moths.setMatrixAt(i, m)
      }
      moths.instanceMatrix.needsUpdate = true
      if (calm) return
      for (let i = 0; i < D; i++) {
        const d = drops[i]
        if (d.wait > 0) {
          d.wait -= dt
          if (d.wait <= 0) { d.x = (Math.random() - .5) * 3.3; d.y = edgeY; d.v = 0 }
          streaks.setMatrixAt(i, zero)
        } else if (d.ring < 0) {
          d.v += 9.8 * dt; d.y -= d.v * dt
          const g = landY(d.x)
          if (d.y <= g) { d.ring = 0; d.y = g; streaks.setMatrixAt(i, zero) }
          else { m.makeScale(1, 1 + d.v * .35, 1).setPosition(d.x, d.y, edgeZ); streaks.setMatrixAt(i, m) }
        }
        if (d.ring >= 0) {
          d.ring += dt / .6
          if (d.ring >= 1) { d.ring = -1; d.wait = .3 + Math.random() * 1.8; rings.setMatrixAt(i, zero) }
          else {
            const s = .01 + d.ring * .25, f = 1 - d.ring
            m.makeScale(s, 1, s).setPosition(d.x, d.y + .005, edgeZ); rings.setMatrixAt(i, m)
            rings.instanceColor!.setXYZ(i, f, f, f)
          }
        } else if (d.wait > 0) rings.setMatrixAt(i, zero)
      }
      streaks.instanceMatrix.needsUpdate = rings.instanceMatrix.needsUpdate = true
      rings.instanceColor!.needsUpdate = true
    }
  }
}
