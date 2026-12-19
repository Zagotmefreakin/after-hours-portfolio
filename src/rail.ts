// Node-based camera: a handful of authored viewpoints, eased moves between them along a soft arc,
// plus a small, bounded look-around offset. You can never get lost, stuck in a wall, or seasick.
import * as THREE from 'three';
import type { NodeId } from './content';

export const NODES: Record<NodeId, { pos: THREE.Vector3; look: THREE.Vector3; fov: number }> = {
  street: { pos: new THREE.Vector3(0,1.58,7.52), look: new THREE.Vector3(0,1.68,-4), fov: 59 },
  wall: { pos: new THREE.Vector3(-.8,2.25,1.02), look: new THREE.Vector3(-2.96,2.4,-1.64), fov: 66 },
  crt: { pos: new THREE.Vector3(-1.65,.96,5.14), look: new THREE.Vector3(-2.1,.68,3.5), fov: 49 },
  door: { pos: new THREE.Vector3(1.1,1.84,.77), look: new THREE.Vector3(5,1.78,-1.23), fov: 58 },
  puddle: { pos: new THREE.Vector3(.32,2.41,5.18), look: new THREE.Vector3(1,0,2.03), fov: 52 },
  alley: { pos: new THREE.Vector3(0,1.75,-4), look: new THREE.Vector3(0,2,-20), fov: 56 },
};

const ease = (x: number) => x * x * x * (x * (x * 6 - 15) + 10); // smootherstep

const _dir = new THREE.Vector3(), _at = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);
export class Rail {
  current: NodeId = 'street';
  private from = { pos: new THREE.Vector3(), look: new THREE.Vector3(), fov: 50 };
  private to = NODES.street;
  private t = 1;
  private dur = 1.8;
  private look = new THREE.Vector3();
  private yaw = 0;
  private pitch = 0;
  private yawT = 0;
  private pitchT = 0;
  reduced = false;
  private shift = new THREE.Vector2();
  private startShift = new THREE.Vector2();
  private endShift = new THREE.Vector2();

  constructor(private cam: THREE.PerspectiveCamera) {
    this.snap('street');
  }

  private view(id: NodeId) {
    const w = innerWidth, h = innerHeight;
    const { pos, look, fov } = NODES[id];
    const pose = { pos: pos.clone(), look: look.clone(), fov };
    this.startShift.copy(this.shift);
    this.endShift.set(0, 0);
    if (id === 'street') {
      if (w / h < 1.55) {
        // Frame the entire frontage at a fixed horizontal angle. Keep the CRT
        // near the lens instead of pulling back to include the right wall.
        pose.pos.set(-1.64, 1.59, 6.18);
        // Aim a touch right so the name wall and door 03 sit symmetric, then
        // trim the horizontal angle ~11% so the frontage fills more of the screen.
        pose.look.set(-.34, 3.12, -4);
        pose.fov = THREE.MathUtils.radToDeg(2 * Math.atan(.955 * h / w));
      }
      return pose;
    }

    const panel = document.querySelector('#panel')!.getBoundingClientRect();
    const top = document.querySelector('.bar')!.getBoundingClientRect().bottom;
    const height = Math.min(h, visualViewport?.height ?? h);
    const beside = panel.width > 0 && panel.left > w * .44;
    const right = beside ? panel.left : w;
    const bottom = !beside && panel.height ? Math.min(height, panel.top) : height;
    const available = Math.max(80, bottom - top);
    this.endShift.set((w - right) / 2, (h - bottom - top) / 2);

    // Desired subject spans in metres on the plane through the target.
    const fit = (width: number, height: number) => {
      const span = Math.max(width / right, height / available) * h;
      pose.fov = THREE.MathUtils.radToDeg(2 * Math.atan(span / (2 * pose.pos.distanceTo(pose.look))));
    };
    if (id === 'wall') {
      pose.pos.set(1.34, 3.04, 1.6);
      pose.look.set(-3.45, 3.03, -.9);
      fit(7.55, 4.1);
    } else if (id === 'crt') {
      pose.pos.set(-1.61, 1.04, 5.64);
      pose.look.set(-2.32, .75, 3.55);
      fit(1.42, 1.84);
    } else if (id === 'door') {
      pose.pos.set(.12, 2.14, 1.94);
      pose.look.set(4.45, 1.96, -2.54);
      fit(6.55, 4.94);
    } else if (id === 'puddle') {
      pose.pos.set(.44, 3.12, 6.2);
      pose.look.set(.48, 0, 2.32);
      fit(4.85, 3.72);
    } else fit(4.8, 4.6);
    return pose;
  }

