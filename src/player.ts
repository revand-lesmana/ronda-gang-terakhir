import * as THREE from 'three';
import { walkable, EYE } from './map';

export class Player {
  pos = new THREE.Vector3(2, 0, 0);
  yaw = -Math.PI / 2;
  pitch = 0;
  keys = new Set<string>();
  /** Multiplier on the original mouse look speed, independent of frame rate. */
  mouseSensitivity = 1;
  invertY = false;
  setMouseSettings(sensitivity: number, invertY: boolean) {
    this.mouseSensitivity = Number.isFinite(sensitivity) ? Math.max(0.4, Math.min(2.5, sensitivity)) : 1;
    this.invertY = invertY;
  }
  speed = 3.4;
  runSpeed = 6.4;
  /** 0 = walking, 1 = full run (eased so it never snaps) */
  run = 0;
  /** test hook: run while autoDir drives */
  autoRun = false;
  bobT = 0;
  moving = false;
  onStep: () => void = () => {};
  /** test hook: overrides keyboard with a desired world direction */
  autoDir: THREE.Vector2 | null = null;
  private lastStepPhase = 0;

  constructor(public camera: THREE.PerspectiveCamera) {
    camera.rotation.order = 'YXZ';
    addEventListener('keydown', (e) => this.keys.add(e.code));
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => this.keys.clear());
    addEventListener('mousemove', (e) => {
      if (document.pointerLockElement) this.look(e.movementX, e.movementY);
    });
  }

  look(dx: number, dy: number) {
    const lookSpeed = 0.0022 * this.mouseSensitivity;
    this.yaw -= dx * lookSpeed;
    this.pitch = Math.max(-1.35, Math.min(1.35, this.pitch - dy * lookSpeed * (this.invertY ? -1 : 1)));
  }

  reset(x: number, z: number, yaw: number) {
    this.pos.set(x, 0, z); this.yaw = yaw; this.pitch = 0; this.keys.clear(); this.autoDir = null; this.run = 0;
  }

  forward2(): THREE.Vector2 { return new THREE.Vector2(-Math.sin(this.yaw), -Math.cos(this.yaw)); }

  update(dt: number) {
    let mx = 0, mz = 0;
    if (this.autoDir) { mx = this.autoDir.x; mz = this.autoDir.y; }
    else {
      const f = (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0) - (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0);
      const r = (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0) - (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0);
      const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw);
      mx = fx * f - fz * r; mz = fz * f + fx * r;
    }
    const l = Math.hypot(mx, mz);
    this.moving = l > 0.01;
    const wantRun = this.moving && (this.autoDir ? this.autoRun : this.keys.has('ShiftLeft') || this.keys.has('ShiftRight'));
    this.run += ((wantRun ? 1 : 0) - this.run) * Math.min(1, dt * 6);
    if (this.moving) {
      mx /= l; mz /= l;
      const step = (this.speed + (this.runSpeed - this.speed) * this.run) * dt;
      const sub = Math.ceil(step / 0.1);
      for (let i = 0; i < sub; i++) {
        const dx = (mx * step) / sub, dz = (mz * step) / sub;
        const nx = this.pos.x + dx, nz = this.pos.z + dz;
        if (walkable(nx, nz)) { this.pos.x = nx; this.pos.z = nz; }
        else if (walkable(nx, this.pos.z)) this.pos.x = nx;
        else if (walkable(this.pos.x, nz)) this.pos.z = nz;
      }
      this.bobT += dt * (7.6 + 4.2 * this.run);
      const ph = Math.floor(this.bobT / Math.PI);
      if (ph !== this.lastStepPhase) { this.lastStepPhase = ph; this.onStep(); }
    } else {
      this.bobT += (Math.round(this.bobT / Math.PI) * Math.PI - this.bobT) * Math.min(1, dt * 8);
    }
    const bob = Math.abs(Math.sin(this.bobT)) * (0.045 + 0.03 * this.run);
    this.camera.position.set(this.pos.x, EYE + bob - 0.02, this.pos.z);
    this.camera.rotation.set(this.pitch, this.yaw, Math.sin(this.bobT) * (0.006 + 0.006 * this.run));
    const fov = 70 + 5 * this.run;
    if (Math.abs(this.camera.fov - fov) > 0.01) { this.camera.fov = fov; this.camera.updateProjectionMatrix(); }
  }
}
