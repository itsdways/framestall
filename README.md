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

## Compare exported traces

Capture the same scene and controls on the same browser, device, and render settings before and after a change. Export CSV on each run. For a quick demo, the included traces are synthetic:

    node compare.mjs examples/baseline.csv examples/candidate.csv

The default Markdown table is ready to paste into a pull request. Choose budgets to make the comparison fail a CI step, or use `--json` for automation:

    node compare.mjs baseline.csv candidate.csv --max-p95-delta-ms 3 --max-stall-rate-delta 1

Thresholds are optional and are **maximum increases**, not absolute frame budgets. The stall rate is the number of intervals of at least 100 ms divided by recorded minutes; pauses and discarded samples are not in that denominator. Exit 0 means successful report or budgets passed, 1 means a configured threshold was exceeded, and 2 means invalid input. Use several comparable runs and set tolerances; do not gate on unrelated CI hardware, very short samples, or a single cold run. Nothing is uploaded.

### Where this fits

[stats.js](https://github.com/mrdoob/stats.js) and [FPSMeter](https://github.com/darsain/fpsmeter) are useful live monitors. [BrioJS Benchmark](https://github.com/brio-js/benchmark) exports detailed JSON for standardized Brio scenes; [Lighthouse CI](https://github.com/GoogleChrome/lighthouse-ci) automates Lighthouse page audits and performance budgets. FrameStall focuses on a smaller workflow: compare two portable traces from **your own in-game path** without a dashboard, browser-specific trace parser, or a benchmark scene tied to one engine.

## First use vs repeat

Measure the same player action on its first observed use and subsequent uses in one page session. For example: open the atlas, close it, then reopen it a few times from the same view with the same settings.

```js
import { timeUse } from './first-use.mjs';
const trace = [];
// Call this once per interaction. Resolve when the stage YOU care about is ready.
const openAtlas = () => timeUse('open atlas', () => openAtlasAndWaitUntilReady(), trace);
// Export from a dev console or your existing debug UI:
window.exportActionTimings = () => JSON.stringify(trace, null, 2);
```

Save the returned JSON to a file, then run:

```sh
node first-use-cli.mjs examples/first-use.json
node --test
```

The synthetic example measures an 88 ms first open, 16 ms and 22 ms repeats (19 ms median), and a 69 ms difference. Reports show individual successful repeats, failed attempts, and inconclusive overlapping or insufficient runs. Exit 0 means a report was generated, not that performance is acceptable; exit 2 indicates invalid input or usage.

“First observed” does not prove an empty cache; keep each fresh page/session in its own file. Do not clear players’ storage. This measures only the operation's declared completion: it does not force a browser paint, synchronize the GPU, or identify shader compilation, network work, main-thread stalls, or other causes. For real interaction-to-visible latency, supply your own consistent app-ready marker and validate it against browser traces. [Three.js #36169](https://github.com/mrdoob/three.js/issues/36169) and [#36123](https://github.com/mrdoob/three.js/issues/36123) motivate measuring transitions rather than just averaging frame rates. Use the separate frame-stall report to inspect dropped-frame patterns.
