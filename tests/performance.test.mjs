import test from 'node:test';
import assert from 'node:assert/strict';
import {benchmarkRatio,benchmarkQuality,summarizeFrames} from '../src/performanceLogic.ts';
import {AdaptiveResolution,renderBounds} from '../src/adaptive.ts';
test('benchmark controls bound values and defaults',()=>{
 assert.equal(benchmarkRatio(null),.85);assert.equal(benchmarkRatio(''),.85);assert.equal(benchmarkRatio('bad'),.85);assert.equal(benchmarkRatio('9'),1.5);assert.equal(benchmarkRatio('0'),.5);
 assert.equal(benchmarkQuality('low'),'low');assert.equal(benchmarkQuality('bad'),'high');
});
test('frame report uses elapsed intervals and slowest 1%',()=>{
 const samples=Array.from({length:100},(_,i)=>({ms:i===99?50:10,calls:100,triangles:2000}));
 const m=summarizeFrames(samples);assert.equal(m.frames,100);assert.equal(m.onePercentLow,20);assert.equal(m.maxMs,50);assert.equal(m.p99Ms,10);assert.equal(m.meanDrawCalls,100);assert.equal(m.meanTriangles,2000);assert.ok(Math.abs(m.averageFps-100000/1040)<1e-9);assert.equal(summarizeFrames([]).frames,0);
});
test('optimized adaptive recovery requires headroom, legacy behavior unchanged',()=>{
 const a=new AdaptiveResolution(renderBounds('high',1),true,true);a.sample(25);a.sample(25);assert.equal(a.ratio,.9);
 for(let i=0;i<6;i++)a.sample(46);assert.equal(a.ratio,.9);
 for(let i=0;i<5;i++)a.sample(50);assert.equal(a.ratio,.95);
 const b=new AdaptiveResolution(renderBounds('balanced',1),true,true);b.sample(30);b.sample(30);assert.equal(b.ratio,.9);
 for(let i=0;i<7;i++)b.sample(60);assert.equal(b.ratio,.9);b.sample(60);assert.equal(b.ratio,.95);
});
