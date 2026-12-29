// SPDX-License-Identifier: MIT
export function summarize(samples, budgetMs = 1000 / 60) {
  if (!Number.isFinite(budgetMs) || budgetMs <= 0) throw new RangeError('Invalid frame budget');
  const sorted = [...samples].filter(x => Number.isFinite(x) && x > 0).sort((a,b) => a-b);
  const n = sorted.length;
  const total = sorted.reduce((a,b) => a+b, 0);
  const percentile = p => n ? sorted[Math.ceil(n*p)-1] : null;
  return { frames:n, durationMs:total, fps:n ? n*1000/total : null,
    p50:percentile(.5), p95:percentile(.95), p99:percentile(.99), max:n ? sorted[n-1] : null,
    overBudget:sorted.filter(x => x > budgetMs + .5).length,
    stalls:sorted.filter(x => x >= 100).length, budgetMs };
}

export function createRecorder({capacity=18000} = {}) {
  if (!Number.isSafeInteger(capacity) || capacity < 1 || capacity > 1000000)
    throw new RangeError('Invalid sample capacity');
  const samples = new Float64Array(capacity);
  let count = 0, next = 0, previous = null, discarded = 0;
  return {
    sample(timestamp) {
      if (!Number.isFinite(timestamp)) return;
      if (previous !== null && timestamp > previous) {
        samples[next] = timestamp - previous;
        next = (next + 1) % capacity;
        if (count < capacity) count++; else discarded++;
      } else if (previous !== null) return;
      previous = timestamp;
    },
    pause() { previous = null; },
    snapshot() {
      const start = (next + capacity - count) % capacity;
      return { samplesMs:Array.from({length:count}, (_,i) => samples[(start+i)%capacity]), discarded };
    }
  };
}

export function recordFrames({capacity} = {}) {
  const recorder = createRecorder({capacity});
  let stopped = false, id;
  function tick(timestamp) {
    if (stopped) return;
    if (document.hidden) recorder.pause();
    else recorder.sample(timestamp);
    id = requestAnimationFrame(tick);
  }
  const reset = () => recorder.pause();
  document.addEventListener('visibilitychange', reset);
  id = requestAnimationFrame(tick);
  return { snapshot:recorder.snapshot, stop() {
    if (!stopped) {
      stopped = true;
      cancelAnimationFrame(id);
      document.removeEventListener('visibilitychange', reset);
    }
    return recorder.snapshot();
  }};
}
