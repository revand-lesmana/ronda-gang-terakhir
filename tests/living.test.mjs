import test from 'node:test';
import assert from 'node:assert/strict';
import { nearestAudible, ShadowRefresh, particleBudget } from '../src/livingLogic.ts';
test('nearest house audio is bounded and directional',()=>{
 assert.deepEqual(nearestAudible([],0,0,0,13),{gain:0,pan:0});
 assert.deepEqual(nearestAudible([{x:20,z:0}],0,0,0,13),{gain:0,pan:0});
 const a=nearestAudible([{x:3,z:0},{x:8,z:0}],0,0,0,13);
 assert.equal(a.pan,1);assert.ok(a.gain>.5&&a.gain<1);
 assert.equal(nearestAudible([{x:3,z:0}],0,0,Math.PI,13).pan,-1);
});
test('stationary shadows refresh periodically and immediately on movement or toggle',()=>{
 const s=new ShadowRefresh(),p={x:0,y:0,z:0},q={x:0,y:0,z:0,w:1};
 assert.equal(s.shouldRefresh(0,p,q),true);
 assert.equal(s.shouldRefresh(16,p,q),false);
 assert.equal(s.shouldRefresh(100,p,q),true);
 assert.equal(s.shouldRefresh(116,{...p,x:.02},q),true);
 assert.equal(s.shouldRefresh(132,{...p,x:.02},{x:0,y:.1,z:0,w:Math.sqrt(.99)}),true);
 s.invalidate();assert.equal(s.shouldRefresh(133,p,q),true);
});
test('particle limits are quality bounded',()=>{assert.equal(particleBudget('low'),0);assert.equal(particleBudget('balanced'),12);assert.equal(particleBudget('high'),24);});
