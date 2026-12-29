import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync,spawnSync} from 'node:child_process';
import {compare,readTrace} from '../compare.mjs';

test('strict CSV does not silently discard samples',()=>{
  assert.deepEqual(readTrace('\uFEFFsample,interval_ms\r\n1,16.667\r\n'),[16.667]);
  for(const csv of ['bad,header\n1,10','sample,interval_ms\n1,NaN','sample,interval_ms\n2,10','sample,interval_ms\n1,0','sample,interval_ms'])
    assert.throws(()=>readTrace(csv));
});
test('stall rates normalize for different capture durations',()=>{
  const r=compare([100,100],[100,100,100,100],{fps:30,stallRateDelta:0});
  assert.equal(r.delta.stalls,2);
  assert.equal(r.delta.stallsPerMinute,0);
  assert.equal(r.pass,true);
});
test('report-only and CI exits differ for the same regression',()=>{
  const args=['compare.mjs','examples/baseline.csv','examples/candidate.csv'];
  const text=execFileSync(process.execPath,args,{encoding:'utf8'});
  assert.match(text,/Report only/);
  const fail=spawnSync(process.execPath,[...args,'--max-p95-delta-ms','3','--json'],{encoding:'utf8'});
  assert.equal(fail.status,1);
  assert.match(JSON.parse(fail.stdout).failures[0],/p95/);
  assert.equal(spawnSync(process.execPath,[...args,'--max-p95-delta-ms','-1']).status,2);
});
