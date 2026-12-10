import * as THREE from 'three';
import { Batcher, boxGeo, mat } from './batch';
import { roadDist } from './map';
import { particleBudget, type AudioAnchor } from './livingLogic';
import type { Quality } from './pbr';
export type LivingHouse={base:THREE.Matrix4;w:number;d:number;h:number;doorX:number;style:number;occupied:boolean};
type Cloth={matrix:THREE.Matrix4;color:number};
type Safe=(x:number,z:number)=>boolean;
function at(h:LivingHouse,x:number,y:number,z:number){return new THREE.Vector3(x,y,z).applyMatrix4(h.base);}
function box(B:Batcher,key:string,c:number,base:THREE.Matrix4,w:number,h:number,d:number,x:number,y:number,z:number,rz=0){
  B.put(key,c,boxGeo(w,h,d),mat(base,x,y,z,0,0,rz),false,true);
}
function rod(B:Batcher,key:string,color:number,base:THREE.Matrix4,a:THREE.Vector3,b:THREE.Vector3,r:number){
  const v=b.clone().sub(a),q=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),v.clone().normalize());
  B.put(key,color,new THREE.CylinderGeometry(r,r,v.length(),6),base.clone().multiply(new THREE.Matrix4().compose(a.clone().addScaledVector(v,.5),q,new THREE.Vector3(1,1,1))),false,true);
}
function signAtlas(){
  const c=document.createElement('canvas');c.width=512;c.height=256;const g=c.getContext('2d')!;
  const labels=[['RT 03 / RW 02','JAGA KEBERSIHAN'],['PENGUMUMAN','KERJA BAKTI'],['GANG MAWAR','PELAN-PELAN'],['WARGA RT 03','TAMU WAJIB LAPOR'],['NO. 12','RT 03'],['NO. 18','RT 03'],['NO. 24','RT 03'],['NO. 31','RT 03']];
  for(let i=0;i<8;i++){
    const x=(i%4)*128,y=Math.floor(i/4)*128;g.fillStyle=i<4?'#b8ad8e':'#40515a';g.fillRect(x,y,128,128);
    g.strokeStyle=i<4?'#72674f':'#b2b4a5';g.lineWidth=3;g.strokeRect(x+6,y+6,116,116);
    g.fillStyle=i<4?'#342d24':'#d6d6bf';g.textAlign='center';g.font='bold 11px sans-serif';g.fillText(labels[i][0],x+64,y+47);
    g.font='10px sans-serif';g.fillText(labels[i][1],x+64,y+70);
    for(let j=0;j<36;j++){const px=(j*41+i*17)%116,py=(j*67+i*23)%116;g.fillStyle='rgba(58,45,31,.14)';g.fillRect(x+6+px,y+6+py,2+j%5,1+j%3);}
  }
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=2;return t;
}
function sign(B:Batcher,h:LivingHouse,index:number,x:number,y:number,w:number,height:number){
  const geo=new THREE.PlaneGeometry(w,height),uv=geo.getAttribute('uv');
  for(let i=0;i<uv.count;i++)uv.setXY(i,((index%4)+.025+uv.getX(i)*.95)/4,(1-Math.floor(index/4)+.025+uv.getY(i)*.95)/2);
  B.put('storySign',0xffffff,geo,mat(h.base,x,y,h.d/2+.115),false,true);
}
/** Small original bicycle mesh assembled into the existing static detail batches. */
function bicycle(B:Batcher,base:THREE.Matrix4){
  const v=(x:number,y:number,z=0)=>new THREE.Vector3(x,y,z), frame=0x48645c;
  for(const x of [-.46,.46]){
    B.put('archTrim',0x242625,new THREE.TorusGeometry(.31,.033,5,18),mat(base,x,.34,0),false,true);
    B.put('archTrim',0x9c9b8d,new THREE.TorusGeometry(.28,.009,4,16),mat(base,x,.34,0),false,true);
    for(let k=0;k<6;k++){const a=k*Math.PI/3;rod(B,'archTrim',0xaaa89c,base,v(x,.34),v(x+.27*Math.cos(a),.34+.27*Math.sin(a)),.004);}
  }
  for(const [a,b] of [[v(-.46,.34),v(-.12,.73)],[v(-.46,.34),v(.02,.33)],[v(.02,.33),v(-.12,.73)],[v(-.12,.73),v(.30,.76)],[v(.30,.76),v(.02,.33)],[v(.30,.76),v(.46,.34)],[v(.30,.76),v(.35,.99)],[v(-.12,.73),v(-.15,.84)]]) rod(B,'archTrim',frame,base,a,b,.019);
  rod(B,'archTrim',0x777a73,base,v(.35,.99,-.18),v(.35,.99,.18),.016);
  box(B,'archTrim',0x2b2826,base,.20,.045,.13,-.16,.85,0);
  B.put('archTrim',0x555752,new THREE.CylinderGeometry(.075,.075,.025,10),mat(base,.02,.33,.02,Math.PI/2),false,true);
}
function utility(B:Batcher,h:LivingHouse,side:number){
  const x=side*(h.w/2-.55),z=h.d/2+.12;
  box(B,'archTrim',0x78766b,h.base,.27,.20,.13,x,2.15,z);
  box(B,'plain',0x31383a,h.base,.18,.09,.025,x,2.17,z+.075);
  rod(B,'archTrim',0x343533,h.base,new THREE.Vector3(x,2.25,z),new THREE.Vector3(x,h.h-.06,z),.012);
  rod(B,'archTrim',0x343533,h.base,new THREE.Vector3(x,h.h-.06,z),new THREE.Vector3(side*(h.w/2-.1),h.h-.06,z),.012);
}
function household(B:Batcher,h:LivingHouse,x:number,z:number,kind:number){
  const base=mat(h.base,x,.16,z);
  if(kind===0){ // leaning broom and woven head
    rod(B,'wood',0x846744,base,new THREE.Vector3(0,.08,0),new THREE.Vector3(.13,.98,0),.018);
    box(B,'archTrim',0x8b7246,base,.17,.18,.045,0,.09,0,-.13);
  } else {
    box(B,'archTrim',0x877458,base,.31,.24,.29,0,.12,0);
    box(B,'archTrim',0xa28b64,base,.31,.025,.055,0,.245,0);
    box(B,'archTrim',0x75604b,base,.23,.16,.23,.13,.32,0,.06);
  }
}
export class LivingEnvironment {
  readonly sources:AudioAnchor[];
  private cloth:THREE.InstancedMesh;
  private grass:THREE.InstancedMesh;
  private particles:THREE.Points<THREE.BufferGeometry,THREE.PointsMaterial>;
  private time=0;private sample=0;private quality:Quality='balanced';
  private wind={value:0};
  private reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  private lampPoints:THREE.Vector3[];
  private particleCount=0;
  constructor(scene:THREE.Scene,cloth:Cloth[],grass:THREE.Matrix4[],sources:AudioAnchor[],lamps:THREE.PointLight[]){
    this.sources=sources;this.lampPoints=lamps.filter(l=>l.position.y>3&&!l.userData.flicker).map(l=>l.position.clone());
    const cg=new THREE.PlaneGeometry(1,1,4,6);cg.translate(0,-.5,0);
    const cm=new THREE.MeshLambertMaterial({side:THREE.DoubleSide});
    cm.onBeforeCompile=s=>{s.uniforms.rondaWind=this.wind;s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nuniform float rondaWind;').replace('#include <begin_vertex>',`#include <begin_vertex>
      #ifdef USE_INSTANCING
      float phase=instanceMatrix[3].x*.7+instanceMatrix[3].z*.3;
      transformed.z += (-position.y)*(.045*sin(rondaWind*1.7+phase+position.y*4.)+.018*sin(rondaWind*3.1+position.x*6.));
      #endif`);};
    cm.customProgramCacheKey=()=> 'ronda-cloth-wind-v08';
    this.cloth=new THREE.InstancedMesh(cg,cm,cloth.length);this.cloth.name='living_laundry';
    cloth.forEach((c,i)=>{this.cloth.setMatrixAt(i,c.matrix);this.cloth.setColorAt(i,new THREE.Color(c.color));});
    this.cloth.computeBoundingSphere();if(this.cloth.boundingSphere)this.cloth.boundingSphere.radius+=.2;scene.add(this.cloth);
    const blade=new THREE.BufferGeometry();
    blade.setAttribute('position',new THREE.Float32BufferAttribute([-.08,0,0,.08,0,0,.025,.27,.03,0,0,-.08,0,0,.08,-.02,.22,.02],3));blade.computeVertexNormals();
    this.grass=new THREE.InstancedMesh(blade,new THREE.MeshLambertMaterial({color:0x566843,side:THREE.DoubleSide}),grass.length);this.grass.name='living_grass';
    grass.forEach((m,i)=>{this.grass.setMatrixAt(i,m);this.grass.setColorAt(i,new THREE.Color([0xb2bb94,0x899d76,0x657c53][i%3]));});this.grass.computeBoundingSphere();scene.add(this.grass);
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(new Float32Array(24*3),3).setUsage(THREE.DynamicDrawUsage));
    const colors=new Float32Array(24*3);for(let i=0;i<24;i++){const c=new THREE.Color(i<12?0xb7a17a:0x6b583a);colors.set([c.r,c.g,c.b],i*3);}g.setAttribute('color',new THREE.BufferAttribute(colors,3));
    const c=document.createElement('canvas');c.width=c.height=16;const ctx=c.getContext('2d')!;ctx.fillStyle='#fff';ctx.beginPath();ctx.ellipse(8,8,5,2.4,.4,0,Math.PI*2);ctx.fill();const tex=new THREE.CanvasTexture(c);
    this.particles=new THREE.Points(g,new THREE.PointsMaterial({map:tex,size:.07,alphaTest:.4,vertexColors:true,depthWrite:true}));this.particles.name='living_particles';this.particles.frustumCulled=false;this.particles.visible=false;scene.add(this.particles);
    this.setQuality('balanced');
  }
  setQuality(q:Quality){this.quality=q;this.grass.visible=q!=='low';this.cloth.visible=true;this.particleCount=this.reduced?0:particleBudget(q);this.particles.geometry.setDrawRange(0,this.particleCount);if(!this.particleCount)this.particles.visible=false;}
  update(dt:number,pos:THREE.Vector3,dawn:number){
    this.time+=dt;this.wind.value=this.reduced?0:this.time;
    if(!this.particleCount||dawn>.7){this.particles.visible=false;return;}
    this.sample+=dt;if(this.sample<.08)return;this.sample=0;
    let lamp:THREE.Vector3|undefined,best=15;for(const l of this.lampPoints){const d=Math.hypot(l.x-pos.x,l.z-pos.z);if(d<best){best=d;lamp=l;}}
    if(!lamp){this.particles.visible=false;return;}
    this.particles.visible=true;const p=this.particles.geometry.getAttribute('position');
    for(let i=0;i<this.particleCount;i++){const a=this.time*(.55+i*.037)+i*2.39996;
      if(i<12)p.setXYZ(i,lamp.x+Math.sin(a)*(.35+i*.046),lamp.y-.18+Math.sin(a*1.7+i)*.31,lamp.z+Math.cos(a*.86)*.56);
      else p.setXYZ(i,lamp.x+Math.sin(a*.31+i)*2.4,.045+Math.abs(Math.sin(a*.7))*.19,lamp.z+Math.cos(a*.39)*2.2);
    }p.needsUpdate=true;
  }
  stats(){return `${this.cloth.count} cloth / ${this.grass.visible?this.grass.count:0} grass / ${this.particles.visible?this.particleCount:0} particles`;}
}
/** Adds only ordinary-house props; no new lights, no colliders, no world RNG. */
export function decorateLiving(scene:THREE.Scene,B:Batcher,mats:Record<string,THREE.Material>,houses:LivingHouse[],lamps:THREE.PointLight[],safe:Safe){
  const cloth:Cloth[]=[],grass:THREE.Matrix4[]=[],sources:AudioAnchor[]=[];
  mats.storySign=new THREE.MeshLambertMaterial({map:signAtlas(),vertexColors:true,side:THREE.DoubleSide});
  const chosen=houses.map(h=>({h,p:at(h,0,0,h.d/2+.7)})).filter(({p})=>safe(p.x,p.z)).sort((a,b)=>roadDist(a.p.x,a.p.z)-roadDist(b.p.x,b.p.z)).slice(0,22);
  for(let i=0;i<chosen.length;i++){
    const {h,p}=chosen[i],z=h.d/2,side=h.style%2?1:-1,x=side*(h.w/2-.62);
    if(h.occupied)sources.push({x:p.x,z:p.z});
    sign(B,h,4+i%4,h.doorX,2.28,.23,.21);
    if(i%4===0)sign(B,h,Math.floor(i/4)%4,-side*(h.w/2-.48),1.83,.43,.53);
    utility(B,h,-side);
    if(h.occupied){
      box(B,'archTrim',0x49433a,h.base,.16,.12,.13,h.doorX,2.35,z+.10);
      box(B,'plain',0xd0aa72,h.base,.10,.065,.055,h.doorX,2.30,z+.185);
    }
    // Opposite the existing porch prop. Check endpoints of every larger item.
    const other=side*(h.w/2-.78),bikeX=side*(h.w/2-1.04),pz=z+.80;
    const ok=(xx:number,zz:number)=>{const v=at(h,xx,0,zz);return safe(v.x,v.z);};
    if(i%3===0&&cloth.length<18&&ok(other-.65,pz)&&ok(other+.65,pz)){
      rod(B,'archTrim',0x575953,h.base,new THREE.Vector3(other-.65,1.88,pz),new THREE.Vector3(other+.65,1.88,pz),.009);
      for(let k=0;k<3;k++){
        const width=k===1?.40:.32,height=k===1?.73:.52;
        cloth.push({matrix:mat(h.base,other+(k-1)*.43,1.86,pz,0,0,0,width,height,1),color:[0x8f796a,0x677d87,0xb5b19c,0x675d74][(i+k)%4]});
      }
      for(const s of [-1,1])rod(B,'archTrim',0x7c7d70,h.base,new THREE.Vector3(other+s*.65,.17,pz),new THREE.Vector3(other+s*.65,1.88,pz),.018);
    } else if(i%5===1&&ok(bikeX-.82,pz)&&ok(bikeX+.82,pz)&&Math.abs(bikeX)+.82<h.w/2){
      bicycle(B,mat(h.base,bikeX,.16,pz,0,.12));
    } else if(ok(other,pz)) household(B,h,other,pz,i%2);
    for(let j=0;j<6;j++){
      const xx=x+(j%3-1)*.13,zz=z+1.62+(j%2)*.10;
      if(ok(xx,zz))grass.push(mat(h.base,xx,.008,zz,0,(i+j)*2.39996,0,.65+j%3*.15,.7+j%2*.35,1));
    }
  }
  return new LivingEnvironment(scene,cloth,grass,sources,lamps);
}
