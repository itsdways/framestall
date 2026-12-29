// Browser-safe timing helpers; no instrumentation unless called explicitly.
export async function timeUse(label, work, traces, clock = performance) {
  const startMs = clock.now();
  let failed = true;
  try {
    const result = await work();
    failed = false;
    return result;
  } finally {
    const endMs = clock.now();
    traces.push({label, startMs, endMs, ...(failed ? {failed:true} : {})});
  }
}

function median(values) {
  const sorted = [...values].sort((a,b)=>a-b);
  const i = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[i] : (sorted[i-1] + sorted[i])/2;
}

export function firstUseReport(traces) {
  if (!Array.isArray(traces) || !traces.length) throw new Error('Expected a nonempty array of timing spans');
  const groups = new Map();
  for (const [index, span] of traces.entries()) {
    const {label,startMs,endMs,failed} = span ?? {};
    if (typeof label !== 'string' || !label.trim() || !Number.isFinite(startMs) ||
        !Number.isFinite(endMs) || startMs < 0 || endMs < startMs ||
        (failed !== undefined && typeof failed !== 'boolean')) throw new Error('Invalid span at index '+index);
    if (!groups.has(label)) groups.set(label,[]);
    groups.get(label).push({startMs,endMs,failed,index});
  }
  return [...groups].map(([label, spans])=>{
    spans.sort((a,b)=>a.startMs-b.startMs || a.index-b.index);
    // Do not silently treat the second attempt as first after a failed attempt.
    const first = spans[0];
    const firstMs = first.endMs-first.startMs;
    const overlap = spans.some((s,i)=>i>0 && s.startMs<spans[i-1].endMs);
    const repeats = spans.slice(1).filter(s=>!s.failed).map(s=>s.endMs-s.startMs);
    const status = overlap ? 'overlap' : first.failed ? 'first-failed' :
      !repeats.length ? 'no-successful-repeat' : 'compared';
    const repeatMedianMs = status === 'compared' ? median(repeats) : null;
    return {label,status,firstMs,repeatMs:repeats,repeatMedianMs,
      firstMinusRepeatMedianMs:repeatMedianMs===null?null:firstMs-repeatMedianMs,
      failedAttempts:spans.filter(s=>s.failed).length};
  });
}
