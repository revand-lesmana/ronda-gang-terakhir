// Physical topology of the patrol loop. Everything is in metres on the XZ plane.
export interface V2 { x: number; z: number }

export const ROAD_HALF = 2.0;
export const PLAYER_R = 0.35;
export const EYE = 1.62;

// The Pos Ronda plaza. Entrance A is its east mouth, Entrance B its south mouth.
export const PLAZA = { minX: -8, maxX: 8, minZ: -7, maxZ: 7 };

// One continuous, winding loop: leaves the plaza east (A) and returns from the south (B).
export const ROUTE: V2[] = [
  { x: 8, z: 0 },   // Entrance A mouth
  { x: 24, z: 0 },
  { x: 32, z: 6 },
  { x: 34, z: 20 },
  { x: 28, z: 34 },
  { x: 30, z: 48 },
  { x: 18, z: 56 },
  { x: 4, z: 52 },
  { x: -10, z: 58 },
  { x: -22, z: 48 },
  { x: -26, z: 34 },
  { x: -18, z: 24 },
  { x: -10, z: 17 },
  { x: 0, z: 16 },
  { x: 0, z: 7 },   // Entrance B mouth
];

// Roads that lead out of the neighbourhood; each is closed by a roadblock.
export const SPURS: [V2, V2][] = [
  [{ x: 32, z: 6 }, { x: 46, z: 6 }],
  [{ x: 18, z: 56 }, { x: 18, z: 69 }],
  [{ x: -22, z: 48 }, { x: -37, z: 48 }],
  [{ x: 4, z: -7 }, { x: 4, z: -17 }],
];
export const ROADBLOCK_INSET = 3.2; // distance from spur end where the roadblock stands

// Precomputed segment data
export const SEG_LEN: number[] = [];
export const SEG_CUM: number[] = [0];
for (let i = 0; i < ROUTE.length - 1; i++) {
  const a = ROUTE[i], b = ROUTE[i + 1];
  const l = Math.hypot(b.x - a.x, b.z - a.z);
  SEG_LEN.push(l);
  SEG_CUM.push(SEG_CUM[i] + l);
}
export const ROUTE_LEN = SEG_CUM[SEG_CUM.length - 1];

export interface Proj { s: number; dist: number; x: number; z: number; tx: number; tz: number; seg: number }

function segProj(px: number, pz: number, a: V2, b: V2) {
  const dx = b.x - a.x, dz = b.z - a.z;
  const l2 = dx * dx + dz * dz;
  let t = ((px - a.x) * dx + (pz - a.z) * dz) / l2;
  t = Math.max(0, Math.min(1, t));
  const cx = a.x + dx * t, cz = a.z + dz * t;
  return { t, cx, cz, d: Math.hypot(px - cx, pz - cz) };
}

export function projectRoute(px: number, pz: number): Proj {
  let best: Proj = { s: 0, dist: 1e9, x: 0, z: 0, tx: 1, tz: 0, seg: 0 };
  for (let i = 0; i < ROUTE.length - 1; i++) {
    const a = ROUTE[i], b = ROUTE[i + 1];
    const r = segProj(px, pz, a, b);
    if (r.d < best.dist - 1e-6) {
      const l = SEG_LEN[i];
      best = { s: SEG_CUM[i] + r.t * l, dist: r.d, x: r.cx, z: r.cz, tx: (b.x - a.x) / l, tz: (b.z - a.z) / l, seg: i };
    }
  }
  return best;
}

export function spurDist(px: number, pz: number): number {
  let d = 1e9;
  for (const [a, b] of SPURS) d = Math.min(d, segProj(px, pz, a, b).d);
  return d;
}

export function inPlaza(px: number, pz: number, margin = 0): boolean {
  return px >= PLAZA.minX - margin && px <= PLAZA.maxX + margin && pz >= PLAZA.minZ - margin && pz <= PLAZA.maxZ + margin;
}

/** Distance from a point to the nearest drivable/walkable surface centreline (route+spurs), and plaza. */
export function roadDist(px: number, pz: number): number {
  return Math.min(projectRoute(px, pz).dist, spurDist(px, pz));
}

/** Position and tangent at arc length s along the loop. */
export function pointAt(s: number): { x: number; z: number; tx: number; tz: number } {
  s = Math.max(0, Math.min(ROUTE_LEN, s));
  let i = 0;
  while (i < SEG_LEN.length - 1 && SEG_CUM[i + 1] < s) i++;
  const a = ROUTE[i], b = ROUTE[i + 1];
  const t = (s - SEG_CUM[i]) / SEG_LEN[i];
  const l = SEG_LEN[i];
  return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, tx: (b.x - a.x) / l, tz: (b.z - a.z) / l };
}

// ---- obstacles (props standing on walkable ground) ----
export interface Circle { x: number; z: number; r: number; on?: boolean }
export interface Rect { minX: number; maxX: number; minZ: number; maxZ: number }
export const CIRCLES: Circle[] = [];
export const RECTS: Rect[] = [];
// Spur ends are sealed: no walking past a roadblock.
export const SPUR_CAPS: Circle[] = [];

export type Region = 'plaza' | 'route' | 'spur';

export function regionOf(px: number, pz: number): Region {
  if (inPlaza(px, pz)) return 'plaza';
  const r = projectRoute(px, pz).dist;
  const s = spurDist(px, pz);
  return s + 0.01 < r ? 'spur' : 'route';
}

export function walkable(px: number, pz: number, ignore?: Circle): boolean {
  const lim = ROAD_HALF - PLAYER_R;
  let ok = inPlaza(px, pz, -PLAYER_R);
  if (!ok) ok = projectRoute(px, pz).dist < lim;
  if (!ok) {
    for (const [a, b] of SPURS) {
      const r = segProj(px, pz, a, b);
      // block at the roadblock: the walkable spur stops before its end
      const len = Math.hypot(b.x - a.x, b.z - a.z);
      if (r.d < lim && r.t * len < len - ROADBLOCK_INSET - 0.6) { ok = true; break; }
    }
  }
  if (!ok) return false;
  for (const c of CIRCLES) if (c !== ignore && c.on !== false && Math.hypot(px - c.x, pz - c.z) < c.r + PLAYER_R) return false;
  for (const q of RECTS) if (px > q.minX - PLAYER_R && px < q.maxX + PLAYER_R && pz > q.minZ - PLAYER_R && pz < q.maxZ + PLAYER_R) return false;
  return true;
}
