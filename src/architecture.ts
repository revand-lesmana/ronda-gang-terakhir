import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Batcher, boxGeo, mat } from './batch';
import type { Quality } from './pbr';

function bevel(w:number,h:number,d:number,r:number) {
  const g=new RoundedBoxGeometry(w,h,d,1,Math.min(r,w*.24,h*.24,d*.24));
  const uv=g.getAttribute('uv'), pos=g.getAttribute('position'), n=g.getAttribute('normal');
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i),nx=Math.abs(n.getX(i)),ny=Math.abs(n.getY(i)),nz=Math.abs(n.getZ(i));
    if(ny>=nx&&ny>=nz)uv.setXY(i,x+w/2,z+d/2);
    else if(nx>=nz)uv.setXY(i,z+d/2,y+h/2);
    else uv.setXY(i,x+w/2,y+h/2);
  }
  return g;
}
/** Reusable cap, post and plinth modules. Main wall and collision silhouette retained. */
export function wallDetails(B:Batcher,base:THREE.Matrix4,len:number,h:number,nx:number,nz:number,x:number,z:number){
  B.put('archTrim',0x817b70,bevel(len,.11,.29,.022),mat(base,0,h+.04,0));
  const side=new THREE.Vector3(nx,0,nz).transformDirection(base.clone().invert()).z>=0?1:-1;
  // Pilasters face the property; roadward protrusion remains within existing setback.
  const end=-len/2+.13;
  B.put('plaster',0xa7a396,bevel(.23,h,.27,.018),mat(base,end,h/2,side*.025));
  B.put('archTrim',0x766f63,bevel(.29,.10,.32,.015),mat(base,end,h+.04,side*.025));
  B.put('plasterDamp',0x89857a,boxGeo(len,.14,.035),mat(base,0,.085,-side*.105),false,true);
  if(Math.abs(Math.round(x*31+z*13))%3===0) B.put('archTrim',0x8b8270,boxGeo(.22,.05,.025),mat(base,end,h*.72,-side*.14),false,true);
}
/** Ordinary house only: preserve feature house/anomaly windows and curtains. */
export function houseDetails(B:Batcher,base:THREE.Matrix4,w:number,h:number,d:number,doorX:number,style:number){
  const z=d/2;
  const trim=style%2?0xa19b89:0x757d73;
  const put=(key:string,c:number,ww:number,hh:number,dd:number,x:number,y:number,zz:number,detail=false)=>B.put(key,c,detail?boxGeo(ww,hh,dd):bevel(ww,hh,dd,.014),mat(base,x,y,zz),false,detail);
  for(const side of [-1,1]){
    const wx=doorX+side*Math.min(w*.3,1.8);
    put('archTrim',trim,1.28,.10,.20,wx,.97,z+.10);
    put('archTrim',trim,1.29,.10,.19,wx,2.24,z+.10);
    for(const s of [-1,1])put('wood',0x625343,.075,1.19,.11,wx+s*.56,1.6,z+.09,true);
    put('archTrim',0x888276,.12,2.40,.12,side*(w/2-.14),1.23,z+.10,true);
  }
  put('wood',0x695649,1.04,.10,.12,doorX,2.06,z+.10);
  put('archTrim',0x8d8a7d,w+.15,.11,.12,0,2.39,z+1.58);
  const side=style%2?1:-1;
  put('archTrim',0x777f7a,.075,2.34,.075,side*(w/2-.24),1.23,z+1.58,true);
  put('archTrim',0x77746b,.24,.29,.105,side*(w/2-.40),1.62,z+.10,true);
  put('plain',0x333b3b,.15,.12,.025,side*(w/2-.40),1.66,z+.166,true);
}
/** Gutter profile is raised above existing terrain, not a hole cut in the ground. */
export function roadsideDrain(B:Batcher,base:THREE.Matrix4,len:number,style:number){
  const l=len*.92;
  B.put('drain',0x555650,boxGeo(l,.018,.20),mat(base,0,.011,0));
  for(const side of [-1,1]) B.put('drain',0x8a8477,boxGeo(l,.065,.045),mat(base,0,.035,side*.103));
  if(style%4===0){
    for(let i=-2;i<=2;i++)B.put('archTrim',0x8d897d,boxGeo(l/5-.012,.045,.25),mat(base,i*l/5,.065,0),false,true);
  }
}
/** Only optional detail batches fade by switching visibility; major objects never disappear. */
export class DetailLOD {
  private entries:THREE.Mesh[]=[];
  private last=-Infinity;
  visible=0;
  get total(){return this.entries.length;}
  constructor(scene:THREE.Scene,private enabled:boolean){
    scene.traverse(o=>{if(o instanceof THREE.Mesh&&o.userData.lodDetail&&o.geometry.boundingBox)this.entries.push(o);});
    this.visible=this.entries.length;
  }
  update(position:THREE.Vector3,quality:Quality,now:number){
    if(!this.enabled||now-this.last<180)return;
    this.last=now; const limit=quality==='low'?12:quality==='balanced'?20:28;
    this.visible=0;
    for(const mesh of this.entries){
      const distance=mesh.geometry.boundingBox!.distanceToPoint(position);
      mesh.visible=distance <= limit+(mesh.visible?2:-2);
      if(mesh.visible)this.visible++;
    }
  }
}
/** Continuous cross-section mesh, not overlapping spheres; keeps existing leg and head pivots. */
export function catTorso(){
  const rings=[[-.23,.205,.022,.04],[-.18,.205,.072,.078],[-.10,.215,.086,.094],[0,.211,.076,.087],[.09,.225,.080,.087],[.15,.24,.070,.076],[.205,.254,.044,.052],[.23,.26,.012,.025]];
  const n=20,pos:number[]=[],uv:number[]=[],idx:number[]=[];
  for(let j=0;j<rings.length;j++){const [z,y,rx,ry]=rings[j];for(let k=0;k<=n;k++){const angle=k/n*Math.PI*2;pos.push(Math.cos(angle)*rx,y+Math.sin(angle)*ry,z);uv.push(k/n,j/(rings.length-1));}}
  for(let j=0;j<rings.length-1;j++)for(let k=0;k<n;k++){const i=j*(n+1)+k,t=i+n+1;idx.push(i,i+1,t,i+1,t+1,t);}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();return g;
}
export function catCoatTexture(coat:string|null){
  const c=document.createElement('canvas');c.width=256;c.height=256;const g=c.getContext('2d')!;
  const black=coat==='black',gray=coat==='gray';g.fillStyle=black?'#303136':gray?'#8f8b83':'#ba733a';g.fillRect(0,0,256,256);
  if(!black){
    g.strokeStyle=gray?'#595650':'#754620';g.lineWidth=8;
    for(let j=0;j<7;j++){const y=18+j*35;g.beginPath();g.moveTo(0,y);g.bezierCurveTo(55,y+18,80,y-13,128,y+5);g.bezierCurveTo(173,y-13,206,y+18,256,y);g.stroke();}
  }
  let seed=701;for(let i=0;i<4500;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;const x=seed%256;seed=(Math.imul(seed,1664525)+1013904223)>>>0;const y=seed%256;g.fillStyle=i%2?'rgba(240,220,190,.10)':'rgba(15,12,10,.10)';g.fillRect(x,y,1,3);}
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=THREE.RepeatWrapping;return t;
}
