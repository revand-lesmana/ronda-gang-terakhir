import test from 'node:test';import assert from 'node:assert/strict';
import {hotspotFrames,HOTSPOT_METRES} from '../src/performanceLogic.ts';
test('hotspot windows use route distance and retain per-frame evidence',()=>{
 const samples=[{ms:100,calls:183,triangles:194130,routeM:83.92,cpuMs:98,rafMs:100,trace:{newMeshes:['batch_plain#1'],newMaterials:[],programDelta:1}},{ms:16.7,calls:160,triangles:140000,routeM:84.2,cpuMs:3},{ms:20,calls:100,triangles:100000,routeM:90}];
 const r=hotspotFrames(samples);assert.equal(r.length,HOTSPOT_METRES.length);assert.equal(r[2].frames,2);assert.equal(r[2].maxMs,100);assert.equal(r[2].maxCpuMs,98);assert.equal(r[2].programChanges,1);assert.equal(r[0].frames,0);
});
