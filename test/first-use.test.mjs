import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {firstUseReport,timeUse} from '../first-use.mjs';

test('CLI reports seeded cold 88 ms versus repeat 19 ms; one-off remains unverified',()=>{
  const cwd=fileURLToPath(new URL('..',import.meta.url));
  const r=JSON.parse(execFileSync(process.execPath,['first-use-cli.mjs','examples/first-use.json'],{cwd}));
  assert.deepEqual(r[0],{label:'open atlas',status:'compared',firstMs:88,
    repeatMs:[16,22],repeatMedianMs:19,firstMinusRepeatMedianMs:69,failedAttempts:0});
  assert.equal(r[1].status,'no-successful-repeat');
  assert.equal(r[1].repeatMedianMs,null);
});

test('keeps the original failure and marks failed first use; overlapping windows are inconclusive',async()=>{
  const spans=[];
  const makeClock=(...values)=>({now:()=>values.shift()});
  await assert.rejects(timeUse('load',()=>{throw new Error('oops');},spans,makeClock(10,90)),/oops/);
  assert.equal(await timeUse('load',async()=>123,spans,makeClock(110,113)),123);
  assert.equal(firstUseReport(spans)[0].status,'first-failed');
  spans[1].startMs=89;
  assert.equal(firstUseReport(spans)[0].status,'overlap');
  assert.throws(()=>firstUseReport([{label:'bad',startMs:5,endMs:1}]),/Invalid span/);
});
