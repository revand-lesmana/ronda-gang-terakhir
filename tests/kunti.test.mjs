import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import * as THREE from 'three';import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';import {KuntiMotion,motionAt,pivotName} from '../src/kuntiMotion.ts';
const buf=readFileSync(new URL('../assets/models/kunti/kunti.glb',import.meta.url));const len=buf.readUInt32LE(12),g=JSON.parse(buf.subarray(20,20+len).toString());
test('Kunti GLB structurally valid, budgeted and named',()=>{
 assert.equal(buf.readUInt32LE(0),0x46546c67);assert.equal(buf.readUInt32LE(4),2);assert.equal(buf.readUInt32LE(8),buf.length);assert.ok(buf.length<=1000000);assert.equal(g.materials.length,3);
 for(const name of ['Standing','Seated']){
 const root=g.nodes.find(n=>n.name===name);assert.ok(root);let tris=0,draws=0;const names=new Set();
 function visit(n){names.add(n.name);if(n.mesh!==undefined)for(const p of g.meshes[n.mesh].primitives){const a=g.accessors[p.attributes.POSITION],nn=g.accessors[p.attributes.NORMAL],uv=g.accessors[p.attributes.TEXCOORD_0],idx=g.accessors[p.indices];assert.equal(a.count,nn.count);assert.equal(a.count,uv.count);assert.ok(a.min.every(Number.isFinite)&&a.max.every(Number.isFinite));const off=28+len+(g.bufferViews[idx.bufferView].byteOffset??0);for(let j=0;j<idx.count;j++)assert.ok(buf.readUInt16LE(off+j*2)<a.count);tris+=idx.count/3;draws++;}for(const i of n.children??[])visit(g.nodes[i]);}
 visit(root);assert.ok(tris<=5000&&tris>=3000,name+' triangles '+tris);assert.ok(draws<=12);for(const part of ['Body','Head','Hair','Cloth','ArmL','ArmR',...(name==='Seated'?['LegL','LegR']:[])])assert.ok(names.has(pivotName(name==='Seated'?'tree':'figure',part)));
 }
});
test('real GLTFLoader parses both poses and rig motion resets',async()=>{
 const gl=await new GLTFLoader().parseAsync(buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.byteLength),'');
 for(const id of ['tree','fence','figure']){
 const rig=gl.scene.getObjectByName(id==='tree'?'Seated':'Standing').clone(true);
 const h=rig.getObjectByName(pivotName(id,'Head'));assert.ok(h);const c=new KuntiMotion(rig,id),before=h.rotation.clone();for(let i=0;i<300;i++)c.update(1/60);
 assert.notEqual(h.rotation.z,before.z);assert.equal(rig.position.x,0);assert.equal(rig.position.z,0);if(id==='tree')assert.equal(rig.position.y,0);else assert.ok(rig.position.y>0&&rig.position.y<=.071);
 c.reset();assert.equal(rig.position.y,0);assert.ok(h.rotation.equals(before));
 }
});
test('motion bounded, deterministic and reduced motion',()=>{
 for(const id of ['tree','fence','figure'])for(let t=0;t<60;t+=.025){const a=motionAt(t,id),b=motionAt(t,id,true);assert.ok(Math.abs(a.headRoll)<.33);assert.ok(a.hover>=0&&a.hover<=.071);assert.equal(a.hover,motionAt(t,id).hover);assert.ok(Math.abs(b.headRoll)<=Math.abs(a.headRoll)+1e-9);if(id==='tree')assert.equal(a.hover,0);}
});
test('animation equivalent across steady frame rates',()=>{
 const a=new THREE.Group(),b=new THREE.Group();const x=new KuntiMotion(a,'figure'),y=new KuntiMotion(b,'figure');for(let i=0;i<150;i++)x.update(1/30);for(let i=0;i<600;i++)y.update(1/120);assert.ok(Math.abs(a.position.y-b.position.y)<1e-8);
});
