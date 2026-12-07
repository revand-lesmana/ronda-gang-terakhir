import test from 'node:test';
import assert from 'node:assert/strict';
import { AdaptiveResolution, renderBounds } from '../src/adaptive.ts';
test('bounded by native DPR and quality',()=>{
  assert.deepEqual(renderBounds('high',2),{min:.7,max:1.35,target:45});
  assert.deepEqual(renderBounds('balanced',1),{min:.65,max:1,target:60});
  assert.equal(renderBounds('low',.5).min,.5);
});
test('downscale after two slow samples and never cross floor',()=>{
  const a=new AdaptiveResolution(renderBounds('high',1));
  assert.equal(a.sample(25),false);
  assert.equal(a.sample(25),true);
  assert.equal(a.ratio,.9);
  for(let i=0;i<30;i++)a.sample(20);
  assert.equal(a.ratio,.7);
});
test('recovery requires five fast samples; reset restores ceiling',()=>{
  const a=new AdaptiveResolution(renderBounds('high',1));
  a.sample(25);a.sample(25);
  for(let i=0;i<4;i++)assert.equal(a.sample(50),false);
  assert.equal(a.sample(50),true);assert.equal(a.ratio,.95);
  a.reset(renderBounds('low',1));assert.equal(a.ratio,.85);
});
test('paused sample reset and classic/fixed behavior',()=>{
  const a=new AdaptiveResolution(renderBounds('high',1));a.sample(20);a.clearSamples();assert.equal(a.sample(20),false);
  const b=new AdaptiveResolution(renderBounds('high',2,true),false);
  for(let i=0;i<20;i++)assert.equal(b.sample(10),false);
  assert.equal(b.ratio,1.75);
});
