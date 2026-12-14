import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { WorldRefs, Anchor } from './world';
import { silhouetteTexture } from './textures';
import { CIRCLES, Circle, walkable } from './map';
import { KuntiMotion, KUNTI_IDS, isKunti, pivotName, type KuntiVariant } from './kuntiMotion';

export type AnomalyId = 'tree' | 'fence' | 'pocong' | 'figure' | 'window' | 'chair';
export const ANOMALY_IDS: AnomalyId[] = ['tree', 'fence', 'pocong', 'figure', 'window', 'chair'];

const white = () => new THREE.MeshLambertMaterial({ color: 0xe8e6de, emissive: 0x2a2a28 });
const skin = () => new THREE.MeshLambertMaterial({ color: 0xa8a49a, emissive: 0x141412 });
const hairM = () => new THREE.MeshLambertMaterial({ color: 0x050505, side: THREE.DoubleSide });

function mesh(g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); return o;
}

/** Kuntilanak: white dress, long black hair over the face. Faces +Z. */
export function kuntilanak(sitting: boolean): THREE.Group {
  const g = new THREE.Group();
  const W = white(), S = skin(), H = hairM();
  if (!sitting) {
    g.add(mesh(new THREE.CylinderGeometry(0.17, 0.4, 1.3, 12), W, 0, 0.65, 0));
    g.add(mesh(new THREE.CylinderGeometry(0.15, 0.17, 0.25, 10), W, 0, 1.38, 0));
    for (const sx of [-1, 1]) g.add(mesh(new THREE.CylinderGeometry(0.035, 0.03, 0.62, 6), S, sx * 0.21, 1.15, 0.02, 0, 0, sx * 0.12));
    g.add(mesh(new THREE.SphereGeometry(0.11, 12, 10), S, 0, 1.62, 0));
    g.add(mesh(new THREE.CylinderGeometry(0.12, 0.2, 1.05, 12, 1, true), H, 0, 1.22, 0.01));
    g.add(mesh(new THREE.SphereGeometry(0.125, 12, 8, 0, 6.3, 0, 1.7), H, 0, 1.63, 0));
  } else {
    // seated: thighs forward, dress hanging down over the branch
    g.add(mesh(new THREE.CylinderGeometry(0.15, 0.2, 0.55, 12), W, 0, 0.3, 0));
    g.add(mesh(new THREE.BoxGeometry(0.36, 0.14, 0.45), W, 0, 0.05, 0.2));
    g.add(mesh(new THREE.CylinderGeometry(0.2, 0.3, 0.8, 12, 1, true), W, 0, -0.38, 0.38));
    for (const sx of [-0.08, 0.08]) g.add(mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.2, 6), S, sx, -0.85, 0.4));
    for (const sx of [-1, 1]) g.add(mesh(new THREE.CylinderGeometry(0.035, 0.03, 0.5, 6), S, sx * 0.19, 0.3, 0.12, 0.5, 0, sx * 0.1));
    g.add(mesh(new THREE.SphereGeometry(0.11, 12, 10), S, 0, 0.7, 0.02));
    g.add(mesh(new THREE.CylinderGeometry(0.12, 0.2, 1.0, 12, 1, true), H, 0, 0.3, 0.04, 0.08));
    g.add(mesh(new THREE.SphereGeometry(0.125, 12, 8, 0, 6.3, 0, 1.7), H, 0, 0.71, 0.02));
  }
  return g;
}

function pocongFallback(): THREE.Group {
  const g = new THREE.Group(); const W = white();
  g.add(mesh(new THREE.CapsuleGeometry(0.24, 1.2, 6, 12), W, 0, 0.85, 0));
  g.add(mesh(new THREE.SphereGeometry(0.08, 8, 6), W, 0, 1.75, 0));
  g.add(mesh(new THREE.SphereGeometry(0.12, 10, 8, 0, 3.2), new THREE.MeshLambertMaterial({ color: 0x3a3832 }), 0, 1.5, 0.15, 0, -1.57, 0));
  return g;
}

