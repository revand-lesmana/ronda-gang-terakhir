import * as THREE from 'three';
import { Batcher, boxGeo, mat } from './batch';
import * as T from './textures';
import { putModel, replaceModel, type Models } from './models';
import { applyWallWeather, weatheredBrick, foliageTexture, canopyCards } from './weathering';
import { porchProp, scooterDetails } from './kampungProps';
import { wallDetails, houseDetails, roadsideDrain } from './architecture';
import { decorateLiving, type LivingHouse, type LivingEnvironment } from './living';
import { ROUTE, SPURS, PLAZA, ROAD_HALF, ROADBLOCK_INSET, pointAt, projectRoute, roadDist, inPlaza, CIRCLES, RECTS, V2 } from './map';

const R = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <X,>(a: X[]) => a[Math.floor(Math.random() * a.length)];
const WALL_COLORS = [0xb8d4c0, 0xc6d8e6, 0xe8dcb8, 0xe6c4c4, 0xe8e8e0, 0xe6dc9a, 0xcfe0b0];

export interface Anchor { x: number; y: number; z: number; ry: number }
export interface WorldRefs {
  tree: Anchor; fence: Anchor; window: Anchor; chair: Anchor; figure: Anchor;
  boardDraw: (n: number) => void;
  tvPos: V2;
  lamps: THREE.PointLight[];
  /** lit windows that get a swaying curtain: centre of the window pane + facing */
  curtainSpots: Anchor[];
  living?: LivingEnvironment;
}

interface House { cx: number; cz: number; ry: number; hw: number; hd: number }
const houses: House[] = [];
const zones: { x: number; z: number; r: number; type: 'nohouse' | 'low' | 'gap' }[] = [];

function inHouse(x: number, z: number, pad = 0) {
  for (const h of houses) {
    const dx = x - h.cx, dz = z - h.cz;
    const c = Math.cos(h.ry), s = Math.sin(h.ry);
    const lx = dx * c - dz * s, lz = dx * s + dz * c;
    if (Math.abs(lx) < h.hw + pad && Math.abs(lz) < h.hd + pad) return true;
  }
  return false;
}