  private project(k: number) {
    this.shift.lerpVectors(this.startShift, this.endShift, k);
    this.cam.setViewOffset(innerWidth, innerHeight, this.shift.x, this.shift.y, innerWidth, innerHeight);
  }

  reframe() {
    // Layout can settle after a font load, even midway through a move.
    if (!this.moving) this.snap(this.current);
    else {
      const previous = this.startShift.clone();
      this.to = this.view(this.current);
      this.startShift.copy(previous);
    }
  }

  snap(id: NodeId) {
    const n = this.view(id);
    this.current = id;
    this.to = n;
    this.t = 1;
    this.cam.position.copy(n.pos);
    this.look.copy(n.look);
    this.cam.fov = n.fov;
    this.project(1);
  }

  /** Start from an arbitrary pose (used by the intro dolly). */
  flyFrom(pos: THREE.Vector3, look: THREE.Vector3, id: NodeId, dur: number) {
    this.from.pos.copy(pos);
    this.from.look.copy(look);
    this.from.fov = 60;
    this.to = this.view(id);
    this.current = id;
    this.t = 0;
    this.dur = dur;
  }

  go(id: NodeId) {
    if (id === this.current && this.t >= 1) return;
    if (this.reduced) return this.snap(id);
    this.from.pos.copy(this.cam.position);
    this.from.look.copy(this.look);
    this.from.fov = this.cam.fov;
    this.to = this.view(id);
    this.current = id;
    this.t = 0;
    this.dur = 1.6 + this.from.pos.distanceTo(this.to.pos) * 0.05;
  }

  get moving() {
    return this.t < 1;
  }

  /** Pointer in -1..1. Bounded to a few degrees so the composition always holds. */
  setPointer(x: number, y: number) {
    if (this.reduced) return;
    this.yawT = -x * 0.026;
    this.pitchT = y * 0.02;
  }
  nudge(dx: number, dy: number) {
    if (this.reduced) return;
    this.yawT = THREE.MathUtils.clamp(this.yawT - dx, -.055, .055);
    this.pitchT = THREE.MathUtils.clamp(this.pitchT + dy, -.04, .04);
  }

  update(dt: number, time: number) {
    if (this.t < 1) {
      this.t = Math.min(1, this.t + dt / this.dur);
      const k = ease(this.t);
      // arc: lift slightly mid-move so the camera "steps" rather than slides through things
      this.cam.position.copy(this.from.pos).lerp(this.to.pos, k);
      this.cam.position.y += Math.sin(k * Math.PI) * 0.35;
      this.look.copy(this.from.look).lerp(this.to.look, k);
      this.cam.fov = THREE.MathUtils.lerp(this.from.fov, this.to.fov, k);
      this.project(k);
    } else {
      this.cam.position.copy(this.to.pos);
      if (!this.reduced) this.cam.position.y += Math.sin(time * 0.6) * 0.012; // breathing
      this.look.copy(this.to.look);
    }
    const s = 1 - Math.exp(-dt * 4);
    this.yaw += (this.yawT - this.yaw) * s;
    this.pitch += (this.pitchT - this.pitch) * s;
    const dir = _dir.copy(this.look).sub(this.cam.position);
    const len = dir.length();
    dir.normalize().applyAxisAngle(_up, this.yaw);
    dir.y += this.pitch;
    this.cam.lookAt(_at.copy(this.cam.position).addScaledVector(dir, len));
  }
}
