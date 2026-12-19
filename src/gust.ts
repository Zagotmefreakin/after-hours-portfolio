// Original procedural code by Claude for AFTER HOURS.
// A sheet of newspaper on the wet road. Each passing car's draught lifts it and tumbles it a few
// metres along the street before it slaps back down; once it has gone past the corner, a new one
// is already lying at the other end. Cheap: one bent plane, one canvas texture.
import * as THREE from 'three'

function newsprint() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 192
  const g = c.getContext('2d')!
  g.fillStyle = '#b9b3a4'; g.fillRect(0, 0, 256, 192)
  g.fillStyle = '#1d1c1a'; g.font = '900 34px Arial, sans-serif'; g.fillText('NACHTS', 14, 40)
  g.fillRect(14, 50, 228, 3)
  g.fillStyle = '#55524b'
  for (let col = 0; col < 3; col++) for (let r = 0; r < 15; r++) {
    const w = 64 - (r % 5 === 4 ? 26 : 0) - ((r * 7 + col * 3) % 9)
    g.fillRect(14 + col * 78, 64 + r * 8, w, 3)
  }
  g.fillStyle = '#6d695f'; g.fillRect(170, 64, 72, 50) // a photo block
  // wet: darker blotches soaking in from the road
  for (let i = 0; i < 14; i++) {
    const x = (i * 97) % 256, y = (i * 61) % 192, r = 18 + (i * 13) % 30
    const gr = g.createRadialGradient(x, y, 0, x, y, r)
    gr.addColorStop(0, 'rgba(60,55,45,.45)'); gr.addColorStop(1, 'rgba(60,55,45,0)')
    g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2)
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t
}

export function gust(scene: THREE.Scene, calm: boolean) {
  const geo = new THREE.PlaneGeometry(.56, .4, 6, 4).rotateX(-Math.PI / 2)
  const pos = geo.attributes.position
  const flat = Float32Array.from(pos.array as Float32Array)
  const sheet = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: newsprint(), roughness: .85, side: THREE.DoubleSide }))
  sheet.receiveShadow = true
  scene.add(sheet)
  const X0 = -1.6, X1 = 4.6, Z = 3.1 // in front of the puddle, clear of the TV stand
  let x = -.9, z = Z, y = .012, vx = 0, vy = 0, spin = 0, air = 0, lastCar = -1
  sheet.rotation.y = .4
  const bend = (k: number) => { // curl the sheet: more while airborne
    for (let i = 0; i < pos.count; i++) {
      const px = flat[i * 3], pz = flat[i * 3 + 2]
      pos.setY(i, Math.sin(px * 4.6) * .03 * k + pz * pz * .5 * k + .004 * Math.sin(px * 31 + pz * 17))
    }
    pos.needsUpdate = true
  }
  bend(.35)
  sheet.position.set(x, y, z)
  return {
    update(dt: number, car: number) {
      if (calm) return
      // the draught arrives just after the car is level with the street
      if (lastCar < .52 && car >= .52) { vx = 2.6 + Math.random() * 1.4; vy = 1.1 + Math.random() * .6; spin = (Math.random() - .5) * 9; air = 1 }
      lastCar = car
      if (vx === 0 && air === 0) return
      x += vx * dt; z += Math.sin(x * 1.7) * dt * .4; y += vy * dt
      vy -= 4.2 * dt                       // light paper falls slowly
      vx *= Math.exp(-dt * .9)
      if (y <= .012) {                     // slap down, skid, settle
        y = .012; vy = Math.abs(vy) > .5 ? Math.abs(vy) * .32 : 0; vx *= .55; spin *= .4
        if (vy === 0 && Math.abs(vx) < .08) { vx = 0; air = 0 }
      }
      air = THREE.MathUtils.damp(air, y > .05 ? 1 : 0, 6, dt)
      sheet.rotation.y += spin * dt
      sheet.rotation.x = Math.sin(x * 3.1) * .9 * air
      sheet.rotation.z = Math.cos(x * 2.3) * .7 * air
      if (x > X1) { x = X0; z = Z + (Math.random() - .5) * .8; vx = 0; air = 0; y = .012; sheet.rotation.set(0, Math.random() * 3, 0) }
      bend(.35 + .65 * air)
      sheet.position.set(x, y, z)
    },
  }
}