export function buildWorld(scene: THREE.Scene, models: Models = {}, weather = false, spatial = false, upgrade = false, livingEnabled = false, optimized = false, detailCell = optimized?24:16): WorldRefs {
  // Textured masonry and wood react to the flashlight with subtle surface relief.
  const surface = (map: THREE.Texture, bumpScale: number, shininess: number) => new THREE.MeshPhongMaterial({
    map, bumpMap: map, bumpScale, vertexColors: true, shininess, specular: 0x181818,
  });
  const lam = () => new THREE.MeshLambertMaterial({ vertexColors: true });
  const mats: Record<string, THREE.Material> = {
    plaster: surface(T.plasterTexture(), 0.018, 8), brick: surface(T.brickTexture(), 0.028, 6), roof: surface(T.roofTexture(), 0.022, 15),
    wood: surface(T.woodTexture(), 0.012, 10), plain: lam(),
    model: new THREE.MeshStandardMaterial({vertexColors:true, roughness:.82, metalness:0, side:THREE.DoubleSide}),
    ...Object.fromEntries([0,1,2,3].map(i => [`decal_${i}`, new THREE.MeshBasicMaterial({visible:false})])),
    leaf: new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }),
    glass: new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 90, specular: 0x666688 }),
    lit: new THREE.MeshBasicMaterial({ vertexColors: true, map: T.curtainTexture('#ffcf8a') }),
    glow: new THREE.MeshBasicMaterial({ vertexColors: true }),
  };
  mats.plasterDamp = mats.plaster; mats.woodPainted = mats.wood;
  // Generate the original textures first: preserve the original Math.random sequence.
  if (weather) {
    const oldBrick = mats.brick as THREE.MeshPhongMaterial;
    const brick = weatheredBrick();
    mats.brick = new THREE.MeshPhongMaterial({map:brick, bumpMap:brick, bumpScale:.008, shininess:7, specular:0x171717, vertexColors:true});
    oldBrick.dispose();
    (mats.plaster as THREE.MeshPhongMaterial).bumpScale = optimized ? .0025 : .005;
    applyWallWeather(mats.plaster as THREE.MeshPhongMaterial, 'plaster'); applyWallWeather(mats.brick as THREE.MeshPhongMaterial, 'brick');
    mats.foliage = new THREE.MeshLambertMaterial({map:foliageTexture(), vertexColors:true, side:THREE.DoubleSide, alphaTest:.52});
  }
  if (upgrade) {
    const standard=(roughness:number,metalness=0)=>new THREE.MeshStandardMaterial({vertexColors:true,roughness,metalness,side:THREE.DoubleSide});
    mats.vehiclePaint=standard(optimized?.28:.34,.12); mats.vehicleRubber=standard(.92); mats.vehicleSeat=standard(optimized?.93:.86); mats.vehicleMetal=standard(.45,.5); mats.vehicleLens=standard(optimized?.18:.24,.04);
    if(optimized) { (mats.vehiclePaint as THREE.MeshStandardMaterial).envMapIntensity=.55; }
    mats.drain=standard(.94); mats.archTrim=standard(.83);
  }
  const B = new Batcher(mats, spatial, optimized, detailCell);
  const livingHouses: LivingHouse[] = [];
  const curtainSpots: Anchor[] = [];
  const porchPropsEnabled = !new URLSearchParams(location.search).has('legacyModels');
  let porchPropCount = 0;
  const box = (key: string, col: number, w: number, h: number, d: number, m: THREE.Matrix4) => B.put(key, col, boxGeo(w, h, d), m);
  const cyl = (key: string, col: number, r1: number, r2: number, h: number, m: THREE.Matrix4, seg = 8) => B.put(key, col, new THREE.CylinderGeometry(r1, r2, h, seg), m);

  // ---------- ground ----------
  const G = T.GROUND;
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(G.maxX - G.minX, G.maxZ - G.minZ), new THREE.MeshPhongMaterial({ map: T.groundTexture(upgrade), shininess: 10, specular: 0x171717 }));
  ground.name = 'ground';
  ground.rotation.x = -Math.PI / 2;
  ground.position.set((G.minX + G.maxX) / 2, 0, (G.minZ + G.maxZ) / 2);
  scene.add(ground);

  const glowTex = T.glowTexture();
  const lamps: THREE.PointLight[] = [];
  const addLamp = (x: number, y: number, z: number, color = 0xffa860, intensity = 14, dist = 17) => {
    const l = new THREE.PointLight(color, intensity, dist, 1.3);
    l.position.set(x, y, z); scene.add(l); lamps.push(l);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    sp.position.set(x, y, z); sp.scale.setScalar(1.3); scene.add(sp);
    l.userData.base = intensity; l.userData.sprite = sp; l.userData.dawnF = 1;
    return l;
  };

  // ---------- house builder ----------
  const buildHouse = (cx: number, cz: number, ry: number, w: number, d: number, opts: { litWindow?: boolean; noWindowLit?: boolean; decorated?: boolean } = {}) => {
    houses.push({ cx, cz, ry, hw: w / 2, hd: d / 2 });
    const base = mat(null, cx, 0, cz, 0, ry, 0);
    const h = R(2.8, 3.2);
    const wc = pick(WALL_COLORS);
    const style = Math.abs(Math.round(cx * 31 + cz * 17));
    const wallKey = opts.decorated && style % 4 === 0 ? 'plasterDamp' : 'plaster';
    const woodKey = opts.decorated && style % 3 === 0 ? 'woodPainted' : 'wood';
    box(wallKey, wc, w, h, d, mat(base, 0, h / 2, 0));
    box('plain', 0x55524a, w + 0.04, 0.45, d + 0.04, mat(base, 0, 0.22, 0));
    const fz = d / 2;
    const doorX = R(-0.4, 0.4);
    box(woodKey, 0x8a6a4a, 0.9, 2.0, 0.08, mat(base, doorX, 1.0, fz + 0.03));
    // Decorative only, on non-feature houses; no RNG calls and no collision changes.
    if (opts.decorated && style % 2 === 0) {
      const i = style % 8 / 2;
      const width = i === 0 ? .85 : 1.3;
      B.put(`decal_${i}`, 0xffffff, new THREE.PlaneGeometry(width, width), mat(base, -w/2-.008, .95, 0, 0, -Math.PI/2));
    }
    const winPos: THREE.Vector3[] = [];
    let occupied=false;
    for (const sx of [-1, 1]) {
      const wx = doorX + sx * Math.min(w * 0.3, 1.8);
      box('wood', 0x3a2a1c, 1.15, 1.25, 0.08, mat(base, wx, 1.6, fz + 0.03));
      const lit = !opts.noWindowLit && Math.random() < 0.28;
      B.put(lit ? 'lit' : 'glass', lit ? pick([0xffd8a0, 0xffc080, 0xe0f0ff]) : 0x1a2230, new THREE.PlaneGeometry(0.95, 1.05), mat(base, wx, 1.6, fz + 0.075));
      for (let b = -1; b <= 1; b++) box('plain', 0x222222, 0.025, 1.05, 0.025, mat(base, wx + b * 0.3, 1.6, fz + 0.11));
      winPos.push(new THREE.Vector3(wx, 1.6, fz + 0.075).applyMatrix4(base));
      if (lit) { occupied=true; const c = new THREE.Vector3(wx, 1.6, fz + 0.09).applyMatrix4(base); curtainSpots.push({ x: c.x, y: c.y, z: c.z, ry }); }
    }
    // veranda
    box('plain', 0x8a8478, w, 0.16, 1.5, mat(base, 0, 0.08, fz + 0.75));
    box('plain', 0x7a7f86, w + 0.2, 0.05, 1.8, mat(base, 0, 2.5, fz + 0.9, 0.12));
    for (const sx of [-1, 1]) box('plain', 0xdddddd, 0.12, 2.5, 0.12, mat(base, sx * (w / 2 - 0.1), 1.25, fz + 1.6));
    // gable roof, ridge along x
    const th = 0.47, ov = 0.45;
    const rise = (d / 2) * Math.tan(th);
    const slab = (d / 2 + ov) / Math.cos(th);
    const roofCol = pick([0xffffff, 0xd8c8c0, 0x9a9aa6]);
    for (const sz of [-1, 1]) {
      const cyy = h + (rise - ov * Math.tan(th)) / 2;
      box('roof', roofCol, w + 0.6, 0.08, slab, mat(base, 0, cyy + 0.04, sz * (d / 2 + ov) / 2, sz * th));
    }
    const shape = new THREE.Shape([new THREE.Vector2(-d / 2, 0), new THREE.Vector2(d / 2, 0), new THREE.Vector2(0, rise)]);
    const gable = new THREE.ExtrudeGeometry(shape, { depth: w, bevelEnabled: false });
    B.put(wallKey, wc, gable, mat(base, -w / 2, h, 0, 0, Math.PI / 2));
    if (Math.random() < 0.2) cyl('plain', 0xe07a20, 0.5, 0.5, 1.0, mat(base, R(-w / 4, w / 4), h + rise + 0.3, -d / 4), 12);
    if (opts.decorated) {
      putModel(B, models, 'house_facade', mat(base, 0, 0, fz, 0, 0, 0, w/6, h/3, 1));
      if (upgrade) houseDetails(B,base,w,h,d,doorX,style);
      if (livingEnabled) livingHouses.push({base:base.clone(),w,d,h,doorX,style,occupied});
      // Only ordinary house porches, away from traversable roads and plaza. No RNG or collision changes.
      const px = (style % 2 ? -1 : 1) * (w / 2 - 0.55), pz = fz + 0.43;
      const pos = new THREE.Vector3(px, 0.16, pz).applyMatrix4(base);
      if (porchPropsEnabled && porchPropCount < 30 && roadDist(pos.x, pos.z) > ROAD_HALF + 0.65 && !inPlaza(pos.x, pos.z, 0.8) && !zones.some(zn => Math.hypot(pos.x - zn.x, pos.z - zn.z) < zn.r + 0.8)) {
        porchProp(B, mat(base, px, 0.16, pz), porchPropCount % 5, style);
        porchPropCount++;
      }
    }
    return { base, h, winPos, wc };
  };

  const validHouse = (cx: number, cz: number, ry: number, w: number, d: number) => {
    const c = Math.cos(ry), s = Math.sin(ry);
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) {
      const lx = (i / 2) * (w / 2 + 0.6), lz = (j / 2) * (d / 2 + 1.7);
      const x = cx + lx * c + lz * s, z = cz - lx * s + lz * c;
      if (roadDist(x, z) < ROAD_HALF + 0.9) return false;
      if (inPlaza(x, z, 1.0)) return false;
      if (inHouse(x, z, 0.6)) return false;
      for (const zn of zones) if (zn.type === 'nohouse' && Math.hypot(x - zn.x, z - zn.z) < zn.r) return false;
      if (x < G.minX + 2 || x > G.maxX - 2 || z < G.minZ + 2 || z > G.maxZ - 2) return false;
    }
    return true;
  };
  /** place a house facing the road at a route arc position */
  const houseAt = (s: number, side: number, w: number, d: number, setback: number, opts = {}) => {
    const p = pointAt(s);
    const nx = -p.tz * side, nz = p.tx * side;
    const off = ROAD_HALF + setback + d / 2;
    const cx = p.x + nx * off, cz = p.z + nz * off;
    const ry = Math.atan2(-nx, -nz);
    return { ...buildHouse(cx, cz, ry, w, d, opts), cx, cz, ry, nx, nz, p };
  };

  // ---------- feature spots (anomaly anchors) ----------
  // ANO-005 window house
  const wh = houseAt(34, -1, 6, 6.5, 2.5, { noWindowLit: true });
  const wwin = wh.winPos[0];
  const wBase = wh.base;
  // dedicated lit curtain window replacing the left one
  B.put('lit', 0xffd29a, new THREE.PlaneGeometry(0.95, 1.05), mat(null, wwin.x - wh.nx * 0.012, wwin.y, wwin.z - wh.nz * 0.012, 0, wh.ry));
  void wBase;
  const windowA: Anchor = { x: wwin.x - wh.nx * 0.024, y: wwin.y, z: wwin.z - wh.nz * 0.024, ry: wh.ry };
  zones.push({ x: wh.p.x - wh.p.tz * -1 * 3, z: wh.p.z + wh.p.tx * -1 * 3, r: 3, type: 'low' });

  // ANO-001 big tree (outer side of the bend)
  const tp = pointAt(51); const tnx = p2n(tp, -1);
  const treeX = tp.x + tnx.x * 7.5, treeZ = tp.z + tnx.z * 7.5;
  zones.push({ x: treeX, z: treeZ, r: 7, type: 'nohouse' });
  // ANO-002 fence ghost
  const fp = pointAt(76); const fn = p2n(fp, -1);
  const fenceA: Anchor = { x: fp.x + fn.x * (ROAD_HALF + 1.3), y: 0, z: fp.z + fn.z * (ROAD_HALF + 1.3), ry: Math.atan2(-fn.x, -fn.z) };
  zones.push({ x: fenceA.x, z: fenceA.z, r: 2.5, type: 'low' });
  houseAt(76, -1, 6.5, 6.5, 3.6);
  // ANO-006 veranda chair
  const ch = houseAt(122, 1, 6.5, 6.5, 2.6);
  const chairA: Anchor = { x: ch.p.x + ch.nx * (ROAD_HALF + 1.4), y: 0, z: ch.p.z + ch.nz * (ROAD_HALF + 1.4), ry: Math.atan2(-ch.nx, -ch.nz) + 0.25 };
  zones.push({ x: chairA.x, z: chairA.z, r: 1.4, type: 'gap' });
  zones.push({ x: chairA.x, z: chairA.z, r: 3.5, type: 'low' });
  // ANO-004 white figure near the final bend, on the road edge
  const gp = pointAt(165); const gn = p2n(gp, -1);
  const figureA: Anchor = { x: gp.x + gn.x * 1.45, y: 0, z: gp.z + gn.z * 1.45, ry: Math.atan2(-gp.tx, -gp.tz) };
  // TV house
  const tv = houseAt(100, 1, 7, 7, 2.5);

  // ---------- procedural houses ----------
  for (let gx = G.minX + 4; gx < G.maxX - 3; gx += 8.5) {
    for (let gz = G.minZ + 4; gz < G.maxZ - 3; gz += 8.5) {
      let cx = gx + R(-1.5, 1.5), cz = gz + R(-1.5, 1.5);
      const w = R(5.5, 7.5), d = R(5.5, 7.5);
      const rp = nearestRoadPoint(cx, cz);
      let nx = cx - rp.x, nz = cz - rp.z; const nl = Math.hypot(nx, nz) || 1; nx /= nl; nz /= nl;
      if (nl < 15) { const off = ROAD_HALF + R(1.4, 2.6) + d / 2; cx = rp.x + nx * off; cz = rp.z + nz * off; }
      const ry = Math.atan2(-nx, -nz);
      if (validHouse(cx, cz, ry, w, d)) buildHouse(cx, cz, ry, w, d, {decorated:true});
      else if (roadDist(gx, gz) > ROAD_HALF + 2 && !inPlaza(gx, gz, 2) && !inHouse(gx, gz, 2.6)) {
        if (Math.random() < 0.6) replaceModel(B, models, 'banana_tree', mat(null,gx,0,gz), () => banana(B,gx,gz)); else if (weather) fruitTree(B,gx,gz,true); else replaceModel(B,models,'fruit_tree',mat(null,gx,0,gz),() => fruitTree(B,gx,gz));
      }
    }
  }

  // ---------- road-edge walls & fences ----------
  const edgeModule = (x: number, z: number, ry: number, nx: number, nz: number, len: number) => {
    if (inPlaza(x, z, 0.3) || roadDist(x, z) < ROAD_HALF + 0.2) return;
    let type: string = inHouse(x + nx * 2.2, z + nz * 2.2) || inHouse(x + nx * 3.6, z + nz * 3.6) ? 'low' : 'tall';
    for (const zn of zones) if (Math.hypot(x - zn.x, z - zn.z) < zn.r && zn.type !== 'nohouse') { if (zn.type === 'gap') return; type = 'low'; }
    const m = mat(null, x, 0, z, 0, ry);
    if (type === 'tall') {
      const hh = R(1.9, 2.4);
      box(Math.random() < 0.35 ? 'brick' : 'plaster', Math.random() < 0.5 ? 0xcfc8b8 : 0xb0b8a8, len, hh, 0.2, mat(m, 0, hh / 2, 0));
      if (upgrade && !zones.some(zn=>Math.hypot(x-zn.x,z-zn.z)<zn.r+1)) wallDetails(B,m,len,hh,nx,nz,x,z);
      else box('plain', 0x6a665e, len, 0.08, 0.28, mat(m, 0, hh + 0.04, 0));
    } else {
      box('plaster', 0xd0ccc0, len, 0.55, 0.2, mat(m, 0, 0.275, 0));
      box('plain', 0x8a8478, 0.24, 1.4, 0.24, mat(m, -len / 2 + 0.12, 0.7, 0));
      box('plain', 0x2a2a2a, len, 0.04, 0.04, mat(m, 0, 1.3, 0));
      box('plain', 0x2a2a2a, len, 0.04, 0.04, mat(m, 0, 0.95, 0));
      for (let b = -len / 2 + 0.3; b < len / 2; b += 0.18) box('plain', 0x2a2a2a, 0.025, 0.75, 0.025, mat(m, b, 0.92, 0));
    }
    // Raised gutter rims over existing terrain, outside the traversable road.
    // No new collider or change to the painted road mask.
    if (upgrade && !zones.some(zn=>Math.hypot(x-zn.x,z-zn.z)<zn.r+1)) {
      const dx=x-nx*.18,dz=z-nz*.18,tx=Math.cos(ry),tz=-Math.sin(ry),half=len*.46;
      if ([0,-half,half].every(t=>roadDist(dx+tx*t,dz+tz*t)>ROAD_HALF+.045 && !inPlaza(dx+tx*t,dz+tz*t,.18))) roadsideDrain(B,mat(null,dx,0,dz,0,ry),len,Math.abs(Math.round(x*31+z*13)));
    }
  };
  const polys: V2[][] = [ROUTE, ...SPURS.map(s => [s[0], s[1]])];
  for (const poly of polys) {
    for (let i = 0; i < poly.length - 1; i++) {
      const a = poly[i], b = poly[i + 1];
      const len = Math.hypot(b.x - a.x, b.z - a.z);
      const tx = (b.x - a.x) / len, tz = (b.z - a.z) / len;
      const n = Math.ceil(len / 2.4), step = len / n;
      for (const side of [-1, 1]) {
        const nx = -tz * side, nz = tx * side;
        for (let k = -1; k <= n; k++) {
          const t = (k + 0.5) * step;
          const off = ROAD_HALF + 0.35;
          edgeModule(a.x + tx * t + nx * off, a.z + tz * t + nz * off, Math.atan2(tz, -tx) + Math.PI, nx, nz, step + 0.05);
        }
      }
    }
  }
  // plaza perimeter
  for (let x = PLAZA.minX; x < PLAZA.maxX; x += 2) {
    edgeModule(x + 1, PLAZA.minZ - 0.35, 0, 0, -1, 2.05);
    edgeModule(x + 1, PLAZA.maxZ + 0.35, 0, 0, 1, 2.05);
  }
  for (let z = PLAZA.minZ; z < PLAZA.maxZ; z += 2) {
    edgeModule(PLAZA.minX - 0.35, z + 1, Math.PI / 2, -1, 0, 2.05);
    edgeModule(PLAZA.maxX + 0.35, z + 1, Math.PI / 2, 1, 0, 2.05);
  }

  // ---------- streetlights on electric poles + wires ----------
  const wire: number[] = [];
  let prevTop: THREE.Vector3 | null = null;
  const lightS = [14, 30, 48, 64, 79, 95, 111, 125, 141, 158, 172];
  lightS.forEach((s, i) => {
    const p = pointAt(s); const side = i % 2 ? 1 : -1; const n = p2n(p, side);
    const x = p.x + n.x * (ROAD_HALF + 0.55), z = p.z + n.z * (ROAD_HALF + 0.55);
    cyl('plain', 0x8a8a84, 0.1, 0.15, 8, mat(null, x, 4, z));
    const ang = Math.atan2(n.z, -n.x);
    box('plain', 0x6a6a64, 1.6, 0.1, 0.1, mat(null, x, 7.4, z, 0, ang + Math.PI / 2));
    box('plain', 0x555555, 0.06, 0.06, 1.3, mat(null, x - n.x * 0.65, 5.2, z - n.z * 0.65, 0, Math.atan2(n.x, n.z)));
    const lx = x - n.x * 1.3, lz = z - n.z * 1.3;
    // two lamps on the route always flicker (every patrol, so it never reads as an anomaly)
    const flicker = i === 3 || i === 8;
    let bulb: THREE.Mesh | null = null;
    if (flicker) {
      bulb = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffe0b0 }));
      bulb.position.set(lx, 5.05, lz); scene.add(bulb);
    } else B.put('glow', 0xffe0b0, new THREE.SphereGeometry(0.12, 8, 6), mat(null, lx, 5.05, lz));
    const lamp = addLamp(lx, 4.95, lz);
    if (flicker) { lamp.userData.flicker = true; lamp.userData.bulb = bulb; }
    const top = new THREE.Vector3(x, 7.4, z);
    if (prevTop) catenary(wire, prevTop, top);
    prevTop = top;
  });
  const wires = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(wire, 3)), new THREE.LineBasicMaterial({ color: 0x050505 }));
  scene.add(wires);

  // ---------- big beringin tree ----------
  cyl('wood', 0x5a4a3a, 0.7, 1.1, 7, mat(null, treeX, 3.5, treeZ), 10);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.28; cyl('wood', 0x4a3c30, 0.15, 0.35, 2.2, mat(null, treeX + Math.cos(a) * 1.0, 0.8, treeZ + Math.sin(a) * 1.0, Math.cos(a) * 0.5, 0, -Math.sin(a) * 0.5), 6); }
  // the sitting branch reaches towards the road
  const toRoad = new THREE.Vector2(tp.x - treeX, tp.z - treeZ); const brLen = toRoad.length() - 3.0; toRoad.normalize();
  const brAng = Math.atan2(toRoad.x, toRoad.y);
  cyl('wood', 0x5a4a3a, 0.16, 0.32, brLen, mat(null, treeX + toRoad.x * brLen / 2, 3.25, treeZ + toRoad.y * brLen / 2, Math.PI / 2, brAng, 0), 8);
  const treeA: Anchor = { x: treeX + toRoad.x * (brLen - 0.4), y: 3.35, z: treeZ + toRoad.y * (brLen - 0.4), ry: brAng };
  for (let i = 0; i < 9; i++) {
    const a = R(0, 6.28), r = R(0.5, 4);
    const color = pick([0x1d3a1a, 0x24441e, 0x183014]), radius = R(2.2, 3.4), x = treeX + Math.cos(a) * r, y = R(6.5, 9), z = treeZ + Math.sin(a) * r;
    // Keep the same random draws, original branch and anomaly anchor.
    B.put('leaf', color, new THREE.IcosahedronGeometry(radius * (weather ? .73 : 1), 1), mat(null,x,y,z,0,0,0,1,.7,1));
    if (weather) canopyCards(B,x,y,z,radius,20,i+101);
  }
  for (let i = 0; i < 26; i++) { const a = R(0, 6.28), r = R(1.5, 4.5); box('wood', 0x3a2e24, 0.04, 4, 0.04, mat(null, treeX + Math.cos(a) * r, 5, treeZ + Math.sin(a) * r)); }

  // ---------- Pos Ronda ----------
  const pos = mat(null, -3, 0, -5.2, 0, 0);
  RECTS.push({ minX: -5.3, maxX: -0.7, minZ: -6.7, maxZ: -3.8 });
  replaceModel(B,models,'pos_ronda',pos,() => {
  box('wood', 0xa08050, 4.4, 0.12, 2.7, mat(pos, 0, 0.55, 0));
  for (const [sx, sz] of [[-2.1, -1.25], [2.1, -1.25], [-2.1, 1.25], [2.1, 1.25]]) box('wood', 0x6a4a30, 0.15, 2.7, 0.15, mat(pos, sx, 1.35, sz));
  box('wood', 0xb89a60, 4.4, 1.0, 0.06, mat(pos, 0, 1.1, -1.3));
  box('wood', 0xb89a60, 0.06, 1.0, 2.6, mat(pos, -2.2, 1.1, 0));
  for (const sz of [-1, 1]) box('roof', 0xffffff, 5.0, 0.08, 1.9, mat(pos, 0, 3.05, sz * 0.85, sz * 0.45));
  cyl('wood', 0x7a5232, 0.12, 0.12, 0.75, mat(pos, 2.1, 1.75, 1.42), 10); // kentongan
  box('plain', 0x111111, 0.03, 0.5, 0.05, mat(pos, 2.1, 1.75, 1.54));
  cyl('plain', 0xc03030, 0.08, 0.08, 0.3, mat(pos, -0.8, 0.76, 0.2), 10); // thermos
  cyl('glass', 0x445566, 0.04, 0.035, 0.1, mat(pos, -0.5, 0.66, 0.3), 8);
  });
  sign(scene, ['POS RONDA'], '#f2e6c8', '#3a2010', 2.0, 0.4, -3, 2.55, -3.92, 0);
  B.put('glow', 0xffe8c0, new THREE.SphereGeometry(0.1, 8, 6), mat(pos, 0, 2.6, 0));
  addLamp(-3, 2.5, -5.0, 0xffc890, 10, 14);
  // progress board
  const board = T.boardCanvas();
  const boardMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.05), new THREE.MeshLambertMaterial({ map: board.texture, emissive: 0x222222, emissiveMap: board.texture }));
  boardMesh.position.set(0.6, 1.55, -3.5); boardMesh.rotation.y = 0.45; scene.add(boardMesh);
  for (const sx of [-0.6, 0.6]) box('wood', 0x5a3a20, 0.08, 1.6, 0.08, mat(null, 0.6 + Math.cos(0.45) * sx, 0.8, -3.52 - Math.sin(0.45) * sx));
  CIRCLES.push({ x: 0.6, z: -3.55, r: 0.75 });

  // ---------- Warung kopi (west side of plaza, facing east) ----------
  const wr = mat(null, -6.7, 0, 2.5, 0, Math.PI / 2);
  RECTS.push({ minX: -8.2, maxX: -5.3, minZ: 0.6, maxZ: 4.4 });
  box('wood', 0x8a7050, 3.6, 2.4, 0.08, mat(wr, 0, 1.2, -1.3));
  for (const sx of [-1.8, 1.8]) box('wood', 0x8a7050, 0.08, 2.4, 2.6, mat(wr, sx, 1.2, 0));
  box('wood', 0x6a5038, 3.6, 1.0, 0.5, mat(wr, 0, 0.5, 1.1));
  box('plain', 0x9aa0a8, 4.0, 0.05, 3.6, mat(wr, 0, 2.55, 0.3, -0.12));
  for (let i = 0; i < 14; i++) box('glow', pick([0xd83030, 0x30a040, 0xe0c020, 0x3060d0, 0xd06020]), 0.18, 0.6, 0.01, mat(wr, -1.4 + i * 0.2, 2.0, 1.3));
  for (let i = 0; i < 8; i++) cyl('glass', 0x8899aa, 0.1, 0.1, 0.25, mat(wr, -1.2 + i * 0.32, 1.13, 1.05), 8);
  sign(scene, ['WARUNG KOPI'], '#1d4f8f', '#f4f0e0', 2.2, 0.45, -5.15, 2.75, 2.5, Math.PI / 2);
  addLamp(-5.6, 2.2, 2.5, 0xd8ffe8, 9, 12);
  for (const [x, z, c] of [[-4.3, 1.6, 0xc02828], [-4.2, 3.2, 0x2848c0], [-3.4, 2.4, 0xc02828]] as [number, number, number][]) { const ry = R(0,6); if (c === 0xc02828) replaceModel(B,models,'plastic_chair',mat(null,x,0,z,0,ry),() => chair(B,x,z,ry,c)); else chair(B,x,z,ry,c); CIRCLES.push({ x, z, r: 0.35 }); }

  // ---------- props ----------
  replaceModel(B,models,'bakso_cart',mat(null,5.4,0,-5.2,0,.3),() => bakso(B,scene,5.4,-5.2,.3)); CIRCLES.push({ x: 5.4, z: -5.2, r: 0.9 });
  let motorIndex = 0;
  const parkedMotor = (x: number, z: number, ry: number) => {
    const transform = mat(null,x,0,z,0,ry,0,.95,1,.94);
    replaceModel(B,models,'scooter',transform,() => motor(B,x,z,ry));
    if (models.scooter && models.scooter.userData.assetVersion !== 3) scooterDetails(B, transform, motorIndex);
    motorIndex++;
  };
  for (const [x, z, a] of [[-7, -1.3, 0.2], [6.4, 5.2, 1.4], [19, -2.4, 0], [22.5, 37.0, 1.7], [-18.8, 52.5, 0.8], [-27.2, 38, 1.5]] as [number, number, number][]) {
    if (inPlaza(x, z, -1.5)) { parkedMotor(x,z,a); CIRCLES.push({ x, z, r: 0.75 }); continue; }
    // on the street: park it along the road edge, parallel to the road, clear of the walls
    const q = projectRoute(x, z);
    const side = (q.tx * (z - q.z) - q.tz * (x - q.x)) >= 0 ? 1 : -1;
    const mx = q.x - q.tz * side * 1.3, mz = q.z + q.tx * side * 1.3;
    const ry = Math.atan2(q.tx,q.tz); parkedMotor(mx,mz,ry); CIRCLES.push({ x: mx, z: mz, r: 0.6 });
  }
  // gapura arches at entrances A and B
  gapura(B, scene, 9.6, 0, Math.PI / 2, 'GANG MAWAR');
  gapura(B, scene, 0, 8.6, 0, 'GANG MELATI');

  // ---------- roadblocks ----------
  for (const [a, b] of SPURS) {
    const len = Math.hypot(b.x - a.x, b.z - a.z); const tx = (b.x - a.x) / len, tz = (b.z - a.z) / len;
    const x = b.x - tx * ROADBLOCK_INSET, z = b.z - tz * ROADBLOCK_INSET;
    const m = mat(null, x, 0, z, 0, Math.atan2(tx, tz));
    for (let i = 0; i < 4; i++) box('glow', i % 2 ? 0x161616 : 0xd8b018, 1.0, 0.25, 0.04, mat(m, -1.5 + i * 1.0, 0.95, 0));
    for (let i = 0; i < 4; i++) box('glow', i % 2 ? 0xd8b018 : 0x161616, 1.0, 0.25, 0.04, mat(m, -1.5 + i * 1.0, 0.55, 0));
    for (const sx of [-1.9, 1.9]) box('plain', 0x8a6a2a, 0.08, 1.2, 0.6, mat(m, sx, 0.6, 0));
    for (const sx of [-1.2, 0.3, 1.4]) B.put('glow', 0xe05010, new THREE.ConeGeometry(0.17, 0.6, 10), mat(m, sx, 0.3, -0.7));
    sign(scene, ['JALAN DITUTUP'], '#d8b018', '#111', 1.6, 0.4, x - tx * 0.05, 1.45, z - tz * 0.05, Math.atan2(tx, tz) + Math.PI);
    box('plaster', 0xbab4a8, 6, 2.6, 0.3, mat(m, 0, 1.3, 2.6));
  }

  // bushes along walls
  for (let i = 0; i < 70; i++) {
    const s = R(0, 186); const p = pointAt(s); const n = p2n(p, Math.random() < 0.5 ? 1 : -1);
    const x = p.x + n.x * (ROAD_HALF + 1.2), z = p.z + n.z * (ROAD_HALF + 1.2);
    if (roadDist(x, z) < ROAD_HALF + 0.9 || inHouse(x, z, 0.9)) continue;
    B.put('leaf', pick([0x23401c, 0x2c4a22, 0x1a3216]), new THREE.IcosahedronGeometry(R(0.35, 0.6), 0), mat(null, x, 0.35, z));
  }

  chair(B, chairA.x, chairA.z, chairA.ry, 0x2a8a4a);
  const living = livingEnabled ? decorateLiving(scene,B,mats,livingHouses,lamps,(x,z)=>roadDist(x,z)>ROAD_HALF+.7 && !inPlaza(x,z,.8) && !zones.some(zn=>Math.hypot(x-zn.x,z-zn.z)<zn.r+1.2)) : undefined;
  B.build(scene);

  // sky: stars + moon
  const starPos: number[] = [];
  for (let i = 0; i < 700; i++) { const a = R(0, 6.28), e = R(0.15, 1.5); starPos.push(Math.cos(a) * Math.cos(e) * 300, Math.sin(e) * 300, Math.sin(a) * Math.cos(e) * 300); }
  const stars = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3)), new THREE.PointsMaterial({ color: 0xaab4cc, size: 1.2, sizeAttenuation: false, fog: false }));
  stars.name = 'stars'; scene.add(stars);
  const moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xc8d4ff, fog: false, depthWrite: false }));
  moon.position.set(-120, 160, -160); moon.scale.setScalar(40); moon.name = 'moon'; scene.add(moon);

  return { tree: treeA, fence: fenceA, window: windowA, chair: chairA, figure: figureA, boardDraw: board.draw, tvPos: { x: tv.cx, z: tv.cz }, lamps, curtainSpots, living };
}

