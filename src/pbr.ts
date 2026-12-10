import * as THREE from 'three';
import { GROUND } from './textures';
import { ROUTE, SPURS, PLAZA, ROAD_HALF } from './map';
import { applyWallWeather } from './weathering';

export type Quality = 'low' | 'balanced' | 'high';
const ROOT = 'assets/';
const loader = new THREE.TextureLoader();
const SURFACES = {
  plaster: 'ENV-004_plaster_worn', plasterDamp: 'ENV-005_plaster_damp',
  wood: 'ENV-008_wood_aged', woodPainted: 'ENV-009_wood_painted',
  roof: 'ENV-007_roof_terracotta',
} as const;
const GROUND_IDS = ['ENV-001_asphalt_dry', 'ENV-002_asphalt_damp', 'ENV-003_paving'] as const;
export const DECALS = ['DEC-001_cracks', 'DEC-002_moss', 'DEC-003_water_stain', 'DEC-004_rust'] as const;
export const TILE: Record<string, number> = { plaster: 2, plasterDamp: 2, wood: 1.4, woodPainted: 1.4, roof: 2 };
type Maps = { base: THREE.Texture; normal: THREE.Texture; rough: THREE.Texture };
type GroundMaps = Pick<Maps, 'base' | 'rough'>;
const cache = new Map<string, Promise<Maps>>();
const pendingTextures=new Map<string,Promise<THREE.Texture>>();
function load(path: string, color: boolean, repeat = true) {
  const key=path+':'+color+':'+repeat;
  const existing=pendingTextures.get(key);if(existing)return existing;
  const preferWebp=import.meta.env.VITE_LOSSLESS_TEXTURES==='1' && new URLSearchParams(location.search).get('textures')!=='png' && /^decals\/.*\.png$/.test(path);
  const task=preferWebp?loader.loadAsync(ROOT+path.replace(/\.png$/,'.webp')).catch(()=>loader.loadAsync(ROOT+path)):loader.loadAsync(ROOT+path);
  const pending=task.then(t => {
    t.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.wrapS = t.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
    t.anisotropy = 4;
    return t;
  });
  pendingTextures.set(key,pending);
  // Remove on completion: promises only deduplicate overlapping requests.
  const clear=()=>{if(pendingTextures.get(key)===pending)pendingTextures.delete(key);};
  pending.then(clear,clear);
  return pending;
}
function maps(id: string): Promise<Maps> {
  let p = cache.get(id);
  if (!p) {
    p = (async () => {
      const results = await Promise.allSettled([
        load(`materials/${id}/basecolor.webp`, true),
        load(`materials/${id}/normal.png`, false),
        load(`materials/${id}/roughness.png`, false),
      ]);
      if (results.some(r => r.status === 'rejected')) {
        for (const r of results) if (r.status === 'fulfilled') r.value.dispose();
        throw new Error(`Incomplete PBR material: ${id}`);
      }
      const values = results.map(r => (r as PromiseFulfilledResult<THREE.Texture>).value);
      return { base: values[0], normal: values[1], rough: values[2] };
    })();
    cache.set(id, p);
    p.catch(() => { cache.delete(id); });
  }
  return p;
}

// Identical world bounds, road width, paths and plaza as the existing painted ground.
// Red = road coverage, green = plaza coverage. No gameplay geometry or colliders.
export function createGroundMask() {
  const s = 2048;
  const c = document.createElement('canvas'); c.width = c.height = s;
  const g = c.getContext('2d')!;
  const kx = s / (GROUND.maxX - GROUND.minX), kz = s / (GROUND.maxZ - GROUND.minZ);
  const x = (v: number) => (v - GROUND.minX) * kx;
  const z = (v: number) => (v - GROUND.minZ) * kz;
  g.fillStyle = '#000'; g.fillRect(0, 0, s, s);
  g.strokeStyle = '#f00'; g.lineCap = g.lineJoin = 'round'; g.lineWidth = ROAD_HALF * 2 * kx;
  for (const route of [ROUTE, ...SPURS]) {
    g.beginPath(); route.forEach((p, i) => i ? g.lineTo(x(p.x), z(p.z)) : g.moveTo(x(p.x), z(p.z))); g.stroke();
  }
  g.fillStyle = '#0f0';
  g.fillRect(x(PLAZA.minX), z(PLAZA.minZ), (PLAZA.maxX - PLAZA.minX) * kx, (PLAZA.maxZ - PLAZA.minZ) * kz);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4;
  return t;
}

