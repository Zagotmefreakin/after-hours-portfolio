import * as THREE from 'three';

// Pigeons perched on the overhead cables over the alley mouth.
// One InstancedMesh (one draw call). Head turn, wing flap/spread and folded
// wings are posed in the vertex shader from a per-instance `aPose` attribute,
// so every part of every bird shares a single merged geometry.

// --- Cables: copied from world.ts -------------------------------------------
// world.ts: for(i<5) cable(new V(-3,6+i*.65,-2.7), new V(6,7+i*.37,1-i*4), 1.6+(i%3)*.85)
// cable(a,b,sag) = QuadraticBezier(a, mid(a,b) - sag*Y, b), which reduces to
// B(u) = lerp(a,b,u) - 2u(1-u)*sag*Y.
function cableA(i: number, out: THREE.Vector3) { return out.set(-3, 6 + i * 0.65, -2.7); }
function cableB(i: number, out: THREE.Vector3) { return out.set(6, 7 + i * 0.37, 1 - i * 4); }
function cableSag(i: number) { return 1.6 + (i % 3) * 0.85; }
const _ca = new THREE.Vector3(), _cb = new THREE.Vector3();
function cablePoint(i: number, u: number, out: THREE.Vector3) {
  cableA(i, _ca); cableB(i, _cb);
  out.copy(_ca).lerp(_cb, u);
  out.y -= 2 * u * (1 - u) * cableSag(i);
  return out;
}

// Perches: [cable index, u along cable]
const PERCHES: [number, number][] = [
  [0, 0.22], [0, 0.29], [0, 0.62],
  [1, 0.12], [1, 0.45],
  [3, 0.12],
];