function oldMan(): THREE.Group {
  const g = new THREE.Group(); const S = skin();
  const shirt = new THREE.MeshLambertMaterial({ color: 0xd8d4c8, emissive: 0x111111 });
  const sarong = new THREE.MeshLambertMaterial({ color: 0x3a3048 });
  g.add(mesh(new THREE.BoxGeometry(0.36, 0.5, 0.22), shirt, 0, 0.75, -0.08, 0.2));
  g.add(mesh(new THREE.BoxGeometry(0.36, 0.14, 0.45), sarong, 0, 0.5, 0.1));
  g.add(mesh(new THREE.BoxGeometry(0.34, 0.45, 0.14), sarong, 0, 0.23, 0.3));
  g.add(mesh(new THREE.SphereGeometry(0.1, 10, 8), S, 0, 1.1, 0.03));
  g.add(mesh(new THREE.CylinderGeometry(0.095, 0.1, 0.09, 12), new THREE.MeshLambertMaterial({ color: 0x0a0a0a }), 0, 1.19, 0.02));
  for (const sx of [-1, 1]) g.add(mesh(new THREE.CylinderGeometry(0.035, 0.03, 0.45, 6), S, sx * 0.2, 0.72, 0.08, 0.9, 0, 0));
  g.rotation.x = 0.08;
  return g;
}

export class Anomalies {
  private roots = {} as Record<AnomalyId, THREE.Object3D>;
  private colliders: Partial<Record<AnomalyId, Circle>> = {};
  private motions:Partial<Record<KuntiVariant,KuntiMotion>>={};
  readonly kuntiReady:Promise<void>;
  private classicParts:Partial<Record<KuntiVariant,THREE.Object3D[]>>={};
  private newParts:Partial<Record<KuntiVariant,THREE.Object3D>>={};
  inspectionClassic=false;
  kuntiStatus:'classic'|'pending'|'ready'|'fallback'='classic';
  pocongSpawned = false;
  active: AnomalyId | null = null;