const groundCache=new Map<string,Promise<GroundMaps>>();
function groundMaps(id:string):Promise<GroundMaps>{
  let task=groundCache.get(id);if(!task){task=loadGroundMaps(id);groundCache.set(id,task);task.catch(()=>groundCache.delete(id));}return task;
}
async function loadGroundMaps(id: string): Promise<GroundMaps> {
  const results = await Promise.allSettled([load(`materials/${id}/basecolor.webp`, true), load(`materials/${id}/roughness.png`, false)]);
  if (results.some(r => r.status === 'rejected')) {
    for (const r of results) if (r.status === 'fulfilled') r.value.dispose();
    throw new Error(`Incomplete ground material: ${id}`);
  }
  const values = results.map(r => (r as PromiseFulfilledResult<THREE.Texture>).value);
  return {base:values[0],rough:values[1]};
}

const decalCache=new Map<string,Promise<THREE.Texture>>();
function decalMap(id:string){let task=decalCache.get(id);if(!task){task=load(`decals/${id}.png`,true,false);decalCache.set(id,task);task.catch(()=>decalCache.delete(id));}return task;}
export function prefetchPbr(){
  void Promise.allSettled([...Object.values(SURFACES).map(maps),...GROUND_IDS.map(groundMaps),...DECALS.map(decalMap)]);
}
function groundMaterial(fallback: THREE.MeshPhongMaterial, textures: GroundMaps[], weather: boolean, upgrade: boolean) {
  const [dry, damp, paving] = textures;
  const mask = createGroundMask();
  const m = new THREE.MeshStandardMaterial({map: fallback.map, roughness: .95, metalness: 0});
  // Keep the original ground as base and blend high-frequency tiled surfaces only inside road/plaza.
  // Ground uses color + roughness; normal detail is deferred to a verified shader iteration.
  m.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, {
      rondaMask: {value: mask}, rondaDry: {value: dry.base}, rondaDamp: {value: damp.base}, rondaPaving: {value: paving.base},
      rondaDryR: {value: dry.rough}, rondaDampR: {value: damp.rough}, rondaPavingR: {value: paving.rough},
    });
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
      uniform sampler2D rondaMask, rondaDry, rondaDamp, rondaPaving, rondaDryR, rondaDampR, rondaPavingR;
      float rondaWet(vec2 uv) { return smoothstep(.20,.75,.5+.25*sin(uv.x*47.+uv.y*23.)+.25*sin(uv.y*71.-uv.x*31.)); }
    `).replace('#include <map_fragment>', `#include <map_fragment>
      vec2 rondaUV = vMapUv;
      vec2 rondaMetres = rondaUV * vec2(106.0,106.0);
      vec2 rondaWeights = texture2D(rondaMask, rondaUV).rg;
      float rondaDampWeight = rondaWet(rondaUV);
      ${weather ? `float rondaPatch = smoothstep(.69,.87,.5+.23*sin(rondaMetres.x*1.71+rondaMetres.y*.62)+.18*sin(rondaMetres.y*2.2-rondaMetres.x*.43)+.09*sin(rondaMetres.x*4.1+rondaMetres.y*3.9));
      rondaDampWeight = max(rondaDampWeight*${upgrade ? '.48' : '.72'},rondaPatch*${upgrade ? '.62' : '1.'});` : ''}
      vec3 rondaRoad = mix(texture2D(rondaDry,rondaMetres/2.).rgb, texture2D(rondaDamp,rondaMetres/2.).rgb, rondaDampWeight);
      vec3 rondaPlaza = texture2D(rondaPaving,rondaMetres/1.6).rgb;
      diffuseColor.rgb = mix(diffuseColor.rgb, mix(rondaRoad,rondaRoad*diffuseColor.rgb*4.,${upgrade ? '.06' : '.18'}), rondaWeights.r*.83);
      diffuseColor.rgb = mix(diffuseColor.rgb,rondaPlaza,rondaWeights.g*.83);
      ${weather ? `float rondaMacro = .88+.12*sin(rondaMetres.x*.9+rondaMetres.y*.31)*sin(rondaMetres.y*.73);
      diffuseColor.rgb *= mix(1.,rondaMacro*(1.-${upgrade ? '.065' : '.23'}*rondaPatch),rondaWeights.r);` : ''}
    `).replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      float rondaRoadR = mix(texture2D(rondaDryR,rondaMetres/2.).g, texture2D(rondaDampR,rondaMetres/2.).g,rondaDampWeight);
      roughnessFactor = mix(roughnessFactor,rondaRoadR,rondaWeights.r);
      roughnessFactor = mix(roughnessFactor,texture2D(rondaPavingR,rondaMetres/1.6).g,rondaWeights.g);
      ${weather ? `roughnessFactor = mix(roughnessFactor,.${upgrade ? '34' : '22'},rondaPatch*rondaWeights.r*${upgrade ? '.75' : '.88'});` : ''}
    `);
  };
  m.customProgramCacheKey = () => upgrade ? 'ronda-ground-weather-v07' : weather ? 'ronda-ground-weather-v06' : 'ronda-ground-mask-v02';
  return m;
}

