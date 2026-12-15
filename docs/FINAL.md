# PhoticAPI · engineering review

[Try the synthetic tour](https://photicapi.vercel.app/#judge) · [Compare a false accept](https://photicapi.vercel.app/#secondLook) · [Install](../README.md) · [Physical protocol](PHYSICAL_TESTING.md) · [Submission checklist](HANDOFF.md)

A camera can give a program an observation without a connection to the machine. A light can also fool the reader. In the **False accept** example, two adjacent lamps produced an amber-looking mean of (255, 129, 45). The original reader reported amber at 88.24% similarity. The left and right quadrants differed by about 50 luminance levels. The second opinion abstains. Similarity is a distance score, never a probability.

## How a decision travels

```mermaid
flowchart LR
  A[Camera or replay] --> B[Aligned crop and exposure check]
  B --> C{Reader}
  C --> D[Spatial or experimental timing]
  C --> E[Segments or pointer geometry]
  D --> F[Observation with evidence]
  E --> F
  F --> G[Local history and rules]
  G --> H[Optional loopback sharing]
  H --> I[REST / SSE / MCP]
  D -. uncertain crop .-> J[Local prototype review]
  J --> K[Operator inspection only]
```

[System boundaries](ARCHITECTURE.md) · [Consumer examples including MCP](API.md) · [Earlier experiments](BENCHMARKS.md) · [AI and participant record](../AI_USAGE.md)

## Paired trial on 100 new synthetic groups

Each row below used the same 1,200 generated observations. Success includes abstaining on unknowns. Macro F1 weights the three colors and Unknown equally. Dim combines two levels. A false reject here means Unknown on a known color. No known color was assigned another color in this run.

| Method | Correct / 1200 | Accuracy | Macro F1 | Dim / 200 | Unknown rejected / 500 | False accepts | False rejects / 700 |
|---|---:|---:|---:|---:|---:|---:|---:|
| Spatial |979|81.58%|.8182|46|466|34|187|
| Prototype |1137|94.75%|.9479|159|498|2|61|
| Existing hybrid |1137|94.75%|.9506|176|465|35|28|
| Advisory agreement |1165|97.08%|.9720|176|498|2|33|

```mermaid
xychart-beta
  title "Errors on the same signal set (lower is better)"
  x-axis [Spatial, Prototype, Hybrid, Agreement]
  y-axis "Wrong decisions" 0 --> 240
  bar [221, 63, 63, 35]
```

**Agreement confusion matrix** · rows are truth, columns are decisions.

| |Red|Green|Amber|Unknown|
|---|---:|---:|---:|---:|
| Red |210|0|0|28|
| Green |0|234|0|0|
| Amber |0|0|223|5|
| Unknown |0|0|2|498|

[All matrices, class order, precision, recall, errors and measured inference times](FINAL-evaluation.json). Use each method’s own class order. Inference starts with extracted features and excludes capture and rendering. Node median / p95 / p99 in microseconds, rounded to one decimal, were 1.5 / 2.0 / 2.7 spatial and 11.8 / 13.0 / 15.8 agreement. Short synchronous timings are sensitive to warmup.

### Why this changes the result

The raw distance punishes low brightness. The prototype uses normalized channel proportions alongside intensity and spatial information. Its radius, margin and dark floor can abstain even for familiar lamps. The original hybrid preserves every reliable primary, including mistakes, and adds one more false accept here. Agreement checks both readers even when the primary sounds certain.

```mermaid
flowchart TD
  A[Primary and prototype] --> B{Reliable primary?}
  B -->|No| C{Reviewable and prototype known?}
  C -->|Yes| D[Suggest prototype]
  C -->|No| U[Abstain]
  B -->|Yes| E{Same color?}
  E -->|Yes| F[Retain primary]
  E -->|Conflict| U
  E -->|Prototype abstains| G{Strong uniform color and consistent hue?}
  G -->|Yes| F
  G -->|No| U
```

This comparison uses a fixed red, green and amber palette. A uniform saturated crop can keep its primary when the prototype abstains, using channel range, hue, relative deviation and quadrant spread. Inspect [the thresholds](../src/adaptive.ts). The old 720-crop audit motivated this design. Its 23 false accepts were 15 mixed and eight unfamiliar. On the new evaluation, agreement missed 24 dim, seven glare and two background cases. One mixed and one unfamiliar signal still looked amber. Compared with the hybrid, five more red cases were rejected. No automatic override is enabled. Studio keeps its uncertain-sample workflow and shows the separate advisory result in the crop details. Use the supplied false accept example to inspect a confident error. This is not a continuous monitor of every confident production event.

### Protocol and reproduction

The existing model used 1,200 training crops. New deterministic group names start with release2 and use the [same generator](../tools/optical-data.mjs) with shared biases within a group. [Development](FINAL-development.json) and [validation](FINAL-validation.json) each have 30 groups of 12. Agreement scored 341 and 352 respectively. [Freeze](https://github.com/HrishikeshLenin13/PhoticAPI/commit/9bbe71c) preceded the 100 evaluation groups. A subsequent lint edit split one assignment. The runner checks exact pixel and feature collisions across the three new splits. These are new draws from a familiar simulator. No independent camera, shifted hardware population, motion benchmark or sponsor holdout was used. Treat the evaluation as spent.

Run in a disposable checkout with Node 24+ because evaluation regenerates tracked timing fields. Compare input digests, matrices and counts. Timings vary.

```sh
npm ci
npm run build
node tools/weights.mjs --check
node tools/final-bench.mjs --evaluate
node tools/timing-audit.mjs
BENCH_SECONDS=20 node tools/stream-bench.mjs
```

The same 100 groups each supplied three auxiliary inputs. Single digits returned 84/100 readings with zero absolute error on those 84. Dials returned 100/100 with 0.2363° mean absolute error. Blink frequency estimates returned 92/100 with 0.0223 Hz mean absolute error on those 92. An estimate alone does not establish classifier accuracy.

## Timing and sampling limits

[Current diagnostic traces](TIMING.json) · [Earlier traces](TIMING-before.json) · [Runner](../tools/timing-audit.mjs) · [Teammate revision](https://github.com/HrishikeshLenin13/PhoticAPI/commit/b896b19)

**11/12 correct, up from 4/12 on the same synthetic diagnostic cases.** This is regression evidence on known cases. It is neither a blind test nor a hardware accuracy estimate. Studio trains a single 2 Hz label with timing enabled, extracts each temporal signature and passes it to the application classifier at 0.85. Each regular sequence contains 61 samples over three seconds at 20 fps, with 4×4 gray pixels at 40 or 221 and 50% duty.

| Probe | Previous similarity | Revised similarity | Revised decision |
|---|---:|---:|---|
| 2 Hz at 0 and ¼ cycle | 100% | 100% | Both accepted |
| 2 Hz at ½ and ¾ cycle | 38.68% | 100% | Both accepted |
| 2 Hz with 12 ms alternating jitter | 100% | 100% | Accepted |
| 2 Hz with every seventh sample dropped starting at index 3 | 69.24% | 97.50% | Accepted |
| 2.5 Hz | 97.97% | 63.20% | Rejected |
| 1, 3 and 4 Hz | All above threshold | All below threshold | All rejected |
| Steady | No signature | No signature | Rejected |
| 18 Hz | 100% | 100% | Incorrectly accepted as 2 Hz |

The [teammate implementation](../personal/temporal.ts) separates light and dark color medians and places frequency on a logarithmic basis. This removes the earlier dependence on which brightness occupied one extra frame in these probes. The underlying measurements still have error. Across all eleven blinking trials, including the alias, mean absolute errors were 1.468 Hz, 1.56 percentage points of duty and 23.99 ms of pulse width.

**Operating guidance.** Only the listed sampled conditions were checked here. For a controlled demonstration use a known slow 2 Hz source with half-cycle illumination, about 20 actual processed frames per second and a stable three-second window. Confirm cadence from the preview and independent pulse timing. Require several complete cycles and multiple samples in both states. A target frame rate does not guarantee delivered cadence. Long exposure, dropped frames and short pulses can hide edges. The extractor’s 0.1–20 Hz guard is not a supported camera range. At 20 fps the Nyquist boundary is 10 Hz. An 18 Hz source can produce a sampled 2 Hz rhythm. Software cannot resolve this from the observed rate alone. Restrict source bandwidth independently or acquire faster than twice the highest relevant frequency with additional margin for short pulses. If the source rate is unknown, avoid frequency-based automation. Do not claim physical discrimination from a generated sequence.

* [Transitions](../personal/transitions.ts) matched five of five scripted traces. Clean and duplicate timestamp inputs each changed once after 200 ms, a spike produced no change, a rewind reinitialized silently, and a long gap invalidated A before recovering B 300 ms after the first post-gap sample. These are synthetic input clock times. Confirm whether silent reinitialization on rewind matches consumer expectations.

## Capture and delivery

[Before](DELIVERY-BEFORE.json) · [After](DELIVERY-AFTER.json) · [Earlier long run](PHOTIC-STREAM.json)

Two 20-second Chrome runs used eight regions, four same-process SSE readers, a locked synthetic scene and 20 fps target. The baseline used c35966e with percentile reporting added. Each run delivered 160 matching IDs per reader and verified 160 stored records. Processing averaged 15.05 then 20.03 fps. A phase-preserving deadline avoids losing a whole refresh interval to small scheduling slips. There is no catch-up replay. The companion serializes each streamed event once across subscribers. Pending sharing remains bounded and Studio reports unacknowledged transitions on close.

Event timestamp to first subscriber p50 / p95 / p99 was **6 / 13 / 16 ms before and 7 / 14 / 31 ms after**. Delivery worsened in this short comparison. Host load varied. Reader timer maxima were 42 and 40 ms. The earlier 23.6-second maximum did not recur here. A blocked consumer, host scheduling or serialized webhook work can delay delivery. Root cause remains unproven. These tests exclude sensor delay, physical detection and durable acknowledgment. A slow SSE client can disconnect under backpressure. Reconcile IDs against the bounded local log. Sharing is unsuitable for safety-critical control.

## Boundaries for release

Camera checks use synthetic or browser fixture inputs. Use [the actual device procedure](PHYSICAL_TESTING.md) and [film plan](STORYBOARD.md) before claiming hardware reliability. Keep credentials and recordings out of the project. The public build has a browser-local consumer only. [Sponsor preparation](ADAPTION.md) remains disabled pending written eligibility, funding confirmation, a real quote and explicit approval. [Draft](SUBMISSION.md) · [Rubric and missing evidence](RUBRIC.md).

### Concurrent load follow-up

A [90-second run](DELIVERY-LOAD.json) overlapping browser regression work delivered 704 matching IDs per subscriber at 20.00 mean fps. First-reader p50 / p95 / p99 / max was 10 / 58 / 84 / 92 ms. Reader timer intervals peaked at 130 ms. This is an additional stress observation without a matched baseline. No claim that long stalls are fixed.

### Release audit

The local tests exercise scoped REST and streaming, all seven read-only MCP tools, invalid feeds and profile isolation, permission denial, camera loss, replay discontinuities, numeric readers, rules, checkpoint consent and malformed model responses. Webhook tests intercept the receiver. Recheck credentials and receiver authorization in your own environment. Public browser tests require no secondary requests, database, camera or model service. The migration regression exposed a race where an empty history could be reported before durable deletion. Studio now waits for the transaction and restores the in-memory log on failure. The 2,000-event retention limit still applies. An operator must separately remove exports.

A repeated accessibility audit caught five dial fields shrinking to 22 px during pane resizing. Studio now wraps them to fit the inspector. The accessibility test also measures all five controls at 320, 390, 768, 1024 and 1440 pixels. Automated coverage cannot verify every screen reader or input device.

### Release integration check

After integrating b896b19, the [20-second Studio run](DELIVERY-RELEASE.json) processed a synthetic scene at 20.0 mean fps. Four subscribers received the same 160 event IDs and the stored log matched. First reader p50 / p95 / p99 measured 13 / 33 / 40 ms. This is a spatial monitoring check during concurrent verification. It does not measure the time to acquire a temporal signature or resolve the historical stall.

The Studio numeric reader and dial calibration fields now wrap independently. The accessibility test measures their touch targets at five widths and waits for finite animations to settle before running the automated page audit.
