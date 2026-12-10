import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

/** Collects static geometry per material and merges it into a handful of draw calls. */
export class Batcher {
  private groups = new Map<string, { materialKey: string; geos: THREE.BufferGeometry[]; detail: boolean }>();
  private tmpColor = new THREE.Color();
  private suppressed = false;
  withSuppressedGeometry(fn: () => void) {
    const before = this.suppressed; this.suppressed = true;
    try { fn(); } finally { this.suppressed = before; }
  }
  constructor(private materials: Record<string, THREE.Material>, private spatial = false, private optimized = false, private detailCell = optimized?24:16) {}

  put(key: string, color: number, geo: THREE.BufferGeometry, m: THREE.Matrix4, preserveColor = false, detail = false) {
    if (this.suppressed) { geo.dispose(); return; }
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    g.applyMatrix4(m);
    if (!g.attributes.uv) {
      g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    }
    const existing = preserveColor ? g.getAttribute('color') : undefined;
    if (!g.getAttribute('normal')) g.computeVertexNormals();
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k);
    const n = g.attributes.position.count;
    const c = this.tmpColor.setHex(color);
    const arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { arr[i * 3] = existing ? existing.getX(i) : c.r; arr[i * 3 + 1] = existing ? existing.getY(i) : c.g; arr[i * 3 + 2] = existing ? existing.getZ(i) : c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    // Whole objects are assigned to cells by bounds center; never clip triangles.
    // Keep transparent decals global and partition heavy opaque groups only.
    let groupKey = key + (detail ? ':detail' : '');
    if (this.spatial && (detail || ['plaster','plasterDamp','brick','roof','wood','woodPainted','plain','model','leaf','foliage','vehiclePaint','vehicleRubber','vehicleSeat','vehicleMetal','vehicleLens','drain','archTrim'].includes(key))) {
      g.computeBoundingBox(); const b = g.boundingBox!;
      const cell = detail ? this.detailCell : 28;
      groupKey += ':' + Math.floor((b.min.x+b.max.x)*.5/cell) + ':' + Math.floor((b.min.z+b.max.z)*.5/cell);
    }
    if (!this.groups.has(groupKey)) this.groups.set(groupKey, {materialKey:key,geos:[],detail});
    this.groups.get(groupKey)!.geos.push(g);
  }

  build(scene: THREE.Object3D) {
    for (const {materialKey:key, geos, detail} of this.groups.values()) {
      let merged = mergeGeometries(geos, false);
      for (const g of geos) g.dispose();
      if (!merged) continue;
      // Weld identical full-attribute vertices only: preserve UV seams, normals and colors.
      if (this.optimized) { const indexed=mergeVertices(merged,1e-6); merged.dispose(); merged=indexed; }
      merged.computeBoundingBox(); merged.computeBoundingSphere();
      const mesh = new THREE.Mesh(merged, this.materials[key]);
      mesh.matrixAutoUpdate = false;
      mesh.name = 'batch_' + key;
      mesh.userData.lodDetail = detail;
      scene.add(mesh);
    }
    this.groups.clear();
  }
}

const _faceDims = (w: number, h: number, d: number) => [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];

/** Box whose UVs are in metres (scaled by 1/tile) so textures tile at real size. */
export function boxGeo(w: number, h: number, d: number, tile = 1): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv as THREE.BufferAttribute;
  const dims = _faceDims(w, h, d);
  for (let f = 0; f < 6; f++) {
    for (let v = 0; v < 4; v++) {
      const i = f * 4 + v;
      uv.setXY(i, uv.getX(i) * dims[f][0] / tile, uv.getY(i) * dims[f][1] / tile);
    }
  }
  return g;
}

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3(1, 1, 1);
/** base * T(x,y,z) * R(rx,ry,rz) */
export function mat(base: THREE.Matrix4 | null, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1): THREE.Matrix4 {
  _e.set(rx, ry, rz, 'YXZ');
  _q.setFromEuler(_e);
  _p.set(x, y, z);
  _s.set(sx, sy, sz);
  const m = new THREE.Matrix4().compose(_p, _q, _s);
  if (base) return _m.copy(base).multiply(m).clone();
  return m;
}