// Swap only materials, not meshes. Low retains baseline; failed loads retain original material.
export class PbrController {
  private quality: Quality = 'low';
  private started = false;
  private slots: { mesh: THREE.Mesh; old: THREE.Material; next?: THREE.Material; decal: boolean }[] = [];
  private failures: string[] = [];
  private pending = 0;
  private ready: Promise<void> = Promise.resolve();
  private shared = new Map<string, Promise<THREE.Material>>();
  constructor(scene: THREE.Scene, private weather = false, private upgrade = false, private optimized = false) {
    scene.traverse(o => {
      if (!(o instanceof THREE.Mesh) || Array.isArray(o.material)) return;
      const key = o.name.replace(/^batch_/, '');
      if (o.name === 'ground' || key in SURFACES || o.name.startsWith('batch_decal_')) {
        this.slots.push({mesh: o, old: o.material, decal: o.name.startsWith('batch_decal_')});
      }
    });
  }
  get status() { return this.pending ? `PBR loading (${this.pending})` : this.failures.length ? `PBR fallback (${this.failures.length})` : this.started ? 'PBR assets ready' : 'PBR standby'; }
  setQuality(q: Quality) {
    this.quality = q;
    if (q !== 'low' && !this.started) {
      this.started = true;
      this.ready = Promise.all(this.slots.map(slot => this.prepare(slot))).then(() => undefined);
    }
    this.apply();
  }
  whenReady(): Promise<void> { return this.ready; }
  private apply() {
    for (const s of this.slots) this.applySlot(s);
  }
  private applySlot(s: typeof this.slots[number]) {
    const enabled=this.quality !== 'low' && !!s.next;
    if(s.decal) s.mesh.visible=enabled;
    const material=enabled?s.next!:s.old;
    if(s.mesh.material!==material) s.mesh.material=material;
  }
  private async prepare(s: typeof this.slots[number]) {
    this.pending++;
    try {
      const key = s.mesh.name.replace(/^batch_/, '');
      if (s.decal) {
        const i = Number(key.slice('decal_'.length));
        let shared=this.shared.get(key);
        if(!shared){shared=decalMap(DECALS[i]).then(map=>new THREE.MeshStandardMaterial({map,transparent:true,alphaTest:.05,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,roughness:.96,metalness:0}));this.shared.set(key,shared);}
        s.next=await shared;
      } else if (s.mesh.name === 'ground') {
        const results = await Promise.allSettled(GROUND_IDS.map(groundMaps));
        if (results.some(r => r.status === 'rejected')) {
          // Successful ground sets are shared cached assets; retain them for retry.
          throw new Error('Incomplete road/plaza texture sets');
        }
        s.next = groundMaterial(s.old as THREE.MeshPhongMaterial, results.map(r => (r as PromiseFulfilledResult<GroundMaps>).value), this.weather, this.upgrade);
      } else {
        let shared = this.shared.get(key);
        if (!shared) {
          shared = (async () => {
            const t = await maps(SURFACES[key as keyof typeof SURFACES]);
            for (const map of [t.base,t.normal,t.rough]) map.repeat.setScalar(1 / TILE[key]);
            const plaster = key === 'plaster' || key === 'plasterDamp';
            const normalStrength = this.weather && plaster ? (this.optimized ? .115 : .21) : .65;
            const material = new THREE.MeshStandardMaterial({map:t.base, normalMap:t.normal, roughnessMap:t.rough, normalScale:new THREE.Vector2(normalStrength,normalStrength), roughness:1, metalness:0, vertexColors:true});
            if (this.weather && plaster) applyWallWeather(material,'plaster');
            return material;
          })();
          this.shared.set(key,shared);
        }
        s.next = await shared;
      }
    } catch (e) { this.failures.push(s.mesh.name); console.warn('[RONDA PBR] using fallback:',s.mesh.name,e); }
    finally { this.pending--; this.applySlot(s); }
  }
}
