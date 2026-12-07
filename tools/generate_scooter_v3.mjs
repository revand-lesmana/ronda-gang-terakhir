// Original RONDA asset; run node tools/generate_scooter_v3.mjs from repository root.
import {mkdirSync,writeFileSync} from 'node:fs';
function makeScooter(){
 const parts=[];
 function mesh(name,color,rough,metal,vertices,uv,idx){
  const normals=new Float32Array(vertices.length);
  for(let i=0;i<idx.length;i+=3){const a=idx[i]*3,b=idx[i+1]*3,c=idx[i+2]*3,ux=vertices[b]-vertices[a],uy=vertices[b+1]-vertices[a+1],uz=vertices[b+2]-vertices[a+2],vx=vertices[c]-vertices[a],vy=vertices[c+1]-vertices[a+1],vz=vertices[c+2]-vertices[a+2],nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;for(const j of [a,b,c]){normals[j]+=nx;normals[j+1]+=ny;normals[j+2]+=nz}}
  for(let i=0;i<normals.length;i+=3){const l=Math.hypot(normals[i],normals[i+1],normals[i+2])||1;normals[i]/=l;normals[i+1]/=l;normals[i+2]/=l}
  parts.push({name,color,rough,metal,v:vertices,uv,idx,n: Array.from(normals)});
 }
 const paint=[.12,.24,.30],rubber=[.025,.025,.024],seat=[.045,.037,.03],metal=[.46,.48,.48],dark=[.075,.079,.08],lens=[.78,.70,.48],red=[.58,.035,.025],amber=[.82,.32,.025];
 // Ring loft along z; profiles [z, centerY, radiusX, radiusY]. Smooth normals, split UV seam.
 function loft(name,color,rough,mt,rings,n=16){
  const v=[],u=[],ix=[];
  for(let j=0;j<rings.length;j++){const [z,y,rx,ry]=rings[j];for(let k=0;k<=n;k++){const a=k/n*Math.PI*2;v.push(Math.cos(a)*rx,y+Math.sin(a)*ry,z);u.push(k/n,j/(rings.length-1))}}
  for(let j=0;j<rings.length-1;j++)for(let k=0;k<n;k++){let a=j*(n+1)+k,b=a+n+1;ix.push(a,a+1,b,a+1,b+1,b)}
  mesh(name,color,rough,mt,v,u,ix);
 }
 function ell(name,color,rough,mt,x,y,z,sx,sy,sz,n=12,m=8){
  const v=[],u=[],ix=[];
  for(let j=0;j<=m;j++){let p=Math.PI*j/m;for(let k=0;k<=n;k++){let a=k/n*Math.PI*2;v.push(x+sx*Math.sin(p)*Math.cos(a),y+sy*Math.cos(p),z+sz*Math.sin(p)*Math.sin(a));u.push(k/n,j/m)}}
  for(let j=0;j<m;j++)for(let k=0;k<n;k++){let a=j*(n+1)+k,b=a+n+1;ix.push(a,a+1,b,a+1,b+1,b)}
  mesh(name,color,rough,mt,v,u,ix);
 }
 function rod(name,color,rough,mt,a,b,r,n=10){
  const d=b.map((v,i)=>v-a[i]),l=Math.hypot(...d),w=d.map(v=>v/l),q=Math.abs(w[1])<.85?[0,1,0]:[1,0,0],cross=(x,y)=>[x[1]*y[2]-x[2]*y[1],x[2]*y[0]-x[0]*y[2],x[0]*y[1]-x[1]*y[0]],t=cross(w,q),tl=Math.hypot(...t),e=t.map(x=>x/tl),f=cross(w,e),v=[],uv=[],idx=[];
  for(let j=0;j<=1;j++)for(let k=0;k<=n;k++){const h=k/n*Math.PI*2,p=j?b:a;v.push(...p.map((x,i)=>x+r*(e[i]*Math.cos(h)+f[i]*Math.sin(h))));uv.push(k/n,j)}
  for(let k=0;k<n;k++){let x=k,y=k+n+1;idx.push(x,x+1,y,x+1,y+1,y)}
  mesh(name,color,rough,mt,v,uv,idx);
 }
 function tire(z){const v=[],uv=[],idx=[],n=28,m=10;
  for(let i=0;i<=n;i++)for(let j=0;j<=m;j++){let a=i/n*Math.PI*2,b=j/m*Math.PI*2,rad=.215+.065*Math.cos(b);v.push(.072*Math.sin(b),.28+rad*Math.cos(a),z+rad*Math.sin(a));uv.push(i/n,j/m)}
  for(let i=0;i<n;i++)for(let j=0;j<m;j++){let a=i*(m+1)+j,b=a+m+1;idx.push(a,a+1,b,a+1,b+1,b)}
  mesh("rubber",rubber,.92,0,v,uv,idx);
  for(let s of [-1,1]){rod("metal",metal,.42,.65,[s*.082,.28,z],[s*.055,.28,z],.05);for(let k=0;k<5;k++){let a=k*Math.PI*2/5;rod("metal",metal,.45,.55,[s*.066,.28,z],[s*.066,.28+Math.cos(a)*.18,z+Math.sin(a)*.18],.013,6)}}
 }
 tire(-.57);tire(.62);
 loft("paint",paint,.32,.12,[[-.82,.61,.012,.015],[-.73,.62,.12,.11],[-.48,.64,.18,.15],[-.2,.60,.17,.12],[.05,.49,.10,.08],[.17,.44,.035,.025],[.21,.44,.005,.005]]);
 loft("seat",seat,.88,0,[[-.73,.78,.015,.01],[-.66,.80,.145,.043],[-.37,.81,.175,.052],[-.11,.78,.13,.043],[.02,.76,.055,.026],[.05,.76,.002,.002]]);
 loft("paint",paint,.34,.1,[[.22,.47,.005,.005],[.29,.50,.105,.10],[.43,.68,.14,.24],[.56,.74,.19,.24],[.68,.74,.12,.18],[.76,.73,.008,.008]]);
 loft("rubber",dark,.82,0,[[-.20,.43,.005,.005],[-.14,.42,.18,.035],[.16,.42,.18,.032],[.25,.43,.004,.004]]);
 for(const s of [-1,1]){
  rod("metal",metal,.45,.6,[s*.09,.28,.62],[s*.085,.89,.41],.024);
  rod("metal",dark,.62,.35,[s*.065,.28,-.57],[s*.115,.65,-.31],.035);
  rod("metal",metal,.45,.6,[s*.14,.98,.48],[s*.27,1.12,.43],.010,8);
  ell("metal",dark,.65,.2,s*.29,1.13,.43,.075,.038,.023);
  ell("lens",metal,.18,.45,s*.29,1.13,.411,.066,.032,.008);
  ell("lens",amber,.24,0,s*.153,.82,.58,.034,.023,.026);
  rod("rubber",rubber,.88,0,[s*.19,.98,.48],[s*.29,.98,.48],.022);
 }
 rod("metal",dark,.55,.3,[-.2,.98,.48],[.2,.98,.48],.019);
 ell("paint",paint,.37,.1,0,.96,.48,.18,.085,.10);
 ell("lens",lens,.22,.05,0,.965,.567,.127,.045,.024);
 ell("lens",red,.29,0,0,.67,-.798,.11,.036,.02);
 ell("rubber",dark,.75,.1,0,.38,-.41,.115,.095,.22);
 rod("metal",metal,.43,.55,[.19,.32,-.28],[.19,.34,-.74],.045);
 rod("metal",dark,.7,.2,[-.15,.38,-.03],[-.25,.025,-.19],.014);
 // Merge each material group into a primitive, with real UV and normals.
 const groups=new Map();for(const p of parts){const key=JSON.stringify([p.name,p.color,p.rough,p.metal]);let g=groups.get(key);if(!g){g={...p,v:[],n:[],uv:[],idx:[]};groups.set(key,g)}let start=g.v.length/3;g.v.push(...p.v);g.n.push(...p.n);g.uv.push(...p.uv);g.idx.push(...p.idx.map(i=>i+start))}
 const chunks=[],views=[],acc=[],mats=[],prims=[];let off=0;
 function attr(values,type,components,componentType,target,minmax=false){let ar=componentType===5123?new Uint16Array(values):new Float32Array(values),bytes=new Uint8Array(ar.buffer),pad=(4-bytes.length%4)%4,buf=new Uint8Array(bytes.length+pad);buf.set(bytes);let view=views.length;views.push({buffer:0,byteOffset:off,byteLength:bytes.length,target});off+=buf.length;chunks.push(buf);let a={bufferView:view,componentType,count:values.length/components,type};if(minmax){a.min=Array(components).fill(Infinity);a.max=Array(components).fill(-Infinity);for(let i=0;i<values.length;i++){let k=i%components;a.min[k]=Math.min(a.min[k],values[i]);a.max[k]=Math.max(a.max[k],values[i])}}acc.push(a);return acc.length-1}
 for(const g of groups.values()){let material=mats.length;mats.push({name:g.name,pbrMetallicRoughness:{baseColorFactor:[...g.color,1],roughnessFactor:g.rough,metallicFactor:g.metal},doubleSided:true});let attributes={POSITION:attr(g.v,"VEC3",3,5126,34962,true),NORMAL:attr(g.n,"VEC3",3,5126,34962),TEXCOORD_0:attr(g.uv,"VEC2",2,5126,34962),COLOR_0:attr(Array(g.v.length).fill(1),"VEC3",3,5126,34962)};prims.push({attributes,indices:attr(g.idx,"SCALAR",1,5123,34963),material})}
 const doc={asset:{version:"2.0",generator:"RONDA original parametric mesh v0.7"},scene:0,scenes:[{nodes:[0]}],nodes:[{mesh:0}],meshes:[{name:"Scooter v3",primitives:prims}],materials:mats,accessors:acc,bufferViews:views,buffers:[{byteLength:off}]};
 let str=JSON.stringify(doc);while(str.length%4)str+=" ";const bytes=new Uint8Array(12+8+str.length+8+off),dv=new DataView(bytes.buffer);dv.setUint32(0,0x46546c67,true);dv.setUint32(4,2,true);dv.setUint32(8,bytes.length,true);dv.setUint32(12,str.length,true);dv.setUint32(16,0x4e4f534a,true);for(let i=0;i<str.length;i++)bytes[20+i]=str.charCodeAt(i);let p=20+str.length;dv.setUint32(p,off,true);dv.setUint32(p+4,0x004e4942,true);p+=8;for(const c of chunks){bytes.set(c,p);p+=c.length}
 return {bytes,triangles:[...groups.values()].reduce((s,g)=>s+g.idx.length/3,0),groups:groups.size,vertices:[...groups.values()].reduce((s,g)=>s+g.v.length/3,0)};
}
const a=makeScooter();mkdirSync('assets/models/phase7',{recursive:true});writeFileSync('assets/models/phase7/scooter.glb',a.bytes);console.log(a.triangles,a.vertices,a.groups,a.bytes.length);
