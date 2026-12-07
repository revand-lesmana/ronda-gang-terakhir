import * as THREE from 'three';
import { Batcher, mat } from './batch';

// Private deterministic random stream: do not consume the world's Math.random sequence.
function rng(seed: number) {
  let n=seed>>>0;
  return ()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;};
}
function makeCanvas(w:number,h:number) {
  const c=document.createElement('canvas'); c.width=w;c.height=h;
  return {c,g:c.getContext('2d')!};
}
function canvasTex(c:HTMLCanvasElement, repeat=false) {
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;
  if(repeat)t.wrapS=t.wrapT=THREE.RepeatWrapping;
  t.anisotropy=4;return t;
}
/** World-space tint for baked static geometry. No extra texture fetch or mesh. */
export function applyWallWeather(material:THREE.MeshPhongMaterial|THREE.MeshStandardMaterial,kind:'plaster'|'brick') {
  material.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 rondaWeatherPos;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nrondaWeatherPos = position;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 rondaWeatherPos;')
      .replace('#include <map_fragment>',`#include <map_fragment>
      vec3 wp = rondaWeatherPos;
      float macro = .5+.24*sin(wp.x*.78+wp.z*.31)+.17*sin(wp.z*1.24-wp.x*.47+wp.y*.6);
      float streak = smoothstep(.25,.87,.5+.25*sin(wp.x*11.8+wp.z*9.3)+.25*sin(wp.z*19.5-wp.x*16.3+wp.y*.45));
      float damp = (1.-smoothstep(.08,.92+macro*.35,wp.y))*smoothstep(.16,.72,macro);
      float drips = streak*(.28+.72*macro)*smoothstep(.2,1.5,wp.y)*(1.-smoothstep(2.3,3.3,wp.y));
      diffuseColor.rgb *= (.82+.23*macro)*(1.-.17*drips);
      diffuseColor.rgb = mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.45,.66,.37),damp*.56);
      ${kind==='brick'?'diffuseColor.rgb = mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(.299,.587,.114))),.13);':''}
      `);
  };
  material.customProgramCacheKey=()=> 'ronda-wall-weather-v06-'+kind;
}
/** Seamless 4x4 running-bond brick tile. More natural joints, muted brick colors. */
export function weatheredBrick() {
  const S=512,{c,g}=makeCanvas(S,S),rand=rng(61001);
  g.fillStyle='#7e776b';g.fillRect(0,0,S,S);
  const w=128,h=32;
  for(let row=0;row<16;row++)for(let col=0;col<4;col++){
    const x=col*w+(row%2)*w/2,y=row*h;
    const tone=rand(),r=Math.round(95+45*tone),gr=Math.round(51+24*tone),b=Math.round(37+18*tone);
    const jitter=rand()*2;
    for(const offset of [-S,0,S]){
      const xx=x+offset;
      g.fillStyle='rgba(35,29,25,.6)';g.fillRect(xx+1,y+1,w-2,h-2);
      const shade=g.createLinearGradient(0,y,0,y+h);
      shade.addColorStop(0,`rgb(${r+12},${gr+9},${b+7})`);
      shade.addColorStop(.22,`rgb(${r},${gr},${b})`);
      shade.addColorStop(1,`rgb(${r-9},${gr-5},${b-4})`);
      g.fillStyle=shade;g.fillRect(xx+2+jitter,y+2,w-5-jitter,h-5);
    }
  }
  const im=g.getImageData(0,0,S,S);
  for(let i=0;i<im.data.length;i+=4){const d=(rand()-.5)*15;for(let k=0;k<3;k++)im.data[i+k]+=d;}
  g.putImageData(im,0,0);return canvasTex(c,true);
}
/** Alpha-cutout leaf clusters, shared texture. No transparent sorting. */
export function foliageTexture() {
  const {c,g}=makeCanvas(256,256),rand=rng(61002);
  for(let i=0;i<88;i++){
    const a=rand()*Math.PI*2,r=Math.sqrt(rand())*104,x=128+Math.cos(a)*r,y=128+Math.sin(a)*r;
    g.save();g.translate(x,y);g.rotate(rand()*Math.PI*2);
    const len=15+rand()*22,wide=len*(.32+rand()*.2);
    g.fillStyle=['#557b37','#74934c','#3c622c','#64863e','#8c9c57'][Math.floor(rand()*5)];
    g.beginPath();g.moveTo(-len/2,0);g.quadraticCurveTo(0,-wide,len/2,0);g.quadraticCurveTo(0,wide,-len/2,0);g.fill();
    g.strokeStyle='rgba(190,207,134,.40)';g.lineWidth=1;g.beginPath();g.moveTo(-len*.4,0);g.lineTo(len*.4,0);g.stroke();g.restore();
  }
  return canvasTex(c);
}
export function canopyCards(B:Batcher,x:number,y:number,z:number,r:number,count:number,salt:number){
  const rand=rng((Math.round(x*131+z*73+y*53)+salt*7919)>>>0);
  for(let i=0;i<count;i++){
    const a=rand()*Math.PI*2, lift=(rand()-.5)*1.25, rr=r*(.61+rand()*.38);
    const px=x+Math.cos(a)*rr,pz=z+Math.sin(a)*rr,py=y+lift*r;
    const size=r*(.68+rand()*.39);
    B.put('foliage',0xb8c3a3,new THREE.PlaneGeometry(size,size*.84),mat(null,px,py,pz,(rand()-.5)*1.8,a+Math.PI*.5,(rand()-.5)*1.3));
  }
}
/** Static cloud texture, one sky dome; no per-frame procedural fragment noise. */
export function createWeatherSky(scene:THREE.Scene){
  const W=512,H=256,{c,g}=makeCanvas(W,H),im=g.createImageData(W,H),rand=rng(61003);
  const phases=Array.from({length:6},()=>rand()*Math.PI*2);
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    const a=x/W*Math.PI*2,v=y/H;
    const band=Math.max(0,Math.sin(v*Math.PI));
    const n=.5+.22*Math.sin(a*3+v*12+phases[0])+.15*Math.sin(a*7-v*23+phases[1])+.08*Math.sin(a*13+v*37+phases[2])+.04*Math.sin(a*29-v*53+phases[3]);
    const cloud=Math.max(0,Math.min(1,(n-.42)*2.1))*band;
    const horizon=Math.exp(-Math.abs(v-.5)*7),i=(y*W+x)*4;
    im.data[i]=Math.round(9+13*horizon+13*cloud);
    im.data[i+1]=Math.round(15+17*horizon+15*cloud);
    im.data[i+2]=Math.round(27+22*horizon+19*cloud);
    im.data[i+3]=255;
  }
  g.putImageData(im,0,0);
  const material=new THREE.MeshBasicMaterial({map:canvasTex(c),side:THREE.BackSide,depthWrite:false,transparent:true,fog:false,toneMapped:false});
  const dome=new THREE.Mesh(new THREE.SphereGeometry(180,32,16),material);
  dome.name='weather_sky';dome.renderOrder=-100;dome.frustumCulled=false;scene.add(dome);
  return { follow(p:THREE.Vector3){dome.position.copy(p);},setDawn(k:number){material.opacity=1-k;dome.visible=k<.999;} };
}
