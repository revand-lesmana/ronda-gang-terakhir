// Original deterministic asset recipe; no external models, textures or motion.
import {mkdirSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
function generateKunti(){
 const g={asset:{version:"2.0",generator:"RONDA original procedural Kunti v1"},scene:0,scenes:[{nodes:[]}],nodes:[],meshes:[],materials:[
 {name:"WornIvory",pbrMetallicRoughness:{baseColorFactor:[1,1,1,1],roughnessFactor:.96,metallicFactor:0},emissiveFactor:[.018,.018,.015]},
 {name:"AshenSkin",pbrMetallicRoughness:{baseColorFactor:[1,1,1,1],roughnessFactor:.84,metallicFactor:0},emissiveFactor:[.007,.009,.006]},
 {name:"BlackHair",doubleSided:true,pbrMetallicRoughness:{baseColorFactor:[1,1,1,1],roughnessFactor:.79,metallicFactor:0}}],accessors:[],bufferViews:[],buffers:[]};
 const bytes=[],stats={};let tris=0,draws=0,prefix="";
 const node=(name,translation=[0,0,0],parent=null)=>{const i=g.nodes.length;g.nodes.push({name,translation,children:[]});if(parent===null)g.scenes[0].nodes.push(i);else g.nodes[parent].children.push(i);return i};
 const align=()=>{while(bytes.length%4)bytes.push(0)};
 function acc(arr,type,kind,target,bounds=false){align();const offset=bytes.length;const buf=new ArrayBuffer(arr.length*(kind===5123?2:4)),v=new DataView(buf);arr.forEach((x,i)=>kind===5123?v.setUint16(i*2,x,true):v.setFloat32(i*4,x,true));for(const x of new Uint8Array(buf))bytes.push(x);const bi=g.bufferViews.length;g.bufferViews.push({buffer:0,byteOffset:offset,byteLength:buf.byteLength,target});const n=type==="SCALAR"?1:type==="VEC2"?2:3;const a={bufferView:bi,componentType:kind,count:arr.length/n,type};if(bounds){a.min=Array(n).fill(Infinity);a.max=Array(n).fill(-Infinity);arr.forEach((x,i)=>{a.min[i%n]=Math.min(a.min[i%n],Math.fround(x));a.max[i%n]=Math.max(a.max[i%n],Math.fround(x))})}g.accessors.push(a);return g.accessors.length-1}
 function surf(profile,segments,mat,o={}){
  const pos=[],uv=[],col=[],ix=[],norm=[];const start=o.start??0,end=o.end??Math.PI*2,full=Math.abs(end-start-2*Math.PI)<1e-6,palette=[[.68,.65,.56],[.42,.48,.40],[.023,.020,.018]][mat];
  profile.forEach(([y,rx,rz,zc=0],j)=>{for(let k=0;k<=segments;k++){const t=start+(end-start)*k/segments,f=1+(o.fold??0)*(Math.sin(7*t+.6*y)+.35*Math.sin(13*t-2*y)),yy=y+(o.hem??0)*Math.sin(5*t+.5)*(1-j/(profile.length-1))**3;pos.push(Math.sin(t)*rx*f+(o.x??0),yy,Math.cos(t)*rz*f+zc);uv.push(k/segments,j/(profile.length-1));const noise=.88+.095*Math.sin(11*t+7*y)+.045*Math.sin(23*t-19*y);for(const c of palette)col.push(Math.max(0,Math.min(1,c*noise*(mat===0?.8+.2*j/(profile.length-1):1))))}});
  for(let j=0;j<profile.length-1;j++)for(let k=0;k<segments;k++){const a=j*(segments+1)+k,b=a+1,c=a+segments+1,d=c+1;ix.push(a,b,c,b,d,c)}
  for(let i=0;i<pos.length;i++)norm.push(0);
  for(let i=0;i<ix.length;i+=3){const a=ix[i]*3,b=ix[i+1]*3,c=ix[i+2]*3,u=[pos[b]-pos[a],pos[b+1]-pos[a+1],pos[b+2]-pos[a+2]],v=[pos[c]-pos[a],pos[c+1]-pos[a+1],pos[c+2]-pos[a+2]],n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];for(const q of [a,b,c])for(let j=0;j<3;j++)norm[q+j]+=n[j]}
  if(full)for(let j=0;j<profile.length;j++){const a=j*(segments+1)*3,b=a+segments*3;for(let k=0;k<3;k++){const s=norm[a+k]+norm[b+k];norm[a+k]=norm[b+k]=s}}
  for(let i=0;i<norm.length;i+=3){const l=Math.hypot(norm[i],norm[i+1],norm[i+2])||1;norm[i]/=l;norm[i+1]/=l;norm[i+2]/=l}
  return {pos,uv,col,ix,norm,mat};
 }
 function ell(cx,cy,cz,rx,ry,rz,mat,rings=8,segments=12){const p=[];for(let j=0;j<=rings;j++){const t=-Math.PI/2+Math.PI*j/rings,r=Math.max(.003,Math.cos(t));p.push([cy+ry*Math.sin(t),rx*r,rz*r,cz])}return surf(p,segments,mat,{x:cx})}
 function attach(parent,name,...parts){const groups=new Map();for(const s of parts){if(!groups.has(s.mat))groups.set(s.mat,{pos:[],uv:[],col:[],ix:[],norm:[],mat:s.mat});const t=groups.get(s.mat),offset=t.pos.length/3;for(const k of ["pos","uv","col","norm"])t[k].push(...s[k]);t.ix.push(...s.ix.map(i=>i+offset))}
  const primitives=[];for(const s of groups.values()){tris+=s.ix.length/3;draws++;primitives.push({attributes:{POSITION:acc(s.pos,"VEC3",5126,34962,true),NORMAL:acc(s.norm,"VEC3",5126,34962),COLOR_0:acc(s.col,"VEC3",5126,34962),TEXCOORD_0:acc(s.uv,"VEC2",5126,34962)},indices:acc(s.ix,"SCALAR",5123,34963),material:s.mat})}
  const n=node(prefix+name,[0,0,0],parent);g.nodes[n].mesh=g.meshes.length;g.meshes.push({name:prefix+name,primitives});}
 function pose(seated){
  prefix=seated?"T_":"S_";tris=draws=0;const root=node(seated?"Seated":"Standing"),body=node(prefix+"Body",[0,seated?.08:1.02,0],root);
  const torso=[[-.13,.185,.13,0],[-.06,.167,.12,0],[.08,.137,.10,0],[.19,.153,.116,.009],[.31,.18,.12,.004],[.40,.205,.104,0],[.46,.11,.08,0],[.49,.055,.05,0]];
  attach(body,"Bodice",surf(torso,22,0,{fold:.035}));
  const skirt=node(prefix+"Cloth",[0,seated?0:.93,seated?.17:0],root),pr=[];
  for(let j=0;j<=10;j++){const t=j/10;pr.push([seated?-.79+.9*t:-.92+1.03*t,(seated?.31:.34)*(1-t)+.17*t,(seated?.17:.26)*(1-t)+.125*t,seated?.18*(1-t):0])}
  attach(skirt,"FoldedGown",surf(pr,28,0,{fold:.085,hem:.035}),seated?ell(0,.045,.09,.20,.115,.26,0,6,16):ell(0,.02,0,.177,.065,.133,0,5,16));
  const head=node(prefix+"Head",[0,seated?.50:.50,.015],body);
  attach(head,"Face",ell(0,.13,.007,.102,.137,.096,1,12,20),ell(0,.008,0,.053,.067,.051,1,6,10),ell(0,.11,.091,.019,.035,.023,1,5,8));
  const hair=node(prefix+"Hair",[0,.12,0],head),cap=[],hp=[],fringe=[];
  for(let j=0;j<=7;j++){const a=-.20+Math.PI*.56*j/7;cap.push([.11*Math.sin(a),Math.max(.004,.118*Math.cos(a)),Math.max(.004,.109*Math.cos(a)),0])}
  for(let j=0;j<=11;j++){const t=j/11;hp.push([-.79+.84*t,.205*(1-t)+.117*t,.14*(1-t)+.108*t,-.028*(1-t)])}
  for(let j=0;j<=8;j++){const t=j/8;fringe.push([-.55+.62*t,.175*(1-t)+.116*t,.118*(1-t)+.11*t,.012])}
  attach(hair,"HairCurtains",surf(cap,20,2),surf(hp,22,2,{start:1,end:5.28,fold:.06,hem:.035}),surf(fringe,10,2,{start:.10,end:1.62,fold:.06,hem:.038}),surf(fringe,10,2,{start:-1.65,end:-.13,fold:.045,hem:.025}));
  for(const side of [-1,1]){
   const arm=node(prefix+(side<0?"ArmL":"ArmR"),[side*.19,.35,.015],body);g.nodes[arm].rotation=[0,0,Math.sin(side*.13/2),Math.cos(.13/2)];
   attach(arm,side<0?"SleeveL":"SleeveR",surf([[-.39,.046,.041,0],[-.34,.05,.047,0],[-.25,.059,.05,0],[-.14,.064,.059,0],[-.04,.072,.062,0],[.05,.057,.05,0]],12,0,{fold:.045}));
   attach(arm,side<0?"HandL":"HandR",ell(0,-.43,.009,.031,.075,.025,1,7,10),ell(side*.025,-.419,.024,.012,.034,.014,1,4,8));
   if(seated){const leg=node(prefix+(side<0?"LegL":"LegR"),[side*.09,-.56,.35],root);attach(leg,side<0?"AnkleL":"AnkleR",ell(0,-.16,0,.038,.14,.038,1,6,12),ell(0,-.28,.035,.045,.047,.095,1,6,12));}
  }
  stats[seated?"seated":"standing"]={triangles:tris,draws};
 }
 pose(false);pose(true);align();g.buffers.push({byteLength:bytes.length});
 // Leaf children arrays are omitted for schema compliance.
 for(const n of g.nodes)if(!n.children.length)delete n.children;
 const json=Array.from(JSON.stringify(g),c=>c.charCodeAt(0));while(json.length%4)json.push(32);
 const out=new Uint8Array(28+json.length+bytes.length),v=new DataView(out.buffer);v.setUint32(0,0x46546c67,true);v.setUint32(4,2,true);v.setUint32(8,out.length,true);v.setUint32(12,json.length,true);v.setUint32(16,0x4e4f534a,true);out.set(json,20);v.setUint32(20+json.length,bytes.length,true);v.setUint32(24+json.length,0x004e4942,true);out.set(bytes,28+json.length);return {out,stats};
}
const {out,stats}=generateKunti();
const dest=new URL('../assets/models/kunti/kunti.glb',import.meta.url);
mkdirSync(fileURLToPath(new URL('.',dest)),{recursive:true});
writeFileSync(dest,out);
console.log(JSON.stringify({bytes:out.length,...stats}));
