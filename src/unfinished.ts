// Original procedural code by Claude for AFTER HOURS.
// "An unfinished world by an unfinished person": past the bridge the city stops being built.
// Beyond the fog the blocks are only construction lines, a tower crane stands over them, and
// the lines are still being drawn in, a slow scan passing up through them like a plotter.
import * as THREE from 'three'

export function unfinished(scene: THREE.Scene, calm: boolean) {
  const pts: number[] = [], seed: number[] = []
  let s = 7
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647)
  const seg = (a: number[], b: number[]) => { const k = rnd(); pts.push(...a, ...b); seed.push(k, k) }
  const block = (x: number, z: number, w: number, d: number, h: number) => {
    const X = [x - w / 2, x + w / 2], Z = [z - d / 2, z + d / 2]
    for (const y of [0, h]) for (const zz of Z) seg([X[0], y, zz], [X[1], y, zz])
    for (const y of [0, h]) for (const xx of X) seg([xx, y, Z[0]], [xx, y, Z[1]])
    for (const xx of X) for (const zz of Z) seg([xx, 0, zz], [xx, h, zz])
    // floor slabs drawn on the street-facing side only, like a section still being decided
    for (let y = 3.2; y < h; y += 3.2) seg([X[0], y, Z[1]], [X[1], y, Z[1]])
    if (rnd() > .5) seg([X[0], 0, Z[1]], [X[1], h, Z[1]])
  }
  const blocks: [number, number, number, number, number][] = [
    [-9, -52, 8, 7, 26], [1.5, -58, 9, 8, 34], [12, -55, 8, 9, 21], [-17, -64, 9, 8, 38],
    [8, -70, 10, 8, 44], [-4, -76, 8, 10, 29], [19, -78, 9, 9, 33],
  ]
  for (const b of blocks) block(...b)
  // tower crane: lattice mast, jib, counter-jib, hook line
  const cx = -3, cz = -63, H = 48
  for (let y = 0; y < H; y += 2) {
    for (const [a, b] of [[[-1, -1], [1, -1]], [[1, -1], [1, 1]], [[1, 1], [-1, 1]], [[-1, 1], [-1, -1]]] as number[][][])
      seg([cx + a[0] * .8, y, cz + a[1] * .8], [cx + b[0] * .8, y, cz + b[1] * .8])
    seg([cx - .8, y, cz + .8], [cx + .8, y + 2, cz + .8])
  }
  for (const zz of [-.8, .8]) for (const xx of [-.8, .8]) seg([cx + xx, 0, cz + zz], [cx + xx, H, cz + zz])
  seg([cx - 9, H, cz], [cx + 26, H, cz]); seg([cx - 9, H + 1.4, cz], [cx + 26, H, cz])
  for (let x = -8; x < 26; x += 2) seg([cx + x, H, cz], [cx + x + 1, H + 1.4 - (x + 9) * .04, cz])
  seg([cx, H, cz], [cx, H + 5, cz]); seg([cx, H + 5, cz], [cx + 26, H, cz]); seg([cx, H + 5, cz], [cx - 9, H + 1.4, cz])
  seg([cx + 17, H, cz], [cx + 17, 24, cz])
  // ground grid that runs out into nothing
  for (let x = -30; x <= 30; x += 4) seg([x, .02, -44], [x, .02, -96])
  for (let z = -44; z >= -96; z -= 4) seg([-30, .02, z], [30, .02, z])

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3))
  geo.setAttribute('seed', new THREE.Float32BufferAttribute(seed, 1))
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uBuilt: { value: calm ? 1 : 0 } },
    vertexShader: /* glsl */`
      attribute float seed; varying float vSeed; varying vec3 vW;
      void main(){ vSeed=seed; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: /* glsl */`
      uniform float uTime, uBuilt; varying float vSeed; varying vec3 vW;
      void main(){
        if(vSeed>uBuilt) discard;                                // not drawn yet
        float scan=exp(-pow((vW.y-mod(uTime*3.,70.)+8.)/2.2,2.)); // plotter pass moving upward
        float flick=step(.985,fract(sin(floor(uTime*8.)+vSeed*91.)*43758.5));
        float fade=smoothstep(110.,50.,-vW.z)*smoothstep(-.2,.05,vW.y+.2);
        float a=(.05+.16*scan+.12*flick)*fade; // ghost lines: noticed only when you look for them
        gl_FragColor=vec4(vec3(.62,.78,1.)*a,1.);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
  })
  const lines = new THREE.LineSegments(geo, mat)
  lines.frustumCulled = false
  scene.add(lines)

  return {
    update(t: number) {
      mat.uniforms.uTime.value = calm ? 0 : t
      // drawn in over the first ~25 s after arrival; afterwards a few lines un-draw and re-draw
      if (!calm) mat.uniforms.uBuilt.value = Math.min(1, t / 25) * (.97 + .03 * Math.sin(t * .13))
    },
  }
}
