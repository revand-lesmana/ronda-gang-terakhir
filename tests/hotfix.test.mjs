import test from 'node:test';import assert from 'node:assert/strict';
import {detailCellSize,shadowInterval,segmentFrames} from '../src/performanceLogic.ts';
test('batch and shadow parameters are restricted to safe values',()=>{
 assert.equal(detailCellSize(null,true),24);assert.equal(detailCellSize(null,false),16);assert.equal(detailCellSize('32',true),32);assert.equal(detailCellSize('999',true),24);
 assert.equal(shadowInterval(null),0);assert.equal(shadowInterval('30'),1000/30);assert.equal(shadowInterval('0'),0);
});
test('per-segment profiling keeps frame intervals, CPU and optional GPU samples',()=>{
 const a=segmentFrames([{ms:20,calls:100,triangles:1000,atMs:0,cpuMs:8,gpuMs:12,shadowRefresh:true},{ms:30,calls:120,triangles:1200,atMs:4999,cpuMs:10},{ms:50,calls:140,triangles:1400,atMs:5000,cpuMs:9}]);
 assert.equal(a.length,2);assert.equal(a[0].averageFps,40);assert.equal(a[0].cpuTotal,18);assert.equal(a[0].gpuMean,12);assert.equal(a[0].shadowUpdates,1);assert.equal(a[1].gpuMean,null);assert.equal(a[1].maxMs,50);
});
