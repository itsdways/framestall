#!/usr/bin/env node
import {readFile} from 'node:fs/promises';
import {parseArgs} from 'node:util';
import {pathToFileURL} from 'node:url';
import {summarize} from './frame-stall.mjs';

export function readTrace(text) {
  const [header,...rows] = text.replace(/^\uFEFF/,'').trim().split(/\r?\n/);
  if (header?.trim() !== 'sample,interval_ms') throw new Error('Expected CSV header sample,interval_ms');
  if (!rows.length) throw new Error('Trace has no samples');
  return rows.map((row,i)=>{
    const match = /^\s*(\d+)\s*,\s*(\d+(?:\.\d+)?)\s*$/.exec(row);
    const value = Number(match?.[2]);
    if (!match || Number(match[1]) !== i+1 || !Number.isFinite(value) || value <= 0)
      throw new Error('Invalid sample on CSV line '+ (i+2));
    return value;
  });
}

export function compare(baseline,candidate,{fps=60,p95DeltaMs=null,stallRateDelta=null}={}) {
  if (!Number.isFinite(fps) || fps<=0 || [p95DeltaMs,stallRateDelta].some(v=>v!==null && (!Number.isFinite(v)||v<0))) throw new Error('Invalid threshold');
  const metrics = samples => {
    const s = summarize(samples,1000/fps);
    if (!s.frames) throw new Error('Trace has no usable samples');
    return {...s, stallsPerMinute:s.stalls*60000/s.durationMs};
  };
  const first = metrics(baseline), last = metrics(candidate);
  const delta = Object.fromEntries(['fps','p95','p99','max','stalls','stallsPerMinute'].map(k=>[k,last[k]-first[k]]));
  const failures = [];
  if (p95DeltaMs!==null && delta.p95>p95DeltaMs+1e-9) failures.push('p95 delta exceeds budget');
  if (stallRateDelta!==null && delta.stallsPerMinute>stallRateDelta+1e-9) failures.push('stall rate delta exceeds budget');
  return {baseline:first,candidate:last,delta,budgets:{p95DeltaMs,stallRateDelta},failures,pass:!failures.length};
}

function markdown(r) {
  const rows=[['Average FPS','fps'],['p95 frame (ms)','p95'],['p99 frame (ms)','p99'],['Worst frame (ms)','max'],['Stalls ≥100 ms','stalls'],['Stalls per minute','stallsPerMinute']];
  const f = v => v.toFixed(2);
  return ['| Metric | Baseline | Candidate | Δ |','|---|---:|---:|---:|',
    ...rows.map(([label,k])=>'| '+label+' | '+f(r.baseline[k])+' | '+f(r.candidate[k])+' | '+f(r.delta[k])+' |'),
    '',r.failures.length ? 'Failed: '+r.failures.join('; ') :
    Object.values(r.budgets).every(v=>v===null) ? 'Report only (no thresholds configured).' : 'Passed configured budgets.'].join('\n');
}

async function main() {
  try {
    const {values,positionals}=parseArgs({allowPositionals:true, options:{
      fps:{type:'string'}, 'max-p95-delta-ms':{type:'string'}, 'max-stall-rate-delta':{type:'string'}, json:{type:'boolean'}, help:{type:'boolean'}}});
    if (values.help || positionals.length!==2) {
      console.log('Usage: node compare.mjs baseline.csv candidate.csv [--max-p95-delta-ms 3] [--max-stall-rate-delta 1] [--fps 60] [--json]');
      return values.help ? 0 : 2;
    }
    const num=k=>{if (values[k]===undefined) return null; if (!values[k].trim()) throw new Error('Missing numeric value'); return Number(values[k]);};
    const traces=await Promise.all(positionals.map(async p=>readTrace(await readFile(p,'utf8'))));
    const result=compare(...traces,{fps:num('fps')??60,p95DeltaMs:num('max-p95-delta-ms'),stallRateDelta:num('max-stall-rate-delta')});
    console.log(values.json?JSON.stringify(result,null,2):markdown(result));
    return result.pass?0:1;
  } catch(e) { console.error(e.message); return 2; }
}

if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href)
  process.exitCode=await main();