function p2n(p: { tx: number; tz: number }, side: number) { return { x: -p.tz * side, z: p.tx * side }; }

function nearestRoadPoint(x: number, z: number): V2 {
  let best = { x: 0, z: 0 }, bd = 1e9;
  const polys: V2[][] = [ROUTE, ...SPURS.map(s => [s[0], s[1]])];
  for (const poly of polys) for (let i = 0; i < poly.length - 1; i++) {
    const a = poly[i], b = poly[i + 1]; const dx = b.x - a.x, dz = b.z - a.z;
    let t = ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz); t = Math.max(0, Math.min(1, t));
    const cx = a.x + dx * t, cz = a.z + dz * t; const d = Math.hypot(x - cx, z - cz);
    if (d < bd) { bd = d; best = { x: cx, z: cz }; }
  }
  // plaza edge counts as road too
  const px = Math.max(PLAZA.minX, Math.min(PLAZA.maxX, x)), pz = Math.max(PLAZA.minZ, Math.min(PLAZA.maxZ, z));
  if (Math.hypot(x - px, z - pz) < bd) best = { x: px, z: pz };
  return best;
}

function catenary(out: number[], a: THREE.Vector3, b: THREE.Vector3) {
  for (let w = 0; w < 2; w++) {
    const off = (w - 0.5) * 1.0; let prev: number[] | null = null;
    for (let i = 0; i <= 8; i++) {
      const t = i / 8;
      const p = [a.x + (b.x - a.x) * t + off * 0.3, a.y + (b.y - a.y) * t - Math.sin(t * Math.PI) * 0.9, a.z + (b.z - a.z) * t + off * 0.3];
      if (prev) out.push(...prev, ...p);
      prev = p;
    }
  }
}