  constructor(private scene: THREE.Scene, refs: WorldRefs, useKunti=true, reduced=false, private inspection=false) {
    const place = (o: THREE.Object3D, a: Anchor) => { o.position.set(a.x, a.y, a.z); o.rotation.y = a.ry; scene.add(o); o.visible = false; return o; };
    this.roots.tree = place(kuntilanak(true), refs.tree);
    this.roots.fence = place(kuntilanak(false), refs.fence);
    this.roots.figure = place(kuntilanak(false), refs.figure);
    this.kuntiReady=useKunti?this.loadKunti(reduced):Promise.resolve();
    this.colliders.figure = { x: refs.figure.x, z: refs.figure.z, r: 0.4, on: false };
    const sil = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.62), new THREE.MeshBasicMaterial({ map: silhouetteTexture(), transparent: true, depthWrite: false }));
    sil.position.y = -0.2;
    const sg = new THREE.Group(); sg.add(sil);
    this.roots.window = place(sg, refs.window);
    this.roots.chair = place(oldMan(), { ...refs.chair, y: 0 });
    const pc = new THREE.Group(); pc.add(pocongFallback());
    this.roots.pocong = pc; scene.add(pc); pc.visible = false;
    this.colliders.pocong = { x: 0, z: 0, r: 0.4, on: false };
    for (const c of Object.values(this.colliders)) CIRCLES.push(c!);
    new GLTFLoader().load('assets/props/misc/pocong.glb', (gl) => {
      const m = gl.scene;
      const bb = new THREE.Box3().setFromObject(m); const sz = bb.getSize(new THREE.Vector3());
      // ~1.75 m tall, and never wider than a person even if the model is oddly proportioned
      m.scale.setScalar(Math.min(1.75 / sz.y, 0.8 / Math.max(sz.x, sz.z)));
      const c = new THREE.Box3().setFromObject(m).getCenter(new THREE.Vector3());
      m.position.x -= c.x; m.position.z -= c.z;
      const bb2 = new THREE.Box3().setFromObject(m);
      m.position.y -= bb2.min.y;
      m.traverse((o) => { const me = o as THREE.Mesh; if (me.isMesh) { const mm = me.material as THREE.MeshStandardMaterial; mm.emissive = new THREE.Color(0x1c1c1a); } });
      pc.clear(); pc.add(m);
    }, undefined, () => {});
  }

  private async loadKunti(reduced:boolean){
    this.kuntiStatus='pending';let timeout:ReturnType<typeof setTimeout>|undefined;
    try{
      const gl=await Promise.race([new GLTFLoader().loadAsync('assets/models/kunti/kunti.glb'),new Promise<never>((_,reject)=>{timeout=setTimeout(()=>reject(new Error('Kunti load timeout')),4000);})]);
      const standing=gl.scene.getObjectByName('Standing'),seated=gl.scene.getObjectByName('Seated');
      if(!standing||!seated)throw new Error('Kunti rig missing');
      const staged=KUNTI_IDS.map(id=>{const rig=(id==='tree'?seated:standing).clone(true);
        for(const name of ['Body','Head','Hair','Cloth','ArmL','ArmR',...(id==='tree'?['LegL','LegR']:[])])if(!rig.getObjectByName(pivotName(id,name)))throw new Error('Kunti missing pivot '+name);
        return {id,rig,motion:new KuntiMotion(rig,id,reduced)};
      });
      for(const {id,rig,motion} of staged){if(this.inspection){this.classicParts[id]=[...this.roots[id].children];this.newParts[id]=rig;}this.roots[id].clear();this.roots[id].add(rig);this.motions[id]=motion;}
      this.kuntiStatus='ready';
    }catch(e){this.kuntiStatus='fallback';console.warn('[RONDA Kunti fallback]',e);}
    finally{if(timeout!==undefined)clearTimeout(timeout);}
  }
  update(dt:number){const id=this.active;if(isKunti(id)&&this.roots[id].visible&&!this.inspectionClassic)this.motions[id]?.update(dt);}
  resetInspectionMotion(){if(this.inspection&&isKunti(this.active))this.motions[this.active]?.reset();}
  setInspectionClassic(classic:boolean){
    if(!this.inspection||this.kuntiStatus!=='ready'||this.inspectionClassic===classic)return;
    for(const id of KUNTI_IDS){this.motions[id]?.reset();this.roots[id].clear();if(classic)this.roots[id].add(...this.classicParts[id]!);else this.roots[id].add(this.newParts[id]!);}
    this.inspectionClassic=classic;
  }
  /** Prepare first-use Kunti resources; restore every visibility flag synchronously. */
  warmKunti(render:()=>void){
    if(this.kuntiStatus!=='ready')return;
    const roots=KUNTI_IDS.map(id=>this.roots[id]),flags=roots.map(r=>r.visible),meshes:THREE.Mesh[]=[];
    try{roots.forEach(r=>{r.visible=true;r.traverse(o=>{if(o instanceof THREE.Mesh&&o.frustumCulled){meshes.push(o);o.frustumCulled=false;}});});render();}
    finally{roots.forEach((r,i)=>r.visible=flags[i]);meshes.forEach(o=>o.frustumCulled=true);}
  }
  /** chair figure must sit on the chair: the chair itself is part of the world. */
  reset() {
    for (const id of ANOMALY_IDS) this.roots[id].visible = false;
    for(const id of KUNTI_IDS)this.motions[id]?.reset();
    for (const c of Object.values(this.colliders)) c!.on = false;
    this.pocongSpawned = false;
    this.active = null;
  }

  activate(id: AnomalyId | null) {
    this.reset();
    this.active = id;
    if (!id || id === 'pocong') return; // the follower waits for its activation checkpoint
    this.roots[id].visible = true;
    const c = this.colliders[id]; if (c) c.on = true;
  }

  canPlacePocong(x:number,z:number){return walkable(x,z,this.colliders.pocong);}

  /** Keep visual position and collision together. Call only while the stalker is moving. */
  movePocong(x:number,z:number,faceX:number,faceZ:number){
    if(!this.pocongSpawned||this.active!=='pocong')return;
    const p=this.roots.pocong;p.position.set(x,0,z);p.rotation.y=Math.atan2(faceX-x,faceZ-z);
    this.colliders.pocong!.x=x;this.colliders.pocong!.z=z;
  }

  spawnPocong(x: number, z: number, faceX: number, faceZ: number) {
    const p = this.roots.pocong;
    p.position.set(x, 0, z);
    p.rotation.y = Math.atan2(faceX - x, faceZ - z);
    p.visible = true;
    this.colliders.pocong!.x = x; this.colliders.pocong!.z = z; this.colliders.pocong!.on = true;
    this.pocongSpawned = true;
  }

  isVisible(id: AnomalyId) { return this.roots[id].visible; }
  visibleCount() { return ANOMALY_IDS.filter((i) => this.roots[i].visible).length; }
}