// --- Geometry (bird-local: +z forward, +y up, feet at origin) ---------------
// Parts: 0 body/legs/tail, 1 head+beak, 2 left wing (open), 3 right wing (open), 4 folded wings
const HEAD_PIVOT = '0.0, 0.155, 0.085';
function buildGeometry() {
  const pos: number[] = [], part: number[] = [];
  const add = (g: THREE.BufferGeometry, p: number) => {
    const ng = g.index ? g.toNonIndexed() : g;
    const a = ng.getAttribute('position');
    for (let k = 0; k < a.count; k++) { pos.push(a.getX(k), a.getY(k), a.getZ(k)); part.push(p); }
    if (ng !== g) ng.dispose();
    g.dispose();
  };
  const sphere = () => new THREE.SphereGeometry(1, 8, 6);
  // body
  add(sphere().scale(0.068, 0.07, 0.125).rotateX(-0.25).translate(0, 0.1, 0), 0);
  // tail wedge (apex toward body, widening backward)
  add(new THREE.ConeGeometry(0.042, 0.1, 4).rotateX(Math.PI / 2).scale(1, 0.3, 1).rotateX(-0.3).translate(0, 0.078, -0.15), 0);
  // legs
  add(new THREE.BoxGeometry(0.008, 0.04, 0.008).translate(0.02, 0.02, 0.01), 0);
  add(new THREE.BoxGeometry(0.008, 0.04, 0.008).translate(-0.02, 0.02, 0.01), 0);
  // head + beak
  add(new THREE.SphereGeometry(0.042, 7, 5).translate(0, 0.19, 0.11), 1);
  add(new THREE.ConeGeometry(0.012, 0.035, 4).rotateX(Math.PI / 2).translate(0, 0.185, 0.165), 1);
  // folded wings
  add(sphere().scale(0.022, 0.05, 0.11).rotateX(-0.25).translate(0.058, 0.11, -0.03), 4);
  add(sphere().scale(0.022, 0.05, 0.11).rotateX(-0.25).translate(-0.058, 0.11, -0.03), 4);
  // open wings: flat fan, left (+x) and mirrored right (-x)
  const wing = [
    [0.04, 0.05], [0.04, -0.08], [0.18, -0.1],
    [0.04, 0.05], [0.18, -0.1], [0.31, -0.05],
    [0.04, 0.05], [0.31, -0.05], [0.2, 0.06],
  ];
  for (const s of [1, -1]) for (const [x, z] of wing) { pos.push(x * s, 0.12, z); part.push(s > 0 ? 2 : 3); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aPart', new THREE.Float32BufferAttribute(part, 1));
  return g;
}

const POSE_GLSL = /* glsl */ `
vec3 transformed = vec3(position);
if (aPart > 0.5 && aPart < 1.5) {
  vec3 hp = vec3(${HEAD_PIVOT});
  vec3 p = transformed - hp;
  float cp = cos(aPose.y), sp = sin(aPose.y);
  p = vec3(p.x, cp * p.y - sp * p.z, sp * p.y + cp * p.z);
  float cy = cos(aPose.x), sy = sin(aPose.x);
  p = vec3(cy * p.x + sy * p.z, p.y, -sy * p.x + cy * p.z);
  transformed = p + hp;
} else if (aPart > 1.5 && aPart < 3.5) {
  float side = aPart < 2.5 ? 1.0 : -1.0;
  vec3 piv = vec3(0.04 * side, 0.12, 0.0);
  vec3 p = (transformed - piv) * vec3(aPose.w, 1.0, mix(0.4, 1.0, aPose.w));
  float a = aPose.z * side;
  float ca = cos(a), sa = sin(a);
  p = vec3(ca * p.x - sa * p.y, sa * p.x + ca * p.y, p.z);
  transformed = piv + p;
} else if (aPart > 3.5) {
  vec3 piv = vec3(0.0, 0.1, -0.02);
  transformed = piv + (transformed - piv) * (1.0 - aPose.w);
}
`;

// --- State -------------------------------------------------------------------
const PERCHED = 0, WAIT = 1, FLEE = 2, AWAY = 3, RETURN = 4;

interface Bird {
  cable: number; u0: number; u: number; uFrom: number; uTo: number;
  yaw: number; yawFrom: number; yawTo: number; scale: number;
  state: number; t0: number; dur: number; returnAt: number;
  shufT: number; nextShuffle: number;
  headYaw: number; headPitch: number; tYaw: number; tPitch: number; nextHead: number; bobT: number;
  flap: number; spread: number; side: number;
  p0: THREE.Vector3; p1: THREE.Vector3; p2: THREE.Vector3; pos: THREE.Vector3;
}

const rnd = (a: number, b: number) => a + Math.random() * (b - a);

export function birds(scene: THREE.Scene, calm: boolean): { update(t: number, dt: number, train: number): void } {
  const N = PERCHES.length;
  const geo = buildGeometry();
  const poseArr = new Float32Array(N * 4);
  const pose = new THREE.InstancedBufferAttribute(poseArr, 4);
  pose.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('aPose', pose);

  const mat = new THREE.MeshBasicMaterial({ color: 0x0c0e12, side: THREE.DoubleSide });
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aPart;\nattribute vec4 aPose;')
      .replace('#include <begin_vertex>', POSE_GLSL);
  };
  mat.customProgramCacheKey = () => 'ah-birds';

  const mesh = new THREE.InstancedMesh(geo, mat, N);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.frustumCulled = false; // birds fly far from their perches
  mesh.name = 'pigeons';
  scene.add(mesh);

  // scratch (no per-frame allocation)
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), qPerch = new THREE.Quaternion();
  const sv = new THREE.Vector3(), vel = new THREE.Vector3();
  const UP = new THREE.Vector3(0, 1, 0), ORIGIN = new THREE.Vector3(), ZERO_S = new THREE.Vector3(0, 0, 0);
  const CAM = new THREE.Vector3(-0.35, 1.6, 9.8);

  const list: Bird[] = PERCHES.map(([cable, u]) => {
    cableA(cable, _ca); cableB(cable, _cb);
    const dx = _cb.x - _ca.x, dz = _cb.z - _ca.z;
    // face perpendicular to the wire, mostly toward the street
    let fx = -dz, fz = dx;
    const p = cablePoint(cable, u, new THREE.Vector3());
    const toCam = (CAM.x - p.x) * fx + (CAM.z - p.z) * fz;
    if ((toCam < 0) !== (Math.random() < 0.3)) { fx = -fx; fz = -fz; }
    const yaw = Math.atan2(fx, fz);
    return {
      cable, u0: u, u, uFrom: u, uTo: u, yaw, yawFrom: yaw, yawTo: yaw, scale: rnd(0.74, 0.82),
      state: PERCHED, t0: 0, dur: 1, returnAt: Infinity,
      shufT: -1, nextShuffle: rnd(4, 16),
      headYaw: rnd(-0.6, 0.6), headPitch: rnd(-0.15, 0.1), tYaw: 0, tPitch: 0, nextHead: rnd(0.3, 3), bobT: -1,
      flap: Math.random() * 6, spread: 0, side: Math.random() < 0.5 ? -1 : 1,
      p0: new THREE.Vector3(), p1: new THREE.Vector3(), p2: new THREE.Vector3(), pos: p,
    };
  });
  for (const b of list) { b.tYaw = b.headYaw; b.tPitch = b.headPitch; }

  function bez(out: THREE.Vector3, a: THREE.Vector3, c: THREE.Vector3, e: THREE.Vector3, s: number) {
    const i = 1 - s;
    return out.set(
      i * i * a.x + 2 * s * i * c.x + s * s * e.x,
      i * i * a.y + 2 * s * i * c.y + s * s * e.y,
      i * i * a.z + 2 * s * i * c.z + s * s * e.z);
  }
  function bezD(out: THREE.Vector3, a: THREE.Vector3, c: THREE.Vector3, e: THREE.Vector3, s: number) {
    const i = 1 - s;
    return out.set(
      2 * i * (c.x - a.x) + 2 * s * (e.x - c.x),
      2 * i * (c.y - a.y) + 2 * s * (e.y - c.y),
      2 * i * (c.z - a.z) + 2 * s * (e.z - c.z));
  }
  function perchPos(b: Bird, out: THREE.Vector3) { cablePoint(b.cable, b.u, out); out.y += 0.008; return out; }
  function faceVelocity(v: THREE.Vector3) {
    if (v.lengthSq() < 1e-8) return;
    m4.lookAt(v, ORIGIN, UP); // +z along v
    q.setFromRotationMatrix(m4);
  }

  function write(i: number, b: Bird, hidden: boolean) {
    if (hidden) m4.compose(b.pos, q, ZERO_S);
    else m4.compose(b.pos, q, sv.setScalar(b.scale));
    mesh.setMatrixAt(i, m4);
    const o = i * 4;
    poseArr[o] = b.headYaw; poseArr[o + 1] = b.headPitch;
    poseArr[o + 2] = Math.sin(b.flap) * 0.8 + 0.3; poseArr[o + 3] = b.spread;
  }

  // initial perched layout
  list.forEach((b, i) => {
    perchPos(b, b.pos);
    q.setFromAxisAngle(UP, b.yaw);
    write(i, b, false);
    poseArr[i * 4 + 2] = 0;
  });
  mesh.instanceMatrix.needsUpdate = true;
  pose.needsUpdate = true;

  if (calm) return { update() {} };

  let prevTrain = -1;

  function startle(t: number) {
    list.forEach((b) => {
      if (b.state === AWAY || b.state === FLEE || b.state === WAIT) { b.returnAt = Infinity; return; }
      if (b.state === RETURN) { beginFlee(b, t); b.returnAt = Infinity; return; } // abort landing
      b.state = WAIT; b.t0 = t + rnd(0.05, 0.9); b.returnAt = Infinity;
    });
  }
  function scheduleReturn(t: number) {
    const order = list.map((_, i) => i).sort(() => Math.random() - 0.5);
    order.forEach((idx, k) => {
      const b = list[idx];
      if (b.state === AWAY || b.state === FLEE || b.state === WAIT) b.returnAt = t + 3 + k * 1.4 + rnd(0, 1.2);
    });
  }
  function beginFlee(b: Bird, t: number) {
    b.state = FLEE; b.t0 = t; b.dur = rnd(3.2, 4);
    const fx = Math.sin(b.yaw), fz = Math.cos(b.yaw);
    b.p0.copy(b.pos);
    b.p1.set(b.pos.x + fx * 1.1, b.pos.y + 1.4, b.pos.z + fz * 1.1);
    b.p2.set(b.pos.x + b.side * rnd(6, 10), b.pos.y + rnd(10, 13), b.pos.z - rnd(3, 8));
    b.shufT = -1;
  }
  function beginReturn(b: Bird, t: number) {
    b.state = RETURN; b.t0 = t; b.dur = rnd(4.2, 5.2);
    b.u = b.u0; b.yaw = b.yawTo = b.yawFrom = b.yaw;
    const fx = Math.sin(b.yaw), fz = Math.cos(b.yaw);
    perchPos(b, b.p2);
    const s = Math.random() < 0.5 ? -1 : 1;
    // approach from behind and above so the bird glides forward onto the wire
    b.p0.set(b.p2.x - fx * 8 + s * rnd(3, 6), b.p2.y + rnd(7, 9), b.p2.z - fz * 8 - 3);
    b.p1.set(b.p2.x - fx * 1.8, b.p2.y + 1.3, b.p2.z - fz * 1.8);
    b.headYaw = b.headPitch = 0;
  }

  return {
    update(t: number, dt: number, train: number) {
      dt = Math.min(dt, 0.1);
      if (prevTrain < 0 && train >= 0) startle(t);
      if (prevTrain >= 0 && train < 0) scheduleReturn(t);
      prevTrain = train;
      const kHead = 1 - Math.exp(-14 * dt);

      for (let i = 0; i < N; i++) {
        const b = list[i];
        let hidden = false;

        if (b.state === WAIT && t >= b.t0) beginFlee(b, t);
        if (b.state === AWAY && t >= b.returnAt) beginReturn(b, t);

        if (b.state === PERCHED || b.state === WAIT) {
          // head: jerky turns at random intervals, occasional bob
          if (t >= b.nextHead) {
            b.nextHead = t + rnd(0.5, 3.2);
            b.tYaw = Math.random() < 0.25 ? 0 : rnd(-0.95, 0.95);
            b.tPitch = rnd(-0.25, 0.15);
            if (Math.random() < 0.3) b.bobT = 0;
          }
          let bob = 0;
          if (b.bobT >= 0) { b.bobT += dt; bob = Math.sin(Math.min(1, b.bobT / 0.35) * Math.PI) * 0.4; if (b.bobT > 0.35) b.bobT = -1; }
          b.headYaw += (b.tYaw - b.headYaw) * kHead;
          b.headPitch += (b.tPitch + bob - b.headPitch) * kHead;
          // shuffle along the wire (sometimes turning round)
          let hop = 0;
          if (b.shufT < 0 && b.state === PERCHED && t >= b.nextShuffle) {
            b.nextShuffle = t + rnd(7, 20);
            if (Math.random() < 0.6) {
              b.shufT = 0; b.uFrom = b.u; b.uTo = b.u0 + rnd(-0.014, 0.014);
              b.yawFrom = b.yaw; b.yawTo = b.yaw + (Math.random() < 0.15 ? Math.PI : 0);
            }
          }
          if (b.shufT >= 0) {
            b.shufT += dt / 0.55;
            const s = Math.min(1, b.shufT), e = s * s * (3 - 2 * s);
            b.u = b.uFrom + (b.uTo - b.uFrom) * e;
            b.yaw = b.yawFrom + (b.yawTo - b.yawFrom) * e;
            hop = Math.sin(s * Math.PI) * 0.025;
            if (b.shufT >= 1) b.shufT = -1;
          }
          perchPos(b, b.pos); b.pos.y += hop;
          q.setFromAxisAngle(UP, b.yaw);
          b.spread = Math.max(0, b.spread - dt * 4);
          b.flap += dt * 20;
        } else if (b.state === FLEE) {
          const x = Math.min(1, (t - b.t0) / b.dur);
          const s = Math.pow(x, 1.7);
          bez(b.pos, b.p0, b.p1, b.p2, s);
          faceVelocity(bezD(vel, b.p0, b.p1, b.p2, s));
          b.spread = Math.min(1, b.spread + dt * 7);
          b.flap += dt * (x < 0.3 ? 36 : 28);
          b.headYaw *= 1 - kHead; b.headPitch *= 1 - kHead;
          if (x >= 1) { b.state = AWAY; hidden = true; }
        } else if (b.state === AWAY) {
          hidden = true;
        } else if (b.state === RETURN) {
          const x = Math.min(1, (t - b.t0) / b.dur);
          const s = 1 - (1 - x) * (1 - x);
          bez(b.pos, b.p0, b.p1, b.p2, s);
          faceVelocity(bezD(vel, b.p0, b.p1, b.p2, s));
          if (x > 0.75) {
            qPerch.setFromAxisAngle(UP, b.yaw);
            const w = (x - 0.75) / 0.25;
            q.slerp(qPerch, w * w * (3 - 2 * w));
          }
          b.spread = 1;
          if (x < 0.22) b.flap += dt * 26;
          else if (x < 0.82) {
            // glide: hold wings slightly raised (sin(flap)*.8+.3 ≈ .2)
            const target = -0.125;
            b.flap = Math.asin(Math.max(-1, Math.min(1, target + Math.sin(t * 2 + i) * 0.04)));
          } else b.flap += dt * 30; // flare and flap onto the wire
          if (x >= 1) {
            b.state = PERCHED; perchPos(b, b.pos);
            q.setFromAxisAngle(UP, b.yaw);
            b.nextHead = t + rnd(0.4, 1.5); b.nextShuffle = t + rnd(5, 14);
          }
        }
        write(i, b, hidden);
      }
      mesh.instanceMatrix.needsUpdate = true;
      pose.needsUpdate = true;
    },
  };
}
