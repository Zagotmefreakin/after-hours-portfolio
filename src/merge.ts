// Original code by Claude for AFTER HOURS.
// One pass after the street is built: every plain, opaque mesh that sits directly in a static group
// is baked into one mesh per look (material, shadow flags, layers). Animated parts live in their own
// sub-groups (door leaf, dancer, cat, train) and are left alone, as are transparent decals, whose
// draw order matters, and instanced meshes.
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// Flat colour materials are created per pane; fold identical ones into one so they can merge.
function look(m: THREE.Material, shared: Map<string, THREE.Material>) {
  if (!(m instanceof THREE.MeshBasicMaterial) || m.map || m.transparent || m.vertexColors) return m
  const c = m.color, k = `b:${c.r.toFixed(5)},${c.g.toFixed(5)},${c.b.toFixed(5)}:${m.side}:${m.fog}:${m.toneMapped}`
  if (!shared.has(k)) shared.set(k, m)
  return shared.get(k)!
}

export function mergeStatic(...parents: THREE.Object3D[]) {
  const shared = new Map<string, THREE.Material>()
  let before = 0, after = 0
  for (const parent of parents) {
    const buckets = new Map<string, { mat: THREE.Material; mesh: THREE.Mesh; geos: THREE.BufferGeometry[]; from: THREE.Mesh[] }>()
    for (const o of [...parent.children]) {
      const m = o as THREE.Mesh
      if (!m.isMesh || (m as unknown as THREE.InstancedMesh).isInstancedMesh || o.type !== 'Mesh' || o.children.length || o.name) continue
      if (Array.isArray(m.material) || m.material.transparent || !m.visible || m.renderOrder) continue
      const g = m.geometry, mat = look(m.material, shared)
      const attrs = Object.keys(g.attributes).sort().join(',')
      const key = `${mat.uuid}|${attrs}|${!!g.index}|${m.castShadow}|${m.receiveShadow}|${m.layers.mask}`
      let b = buckets.get(key)
      if (!b) buckets.set(key, (b = { mat, mesh: m, geos: [], from: [] }))
      m.updateMatrix()
      b.geos.push(g.clone().applyMatrix4(m.matrix)); b.from.push(m)
    }
    for (const b of buckets.values()) {
      if (b.from.length < 2) continue
      const geo = mergeGeometries(b.geos)
      if (!geo) continue
      const merged = new THREE.Mesh(geo, b.mat)
      merged.castShadow = b.mesh.castShadow; merged.receiveShadow = b.mesh.receiveShadow
      merged.layers.mask = b.mesh.layers.mask
      for (const m of b.from) parent.remove(m) // geometries may be shared with meshes we keep
      for (const g of b.geos) g.dispose()
      parent.add(merged)
      before += b.from.length; after++
    }
  }
  return { before, after }
}
