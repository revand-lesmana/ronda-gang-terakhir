import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
test('original scooter GLB includes valid PBR, normals and UV',()=>{
 const b=readFileSync(new URL('../assets/models/phase7/scooter.glb',import.meta.url));
 assert.equal(b.readUInt32LE(0),0x46546c67);assert.equal(b.readUInt32LE(4),2);assert.equal(b.readUInt32LE(8),b.length);
 const len=b.readUInt32LE(12);assert.equal(b.readUInt32LE(16),0x4e4f534a);const g=JSON.parse(b.subarray(20,20+len).toString());
 const start=28+len;assert.equal(b.readUInt32LE(24+len),0x004e4942);assert.equal(b.readUInt32LE(20+len),b.length-start);
 let tris=0;for(const p of g.meshes[0].primitives){const a=g.accessors[p.attributes.POSITION],n=g.accessors[p.attributes.NORMAL],u=g.accessors[p.attributes.TEXCOORD_0],i=g.accessors[p.indices],view=g.bufferViews[i.bufferView];assert.equal(a.count,n.count);assert.equal(a.count,u.count);assert.equal(i.count%3,0);assert.ok(a.min.every(Number.isFinite)&&a.max.every(Number.isFinite));for(let j=0;j<i.count;j++)assert.ok(b.readUInt16LE(start+view.byteOffset+j*2)<a.count);tris+=i.count/3;}
 assert.equal(tris,4180);assert.ok(g.materials.some(m=>m.name==='paint')&&g.materials.some(m=>m.name==='rubber')&&g.materials.every(m=>m.pbrMetallicRoughness));
});
