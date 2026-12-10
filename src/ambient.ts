import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { WorldRefs } from './world';
import { curtainTexture } from './textures';
import { PLAZA, CIRCLES, RECTS } from './map';
import { catTorso, catCoatTexture } from './architecture';

/* ------------------------------------------------------------------ */
/* Flickering streetlights                                             */
/* ------------------------------------------------------------------ */
interface Flick { light: THREE.PointLight; t: number; burst: number; v: number; target: number; hold: number }

/* ------------------------------------------------------------------ */
/* Swaying curtains: one merged mesh, vertex-shader wind               */
/* ------------------------------------------------------------------ */
function buildCurtains(spots: WorldRefs['curtainSpots']) {
  if (!spots.length) return null;
  const geos: THREE.BufferGeometry[] = [];
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), pos = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  spots.forEach((sp, k) => {
    for (const side of [-1, 1]) {
      // each half is gathered towards its side of the window, ~40% of the width
      const w = 0.27 + Math.random() * 0.07, h = 1.02;
      const g = new THREE.PlaneGeometry(w, h, 4, 10);
      g.translate(side * (0.475 - w / 2), -h / 2, 0); // hang from the top edge
      const n = g.attributes.position.count;
      const hang = new Float32Array(n), phase = new Float32Array(n), sway = new Float32Array(n * 3);
      const sx = Math.cos(sp.ry), sz = -Math.sin(sp.ry); // window's local +x in world
      for (let i = 0; i < n; i++) {
        const y = g.attributes.position.getY(i);
        const x = g.attributes.position.getX(i);
        hang[i] = -y / h; // 0 at the rod, 1 at the hem
        // inner edge moves most; outer edge stays near the frame
        const inner = 1 - Math.abs(x - side * 0.475) / w * 0.6;
        phase[i] = k * 1.7 + (side > 0 ? 0.9 : 0) + x * 2.5;
        sway[i * 3] = sx * inner; sway[i * 3 + 1] = 0; sway[i * 3 + 2] = sz * inner;
      }
      e.set(0, sp.ry, 0); q.setFromEuler(e); pos.set(sp.x, sp.y + h / 2 - 0.01, sp.z);
      m.compose(pos, q, one); g.applyMatrix4(m);
      g.setAttribute('aHang', new THREE.BufferAttribute(hang, 1));
      g.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));
      g.setAttribute('aSway', new THREE.BufferAttribute(sway, 3));
      // push the fabric out from the glass a little as it billows
      const nrm = new Float32Array(n * 3); for (let i = 0; i < n; i++) { nrm[i * 3] = Math.sin(sp.ry); nrm[i * 3 + 2] = Math.cos(sp.ry); }
      g.setAttribute('aOut', new THREE.BufferAttribute(nrm, 3));
      geos.push(g);
    }
  });
  const geo = mergeGeometries(geos, false)!;
  const uniforms = { uTime: { value: 0 }, uGust: { value: 0.5 } };
  const mat = new THREE.MeshBasicMaterial({ map: curtainTexture('#ffb27a'), color: 0xd0784a, side: THREE.DoubleSide, transparent: true, opacity: 0.92 });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = uniforms.uTime; sh.uniforms.uGust = uniforms.uGust;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime; uniform float uGust;\nattribute float aHang; attribute float aPhase; attribute vec3 aSway; attribute vec3 aOut;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float hh = pow(aHang, 1.5);
        float wv = sin(uTime * 1.6 + aPhase + aHang * 2.2) * 0.6 + sin(uTime * 2.9 + aPhase * 1.3) * 0.4;
        transformed += aSway * hh * wv * 0.11 * uGust;
        transformed += aOut * hh * (0.5 + 0.5 * sin(uTime * 1.1 + aPhase)) * 0.025 * uGust;`);
  };
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  return { mesh, uniforms };
}

/* ------------------------------------------------------------------ */
/* Stray kampung cat (lives around the Pos Ronda plaza)                */
/* ------------------------------------------------------------------ */
function buildCat() {
  const root = new THREE.Group();
  const params = new URLSearchParams(location.search);
  const coat = params.get('catCoat');
  const upgrade = params.get('assets') !== 'classic' && params.get('material') !== 'classic' && params.get('visual') !== 'classic' && !params.has('legacyModels');
  const classic = new URLSearchParams(location.search).has('legacyModels');
  const ginger = new THREE.MeshLambertMaterial({ color: coat === 'black' ? 0x303235 : coat === 'gray' ? 0x7b7975 : 0xc8742c });
  const white = new THREE.MeshLambertMaterial({ color: coat === 'black' ? 0x45464a : 0xe8e2d4 });
  const stripe = new THREE.MeshLambertMaterial({ color: coat === 'black' ? 0x252729 : coat === 'gray' ? 0x474748 : 0x955222 });
  const dark = new THREE.MeshLambertMaterial({ color: 0x1a1410 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x9dff6a });
  const body = new THREE.Group(); root.add(body);
  const torso = upgrade ? new THREE.Mesh(catTorso(), new THREE.MeshStandardMaterial({map:catCoatTexture(coat),roughness:.96})) : new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 8), ginger);
  if (!upgrade) { torso.scale.set(1.15, 1.0, 2.1); torso.position.y = .19; }
  body.add(torso);
  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 6), white);
  belly.scale.set(upgrade?.78:1, upgrade?.55:.8, 1.8); belly.position.set(0, upgrade?.145:.17, 0.02); body.add(belly);
  const head = new THREE.Group(); head.position.set(0, upgrade?.285:.29, upgrade?.21:.2); body.add(head);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 10), ginger); skull.scale.set(upgrade?.89:1.05, upgrade?.80:.9, upgrade?.92:.95); head.add(skull);
  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.038, 8, 6), white); muzzle.position.set(0, -0.022, 0.06); muzzle.scale.set(1.2, 0.8, 0.9); head.add(muzzle);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.009, 6, 4), new THREE.MeshLambertMaterial({ color: 0xd07878 })); nose.position.set(0, -0.008, 0.094); head.add(nose);
  for (const sx of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.06, 4), ginger); ear.position.set(sx * 0.042, 0.065, -0.005); ear.rotation.z = -sx * 0.25; head.add(ear);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 6), eyeMat); eye.position.set(sx * 0.028, 0.012, 0.066); head.add(eye);
    const pupil = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.018, 0.004), dark); pupil.position.set(sx * 0.028, 0.012, 0.078); head.add(pupil);
  }
  if (!classic) {
    const detail = (parent: THREE.Object3D, material: THREE.Material, x:number,y:number,z:number,sx:number,sy:number,sz:number) => {
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(1,10,8),material);
      mesh.position.set(x,y,z); mesh.scale.set(sx,sy,sz); parent.add(mesh); return mesh;
    };
    // Cheek pads, pink ear interiors, forehead stripes and a more defined muzzle.
    const pink = new THREE.MeshLambertMaterial({color:0xb97772});
    for (const sx of [-1,1]) {
      detail(head,white,sx*.021,-.026,.068,.028,.022,.025);
      const inner = new THREE.Mesh(new THREE.ConeGeometry(.017,.034,4),pink);
      inner.position.set(sx*.042,.068,.009); inner.rotation.z=-sx*.25; head.add(inner);
      for (let i=0;i<3;i++) {
        const line = new THREE.Mesh(new THREE.CylinderGeometry(.0009,.0009,.074,4),new THREE.MeshLambertMaterial({color:0xcac4b5}));
        line.position.set(sx*.059,-.025+i*.009,.08-i*.007);
        line.rotation.z=sx*(Math.PI/2+(i-1)*.17); head.add(line);
      }
      const brow = detail(head,stripe,sx*.022,.047,.047,.008,.025,.009); brow.rotation.z=-sx*.22;
      // Curved bands on the flanks, thin enough to retain the torso silhouette.
      if (!upgrade && coat !== 'black') for (let i=0;i<3;i++) {
        const band=detail(body,stripe,sx*.101,.214,-.09+i*.075,.012,.062,.016); band.rotation.x=-.23;
      }
    }
    if (!upgrade) detail(body,ginger,0,.237,.145,.087,.09,.105);
    detail(head,stripe,0,.058,.018,.009,.006,.031);
  }
  const legs: THREE.Group[] = [];
  for (const [lx, lz] of [[-0.05, 0.13], [0.05, 0.13], [-0.05, -0.13], [0.05, -0.13]]) {
    const pivot = new THREE.Group(); pivot.position.set(lx, 0.17, lz); body.add(pivot);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(upgrade?.021:.026, upgrade?.014:.021, 0.17, 8), lz > 0 ? white : ginger); leg.position.y = -0.085; pivot.add(leg);
    const paw = new THREE.Mesh(new THREE.SphereGeometry(upgrade?.021:.026, 8, 5), white); paw.position.set(0, -0.165, 0.01); pivot.add(paw);
    legs.push(pivot);
  }
  const tail: THREE.Group[] = [];
  let parent: THREE.Object3D = body; let tp = new THREE.Vector3(0, 0.24, -0.2);
  for (let i = 0; i < 6; i++) {
    const seg = new THREE.Group(); seg.position.copy(tp); parent.add(seg);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(upgrade?.017-i*.0017:.016, upgrade?.019-i*.0017:.018, 0.06, 8), i === 5 ? white : ginger); m.rotation.x = Math.PI / 2; m.position.z = -0.03; seg.add(m);
    if (!classic && i % 2 === 1 && i < 5 && coat !== 'black') {
      const band = new THREE.Mesh(new THREE.CylinderGeometry(.0185,.0185,.016,8),stripe);
      band.rotation.x=Math.PI/2; band.position.z=-.034; seg.add(band);
    }
    tail.push(seg); parent = seg; tp = new THREE.Vector3(0, 0, -0.06);
  }
  return { root, body, head, legs, tail, eyeMat };
}

const catOK = (x: number, z: number) => {
  if (x < PLAZA.minX + 0.4 || x > PLAZA.maxX - 0.4 || z < PLAZA.minZ + 0.4 || z > PLAZA.maxZ - 0.4) return false;
  for (const c of CIRCLES) if (c.on !== false && Math.hypot(x - c.x, z - c.z) < c.r + 0.15) return false;
  for (const r of RECTS) if (x > r.minX - 0.15 && x < r.maxX + 0.15 && z > r.minZ - 0.15 && z < r.maxZ + 0.15) return false;
  return true;
};
const pathOK = (ax: number, az: number, bx: number, bz: number) => {
  const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.2);
  for (let i = 0; i <= n; i++) if (!catOK(ax + (bx - ax) * i / n, az + (bz - az) * i / n)) return false;
  return true;
};

type CatState = 'sit' | 'walk' | 'flee' | 'groom';

export class Ambient {
  private flicks: Flick[] = [];
  private curtains: ReturnType<typeof buildCurtains>;
  private cat = buildCat();
  private catState: CatState = 'sit';
  private flickByLight = new Map<THREE.PointLight, typeof this.flicks[number]>();
  private catT = 2;
  private catTarget = new THREE.Vector2();
  private catYaw = 0;
  private gait = 0;
  private meowT = 6;
  private time = 0;
  /** loudest flicker near the player this frame (0..1), drives the buzz sound */
  buzz = 0;
  /** brightness multiplier on every streetlight (1 = normal); dipped for the wrong-call moment */
  spook = 1;
  onMeow: (pan: number, vol: number) => void = () => {};

  constructor(scene: THREE.Scene, private refs: WorldRefs) {
    for (const l of refs.lamps) if (l.userData.flicker) this.flicks.push({ light: l, t: 1 + Math.random() * 3, burst: 0, v: 1, target: 1, hold: 0 });
    for(const f of this.flicks)this.flickByLight.set(f.light,f);
    this.curtains = buildCurtains(refs.curtainSpots);
    if (this.curtains) scene.add(this.curtains.mesh);
    scene.add(this.cat.root);
    this.resetCat();
  }

  get catPos() { return this.cat.root.position; }
  get flickerCount() { return this.flicks.length; }
  get curtainCount() { return this.refs.curtainSpots.length; }

  resetCat() {
    this.cat.root.position.set(6.6, 0, -2.4); // by the bakso cart, facing the post
    this.catYaw = -Math.PI / 2; this.catState = 'sit'; this.catT = 3;
  }

  private pickTarget(px: number, pz: number, flee: boolean) {
    const c = this.cat.root.position;
    let best: THREE.Vector2 | null = null, bestScore = -1e9;
    for (let i = 0; i < 24; i++) {
      const x = PLAZA.minX + 0.6 + Math.random() * (PLAZA.maxX - PLAZA.minX - 1.2);
      const z = PLAZA.minZ + 0.6 + Math.random() * (PLAZA.maxZ - PLAZA.minZ - 1.2);
      const d = Math.hypot(x - c.x, z - c.z);
      if (d < 1.2 || d > 7 || !catOK(x, z) || !pathOK(c.x, c.z, x, z)) continue;
      // flee: get far from the player without running past them
      const score = flee ? Math.hypot(x - px, z - pz) - Math.max(0, 2 - Math.hypot((x + c.x) / 2 - px, (z + c.z) / 2 - pz)) * 5 : Math.random();
      if (score > bestScore) { bestScore = score; best = new THREE.Vector2(x, z); }
    }
    if (best) this.catTarget.copy(best);
    return !!best;
  }

  update(dt: number, player: { x: number; z: number; yaw: number; running: number; moving: boolean }, flashOn: boolean) {
    this.time += dt;
    /* streetlights */
    this.buzz = 0;
    for (const f of this.flicks) {
      f.t -= dt;
      if (f.burst > 0) {
        f.burst -= dt; f.hold -= dt;
        if (f.hold <= 0) { f.target = Math.random() < 0.45 ? 0.03 + Math.random() * 0.12 : 0.6 + Math.random() * 0.5; f.hold = 0.03 + Math.random() * 0.12; if (Math.random() < 0.08) f.hold = 0.5; }
        if (f.burst <= 0) f.target = 1;
      } else if (f.t <= 0) { f.burst = 0.4 + Math.random() * 1.4; f.t = 2.5 + Math.random() * 6; }
      f.v += (f.target - f.v) * Math.min(1, dt * 40);
      const d = Math.hypot(f.light.position.x - player.x, f.light.position.z - player.z);
      this.buzz = Math.max(this.buzz, (f.burst > 0 ? 1 : 0.25) * Math.max(0, 1 - d / 14));
    }
    for (const l of this.refs.lamps) {
      const fl = this.flickByLight.get(l);
      const v = (fl ? fl.v : 1) * this.spook;
      l.intensity = l.userData.base * l.userData.dawnF * v;
      if (fl || this.spook < 1 || l.userData.spooked) {
        (l.userData.sprite as THREE.Sprite).material.opacity = v;
        l.userData.spooked = this.spook < 1;
        const bulb = l.userData.bulb as THREE.Mesh | undefined;
        if (bulb) (bulb.material as THREE.MeshBasicMaterial).color.setRGB(1 * (0.15 + 0.85 * v), 0.88 * (0.15 + 0.85 * v), 0.69 * (0.15 + 0.85 * v));
      }
    }
    /* curtains: slow gusts that line up with the wind */
    if (this.curtains) {
      this.curtains.uniforms.uTime.value = this.time;
      this.curtains.uniforms.uGust.value = 0.45 + 0.55 * Math.max(0, Math.sin(this.time * 0.44) * 0.7 + Math.sin(this.time * 0.17 + 1) * 0.5);
    }
    this.updateCat(dt, player, flashOn);
  }

  private updateCat(dt: number, pl: { x: number; z: number; yaw: number; running: number; moving: boolean }, flashOn: boolean) {
    const C = this.cat, p = C.root.position;
    const dP = Math.hypot(pl.x - p.x, pl.z - p.z);
    this.catT -= dt;
    // startle: a running patroller, or anyone walking right up to it
    if (this.catState !== 'flee' && ((dP < 3.2 && pl.running > 0.5) || (dP < 1.3 && pl.moving))) {
      if (this.pickTarget(pl.x, pl.z, true)) { this.catState = 'flee'; this.onMeow(0, 0.5); }
    }
    let speed = 0;
    if (this.catState === 'walk' || this.catState === 'flee') {
      speed = this.catState === 'flee' ? 2.6 : 0.55;
      const dx = this.catTarget.x - p.x, dz = this.catTarget.y - p.z, d = Math.hypot(dx, dz);
      const want = Math.atan2(dx, dz);
      let dy = want - this.catYaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      this.catYaw += dy * Math.min(1, dt * (this.catState === 'flee' ? 10 : 4));
      if (d < 0.15) { this.catState = Math.random() < 0.35 ? 'groom' : 'sit'; this.catT = 4 + Math.random() * 8; speed = 0; }
      else {
        const step = Math.min(d, speed * dt);
        const nx = p.x + Math.sin(this.catYaw) * step, nz = p.z + Math.cos(this.catYaw) * step;
        if (catOK(nx, nz)) { p.x = nx; p.z = nz; } else { this.catState = 'sit'; this.catT = 1.5; speed = 0; }
      }
    } else if (this.catT <= 0) {
      if (this.pickTarget(pl.x, pl.z, false)) this.catState = 'walk';
      this.catT = 3;
    }
    C.root.rotation.y = this.catYaw;
    // gait / poses
    this.gait += dt * speed * 14;
    const moving = speed > 0;
    const sitting = this.catState === 'sit' || this.catState === 'groom';
    C.legs.forEach((lg, i) => {
      const ph = this.gait + (i === 0 || i === 3 ? 0 : Math.PI);
      lg.rotation.x = moving ? Math.sin(ph) * (speed > 1 ? 0.8 : 0.45) : 0;
      if (sitting && i >= 2) lg.rotation.x = -1.2; // haunches folded
    });
    const targetTilt = sitting ? -0.42 : 0;
    C.body.rotation.x += (targetTilt - C.body.rotation.x) * Math.min(1, dt * 5);
    C.body.position.y += ((sitting ? -0.04 : 0) + (moving ? Math.abs(Math.sin(this.gait)) * 0.012 : 0) - C.body.position.y) * Math.min(1, dt * 10);
    C.body.position.z = sitting ? -0.06 : 0;
    // head: looks at the patroller when close, grooms otherwise
    if (this.catState === 'groom') {
      C.head.rotation.set(0.5 + Math.sin(this.time * 6) * 0.15, 0.6, 0);
    } else {
      let look = 0;
      if (dP < 7) { look = Math.atan2(pl.x - p.x, pl.z - p.z) - this.catYaw; look = Math.atan2(Math.sin(look), Math.cos(look)); look = Math.max(-1.1, Math.min(1.1, look)); }
      C.head.rotation.y += (look - C.head.rotation.y) * Math.min(1, dt * 4);
      C.head.rotation.x += ((sitting ? 0.35 : 0) - C.head.rotation.x) * Math.min(1, dt * 4);
    }
    C.tail.forEach((s, i) => {
      s.rotation.x = (sitting ? -0.35 : this.catState === 'flee' ? -0.3 : 0.25) + (i ? 0.12 : 0);
      s.rotation.y = Math.sin(this.time * (sitting ? 1.4 : 3) - i * 0.6) * (sitting ? 0.25 : 0.12);
    });
    // eye-shine catches the flashlight
    C.eyeMat.color.setRGB(flashOn ? 0.62 : 0.2, flashOn ? 1 : 0.3, flashOn ? 0.42 : 0.15);
    // the odd meow when the patroller is around
    this.meowT -= dt;
    if (this.meowT <= 0) {
      this.meowT = 9 + Math.random() * 16;
      if (dP < 12) {
        const ang = Math.atan2(p.x - pl.x, p.z - pl.z) - (pl.yaw + Math.PI);
        this.onMeow(Math.max(-1, Math.min(1, -Math.sin(ang))), Math.max(0.15, 1 - dP / 12));
      }
    }
  }
}