function sign(scene: THREE.Scene, lines: string[], bg: string, fg: string, w: number, h: number, x: number, y: number, z: number, ry: number) {
  twoSided(scene, new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map: T.signTexture(lines, bg, fg) }), x, y, z, ry);
}

function banana(B: Batcher, x: number, z: number) {
  B.put('wood', 0x6a7a40, new THREE.CylinderGeometry(0.1, 0.16, 2.6, 6), mat(null, x, 1.3, z));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * 6.28 + Math.random();
    B.put('leaf', 0x3a5a22, new THREE.PlaneGeometry(0.5, 2.0), mat(null, x + Math.cos(a) * 0.7, 2.75, z + Math.sin(a) * 0.7, -1.0, -a + Math.PI / 2, 0));
  }
}
function fruitTree(B: Batcher, x: number, z: number, weather = false) {
  B.put('wood', 0x4a3a2a, new THREE.CylinderGeometry(0.15, 0.22, 3.5, 6), mat(null, x, 1.75, z));
  for (let i = 0; i < 3; i++) {
    const radius = R(1.4, 2), cx = x + R(-.8,.8), cy=R(3.6,4.6), cz=z+R(-.8,.8);
    B.put('leaf',0x1e3a1a,new THREE.IcosahedronGeometry(radius*(weather?.70:1),weather?1:0),mat(null,cx,cy,cz));
    if (weather) canopyCards(B,cx,cy,cz,radius,12,i+37);
  }
}
export function chair(B: Batcher, x: number, z: number, ry: number, col: number) {
  const m = mat(null, x, 0, z, 0, ry);
  B.put('plain', col, boxGeo(0.46, 0.05, 0.44), mat(m, 0, 0.44, 0));
  B.put('plain', col, boxGeo(0.46, 0.45, 0.04), mat(m, 0, 0.7, -0.22, -0.12));
  for (const [sx, sz] of [[-0.21, -0.2], [0.21, -0.2], [-0.21, 0.2], [0.21, 0.2]]) B.put('plain', col, boxGeo(0.04, 0.44, 0.04), mat(m, sx, 0.22, sz));
  for (const sx of [-0.25, 0.25]) B.put('plain', col, boxGeo(0.04, 0.04, 0.4), mat(m, sx, 0.62, 0));
}
function motor(B: Batcher, x: number, z: number, ry: number) {
  const m = mat(null, x, 0, z, 0, ry);
  for (const sz of [-0.62, 0.62]) B.put('plain', 0x111111, new THREE.TorusGeometry(0.27, 0.07, 6, 14), mat(m, 0, 0.32, sz, 0, Math.PI / 2));
  const col = pick([0x8a1a1a, 0x1a2a6a, 0x222222, 0xd0d0d0]);
  B.put('plain', col, boxGeo(0.3, 0.35, 1.0), mat(m, 0, 0.6, 0));
  B.put('plain', 0x151515, boxGeo(0.28, 0.1, 0.6), mat(m, 0, 0.82, -0.2));
  B.put('plain', col, boxGeo(0.25, 0.5, 0.15), mat(m, 0, 0.85, 0.5, 0.3));
  B.put('plain', 0x333333, boxGeo(0.7, 0.04, 0.04), mat(m, 0, 1.1, 0.55));
  B.put('glow', 0xddeeff, boxGeo(0.12, 0.08, 0.02), mat(m, 0, 0.95, 0.6));
}
function bakso(B: Batcher, scene: THREE.Scene, x: number, z: number, ry: number) {
  const m = mat(null, x, 0, z, 0, ry);
  B.put('wood', 0x3060a0, boxGeo(1.4, 0.7, 0.7), mat(m, 0, 0.75, 0));
  B.put('glass', 0x99aabb, boxGeo(1.3, 0.5, 0.6), mat(m, 0, 1.35, 0));
  B.put('plain', 0xd0d0d0, new THREE.CylinderGeometry(0.2, 0.2, 0.35, 12), mat(m, 0.4, 1.78, 0));
  for (const sz of [-0.4, 0.4]) B.put('plain', 0x111111, new THREE.TorusGeometry(0.33, 0.04, 6, 16), mat(m, -0.2, 0.35, sz));
  for (const sz of [-0.3, 0.3]) B.put('wood', 0x5a3a20, boxGeo(1.2, 0.05, 0.05), mat(m, 1.2, 0.75, sz));
  twoSided(scene, new THREE.PlaneGeometry(1.2, 0.3), new THREE.MeshLambertMaterial({ map: T.signTexture(['BAKSO'], '#f4f0e8', '#c01818') }), x - Math.sin(ry) * 0.36, 0.8, z - Math.cos(ry) * 0.36, ry);
}
function gapura(B: Batcher, scene: THREE.Scene, x: number, z: number, ry: number, name: string) {
  const m = mat(null, x, 0, z, 0, ry);
  for (const sx of [-2.5, 2.5]) for (let i = 0; i < 6; i++) B.put('plain', i % 2 ? 0xc02020 : 0xeeeeee, boxGeo(0.4, 0.55, 0.4), mat(m, sx, 0.275 + i * 0.55, 0));
  B.put('plain', 0xeeeeee, boxGeo(5.4, 0.3, 0.3), mat(m, 0, 3.4, 0));
  twoSided(scene, new THREE.PlaneGeometry(3.4, 0.6), new THREE.MeshLambertMaterial({ map: T.signTexture([name], '#f0ece0', '#7a1010') }), x, 3.0, z, ry);
}

/** A sign readable from both sides (each face shows the text the right way round). */
function twoSided(scene: THREE.Scene, g: THREE.PlaneGeometry, m: THREE.Material, x: number, y: number, z: number, ry: number) {
  for (const k of [0, Math.PI]) { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.y = ry + k; scene.add(o); }
}
