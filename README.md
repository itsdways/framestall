# FrameStall

A dependency-free browser frame-pacing recorder. Find stutters that an FPS counter hides, then export frame intervals for comparison. Runs locally and sends no telemetry.

## Try it

Clone or download the repo, then run `python3 -m http.server 8000` in that folder. Open http://localhost:8000, start recording, click **Simulate a 140 ms stall**, then stop. The demo should show a spike and at least one 100 ms stall. Export CSV to inspect the raw intervals.

## Measure your game

Copy `frame-stall.mjs` into your project. Record **inside the game page**, not in a separate tab or iframe that you switch away to.

```js
import { recordFrames, summarize } from './frame-stall.mjs';

const run = recordFrames();
document.querySelector('#finish-test').addEventListener('click', () => {
  const { samplesMs, discarded } = run.stop();
  console.table(summarize(samplesMs, 1000 / 60));
  console.log({ discarded });
}, { once: true });
```

Or use `createRecorder()` and call `recorder.sample(timestamp)` from your existing animation callback. Call `pause()` when the scene or tab is paused so the next interval does not span the pause. `snapshot()` returns samples in order; `stop()` on the browser recorder cancels sampling and returns the final trace. The default buffer holds the latest 18,000 intervals.

## Compare two runs

Use the same browser, device, internal render resolution, scene, and input path. Keep the tab visible; record cold and warm runs separately. Compare p95, p99 and 100 ms stalls as well as average FPS. The recorder measures time between animation callbacks, **not GPU execution time**. Use browser profiling tools to diagnose a spike's cause. Percentiles use nearest rank; the over-budget count includes a 0.5 ms tolerance.

## Contribute

Run `node --test` (Node 20+). For bug reports, include browser/version, OS, target FPS, and a minimal reproduction or a trace you are comfortable sharing. Contributions are welcome. [MIT license](LICENSE).
