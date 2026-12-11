// The committed GLB is canonical. Math.sin/cos may vary by a few floating point
// units across engines. Compare all geometry/accessors and metadata numerically.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
function load(path){
 const b=readFileSync(path);assert.equal(b.readUInt32LE(0),0x46546c67);assert.equal(b.readUInt32LE(4),2);assert.equal(b.readUInt32LE(8),b.length);
 const n=b.readUInt32LE(12);return {b,g:JSON.parse(b.subarray(20,20+n).toString()),offset:28+n};
}
function compare(a,b,path='root'){
 if(typeof a==='number'){assert.equal(typeof b,'number',path);assert.ok(Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<=1e-6,path+': '+a+' vs '+b);return;}
 if(a&&typeof a==='object'){assert.deepEqual(Object.keys(a),Object.keys(b),path);for(const k of Object.keys(a))compare(a[k],b[k],path+'.'+k);return;}
 assert.equal(a,b,path);
}
const a=load(process.argv[2]),b=load(process.argv[3]);compare(a.g,b.g);
let max=0,count=0;
for(let i=0;i<a.g.accessors.length;i++){
 const x=a.g.accessors[i],y=b.g.accessors[i],n=x.type==='VEC3'?3:x.type==='VEC2'?2:1,size=x.componentType===5123?2:4;
 const pa=a.offset+(a.g.bufferViews[x.bufferView].byteOffset??0)+(x.byteOffset??0),pb=b.offset+(b.g.bufferViews[y.bufferView].byteOffset??0)+(y.byteOffset??0);
 for(let k=0;k<x.count*n;k++){const v=size===2?a.b.readUInt16LE(pa+k*size):a.b.readFloatLE(pa+k*size),z=size===2?b.b.readUInt16LE(pb+k*size):b.b.readFloatLE(pb+k*size);const d=Math.abs(v-z);assert.ok(Number.isFinite(v)&&Number.isFinite(z)&&d<=(size===2?0:1e-5),'accessor '+i+' scalar '+k+': '+v+' vs '+z);max=Math.max(max,d);count++;}
}
console.log('Equivalent GLB: '+count+' scalar values; exact indices and topology; max numeric delta '+max);
