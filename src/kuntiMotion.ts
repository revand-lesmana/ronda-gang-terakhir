import * as THREE from 'three';
export type KuntiVariant='tree'|'fence'|'figure';
export const KUNTI_IDS:readonly KuntiVariant[]=['tree','fence','figure'];
export function isKunti(id:string|null):id is KuntiVariant{return id==='tree'||id==='fence'||id==='figure';}
export function motionAt(t:number,id:KuntiVariant,reduced=false){
 const phase=id==='tree'?0:id==='fence'?1.35:2.5,k=reduced?.35:1,x=t+phase;
 const cycle=x%11,tilt=cycle<4?0:cycle<6?Math.min(1,(cycle-4)/.8)*.23:cycle<6.13?(.23-(cycle-6)/.13*.50):cycle<7.2?-.27:cycle<8.7?-.27*(1-(cycle-7.2)/1.5):0;
 const yaw=cycle<6?0:cycle<6.13?-.15*(cycle-6)/.13:cycle<7.2?-.15:cycle<8.7?-.15*(1-(cycle-7.2)/1.5):0;
 return {hover:id==='tree'?0:(.045+.025*Math.sin(x*1.35))*k,sway:Math.sin(x*.87)*.035*k,
 headRoll:(Math.sin(x*.65)*.04+tilt)*k,headYaw:(yaw+Math.sin(x*.48)*.05)*k,
 hair:Math.sin(x*1.47-.6)*.042*k,cloth:Math.sin(x*1.1-1)*.023*k,
 armL:Math.sin(x*1.2)*.035*k,armR:Math.sin(x*.92+1.3)*.035*k,legL:Math.sin(x*1.3)*.08*k,legR:Math.sin(x*1.12+1.7)*.07*k};
}
const PARTS=['Body','Head','Hair','Cloth','ArmL','ArmR','LegL','LegR'] as const;
export function pivotName(id:KuntiVariant,name:string){return (id==='tree'?'T_':'S_')+name;}
export class KuntiMotion {
 private t=0;
 private parts:Partial<Record<typeof PARTS[number],THREE.Object3D>>={};
 private original=new Map<THREE.Object3D,{position:THREE.Vector3;rotation:THREE.Euler}>();
 private rig:THREE.Object3D;
 private variant:KuntiVariant;
 private reduced:boolean;
 constructor(rig:THREE.Object3D,variant:KuntiVariant,reduced=false){
  this.rig=rig;this.variant=variant;this.reduced=reduced;
  for(const name of PARTS){const p=rig.getObjectByName(pivotName(variant,name));if(p){this.parts[name]=p;this.original.set(p,{position:p.position.clone(),rotation:p.rotation.clone()});}}
  this.original.set(rig,{position:rig.position.clone(),rotation:rig.rotation.clone()});
 }
 reset(){this.t=0;for(const [o,b] of this.original){o.position.copy(b.position);o.rotation.copy(b.rotation);}}
 update(dt:number){
  if(!Number.isFinite(dt)||dt<=0)return;
  this.t+=Math.min(dt,.1);const v=motionAt(this.t,this.variant,this.reduced);
  this.rig.position.y=this.original.get(this.rig)!.position.y+v.hover;
  const rotate=(name:typeof PARTS[number],axis:'x'|'y'|'z',angle:number)=>{const p=this.parts[name];if(p)p.rotation[axis]=this.original.get(p)!.rotation[axis]+angle;};
  rotate('Body','z',v.sway);rotate('Head','z',v.headRoll);rotate('Head','y',v.headYaw);
  rotate('Hair','z',v.hair);rotate('Cloth','z',v.cloth);rotate('ArmL','x',v.armL);rotate('ArmR','x',v.armR);rotate('LegL','x',v.legL);rotate('LegR','x',v.legR);
 }
}
