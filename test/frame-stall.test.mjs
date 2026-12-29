import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRecorder, summarize } from '../frame-stall.mjs';
test('empty and invalid samples are handled without NaN metrics',()=>{
  assert.equal(summarize([0,-1,Infinity,NaN]).fps,null);
  assert.throws(()=>summarize([],0),RangeError);
});
test('pacing reveals a stall that average FPS does not describe',()=>{
  const result = summarize([...Array(98).fill(16.667), 110, 140]);
  assert.equal(result.p95,16.667);
  assert.equal(result.p99,110);
  assert.equal(result.max,140);
  assert.equal(result.stalls,2);
  assert.equal(result.overBudget,2);
});
test('ring buffer keeps newest samples in chronological order',()=>{
  const r=createRecorder({capacity:2});
  [0,12,25,39].forEach(r.sample);
  assert.deepEqual(r.snapshot(),{samplesMs:[13,14],discarded:1});
  assert.throws(()=>createRecorder({capacity:0}),RangeError);
});
test('background interval and non-monotonic timestamps are not counted',()=>{
  const r=createRecorder(); r.sample(10); r.sample(26); r.pause();
  r.sample(700); r.sample(699);r.sample(NaN);r.sample(717);
  assert.deepEqual(r.snapshot().samplesMs,[16,17]);
});
