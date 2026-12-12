# Phase 3 engineering report

**December 12, 2026 · Local software release 0.3.0.** [Open Judge Mode](http://127.0.0.1:4317/#judge) or [watch the synthetic walkthrough](judge-demo.mp4). The application can demonstrate a region becoming an event and a read-only client consuming it. Physical reliability, participant authorship of the reserved work, customer outcomes and live Adaption performance remain unverified.

## What changed under review

| Finding | Change and evidence | Residual risk |
|---|---|---|
| A small pivot error biased a radial angle scan | [Gauge](../src/vision.ts) screens for competing directions, then fits the weighted major axis of red shaft pixels near the best direction. The projection can move off the assumed pivot. See measurements below | Only straight-on, linear scales with a distinct red pointer. A red reflection can still resemble a needle |
| Unrelated dark pixels disrupted scene lock | Retest the best translation for visible-pixel correlation with broad support. Check the search boundary and exposure range. Retain the original severe-obstruction case | Translation and gain compensation cannot correct rotation, focus or perspective |
| A partly obscured light looked familiar | [Spatial matching](../src/optics.ts) checks for a deep new quadrant shadow against the matched examples. A taught split pattern remains eligible | Dim lights and new shadows can cause abstention. A cover with a familiar color can pass |
| A displaced decimal caused a tenfold reading error | Search a small neighborhood for a coherent dot with a trimmed mean. Reject ambiguous readings. Test both polarities | This run traded fewer wrong answers for more abstentions. A small unseen dot can still be missed |
| Old camera callbacks could overwrite a newer source | [Capture](../src/capture.ts) cancels frame subscriptions and releases track handlers. Recheck generation after enumeration. Fall back when enumeration fails. Reset on clock discontinuity and stop after the last region is removed | Browser throttling, stall behavior and camera drivers vary. A visible foreground tab is required |
| A full 2,000-row history was cloned on every write | [IndexedDB v2](../src/storage.ts) writes new rows and trims expired ones in the same transaction as calibration. First save migrates old inline history. A bad profile is isolated and left untouched. Import assigns new IDs and disables actions | Calibration still serializes on each save and initial loading reads all local histories. Back up exports before upgrades. A blocked database may require closing older tabs |
| Publication could race, overlap or overwrite another live session | [Publisher](../src/publisher.ts) serializes up to 48 events per batch, queues at most 16 waiting batches, times out and stops on failure. [Server](../server.ts) binds a feed to its ephemeral key, retires revoked keys, checks membership, uniqueness and filters, and bounds readers and history | Local processes can claim an unused ID. Origin checking does not authenticate native processes. No durable replay, guaranteed removal during a crash or multi-user isolation. Dispatch now requires a separate per-launch token even on loopback. Keep the companion private and external actions off on untrusted hosts |
| Repeated updates replaced stationary controls | Reuse unchanged twin markup, avoid unchanged text writes, prune inactive peer observations, retain keyboard region adjustment, and move compact handles off the crop | Screen reader usability, physical camera aiming and device-specific permission prompts still need user testing |
| A sponsor file could change between approval and SDK ingestion | Upload a private snapshot of the approved bytes. Stage downloads before linking a complete file. Separate [dataset evaluation](ADAPTION.md) from held-out classification | Mocked transports establish request shape and guards only. Real permissions, costs and model quality remain unknown |

The reviewer also checked CSV escaping, file selection, camera denial, source loss, graph isolation, rule conflicts, peer freshness, webhook routing and signatures, local scoring splits, MCP read paths and package contents. [Release unit checks](../tests/release.test.mjs) and [browser cases](../tests/judge.spec.mjs) exercise failure paths. The gauge browser test formerly required 80–81.99 for an expected 80. A 79.98 result exposed that asymmetry. The test now applies the bench’s ±0.5 tolerance and checks the unit separately.

## Paired synthetic comparison

The [independent generator](../tools/stress.mjs) draws its own pixel fields, segment bars, random backgrounds and pointer masks. It does not call the studio renderer or import its segment positions. It still shares assumptions about geometry and labels with the application. Development used seed 3107. The frozen readers were compared on 916247, 20261215 and 78243. Those seeds are now public regression cases. Reserve fresh material for future claims.

Repeating the paired generator produced identical deterministic fields in both builds. The [machine-readable report](STRESS.json) includes all confusion matrices, per-class precision, recall, F1 and timing by seed. Ground truth is on the rows. Pooled macro scores weight the four known colors and the unknown class equally. A rejected known signal counts as an error. The unknown target covers unseen colors and both degrees of occlusion. The separately generated midpoint colors have no unique correct class and are reported outside the main score.

| Identical synthetic cases | Phase 2 | Phase 3 |
|---|---:|---:|
| Correct classifications | 3,510 / 3,600 | 3,521 / 3,600 |
| Accuracy | 97.50% | 97.81% |
| Macro precision | 98.57% | 98.98% |
| Macro recall | 96.89% | 97.04% |
| Macro F1 | 0.9761 | 0.9789 |
| Unknown rejection | 1,460 / 1,471 | 1,471 / 1,471 |
| Partial covers rejected | 344 / 355 | 355 / 355 |
| Untrained / fully covered rejection | 778 / 778 and 338 / 338 | 778 / 778 and 338 / 338 |
| Bright / dim correct | 1,436 / 1,436 and 614 / 693 | 1,436 / 1,436 and 614 / 693 |
| All four channels correct together | 832 / 900 | 843 / 900 |
| Ambiguous midpoints rejected | 900 / 900 | 900 / 900 |
| Numeric values correct / wrong / abstained | 706 / 2 / 12 | 705 / 0 / 15 |
| Dial within one unit on 0–100, all readable | 475 / 540 | 540 / 540 |
| Dial mean absolute error | 0.5492 | 0.0665 |
| Translation within one pixel on both axes | 280 / 360 | 360 / 360 |
| Red rule firings / false firings per rule | 135 / 1 | 134 / 0 |
| False alerts per simulated minute per rule | 0.0455 | 0 observed |
| Sample + spatial classification p50 across seeds | 0.0212–0.0216 ms | 0.0215–0.0224 ms |
| Sample + spatial classification p95 across seeds | 0.0298–0.0356 ms | 0.0303–0.0507 ms |

All 79 remaining classification misses came from the dim group. Numeric accuracy declined by one correct result. The spatial timing samples cover a 16×16 crop and 12 training vectors in Node, without capture, drawing or logging. The higher worst per-seed p95 is worth retaining. These very short timings are noisy.

Each four-channel group shares lighting, a timestamp and random noise settings per crop. The generator skipped 304 nominal intervals across 1,317,937 simulated milliseconds. Two independently tracked, identical one-second cooldown rules listened for red on channel one, with 134 eligible observations. Their decisions matched at every call. An alert on any other truth counts as false. [Separate tests](../tests/release.test.mjs) cover opposing targets and elapsed holds. No generated trial measures blink recognition, confirmed-transition errors or actual event detection delay. Their denominators require the participant's own design.

## Foreground monitoring

The same [browser harness](../tools/stream-bench.mjs) ran against each build on Apple Silicon, Node 26.8.1 and Chrome 158.0.8127.108. It exercises a visible 800×480 synthetic supply at a 20 fps target, scene lock, one learned light, seven overlapping untrained regions, IndexedDB, a local companion and four independent SSE clients. Each subscription observed exactly the same ordered IDs. The harness matched the retained server IDs to the latest deliveries, then reloaded the browser and checked the local count.

| Measurement | [Phase 2](SOAK_PHASE2.json) | [Phase 3](SOAK_PHASE3.json) |
|---|---:|---:|
| Elapsed | 330.380 s | 330.137 s |
| Events per subscriber / retained after reload | 2,576 / 2,000 | 2,576 / 2,000 |
| Delivered observations per second per reader | 7.797 | 7.803 |
| Mean displayed processing rate | 20.003 fps | 20.003 fps |
| Reader one event creation → receipt p50 / p95 / maximum | 7 / 18 / 525 ms | 7 / 13 / 18 ms |
| Browser heap MiB, first / highest sampled / last | 2.99 / 14.12 / 13.99 | 2.89 / 14.23 / 11.24 |
| Companion RSS MiB, first / highest sampled / last | 53.23 / 53.23 / 53.16 | 56.45 / 56.45 / 53.41 |
| DOM nodes at start / end | 3,044 / 2,552 | 2,924 / 2,090 |
| Browser event listeners at start / end | 129 / 110 | 138 / 124 |

These are two single runs with ordinary host activity. No attribution of latency improvement to a particular patch is possible. The shared clock has millisecond resolution. The interval starts when an event is stamped, after recognition. Repeated observations use source time and can drift beyond one second. Memory was sampled roughly every 30 seconds with no forced collection, excluding video buffers and GPU resources. Sampling can miss peaks. Five and a half minutes crossed retention capacity but cannot establish all-day operation, absence of leaks or field reliability.

## Verification on the release build

A [second Phase 3 run](SOAK_REPEAT.json) after the final publication and interface changes lasted 330.338 seconds. Four clients again saw 2,576 unique IDs each in the same order. The browser retained 2,000 after reload. First-reader p50 / p95 / maximum were 8 / 14 / 18 ms. Mean displayed throughput was 20.003 fps with 7.798 delivered region observations per second. The highest of 13 samples measured 13.17 MiB browser heap and 53.95 MiB companion RSS. These repeat observations describe one host and cannot establish a latency guarantee.

The [controlled browser bench](CONTROLLED.json) also ran against the local app. It passed 48/48 position checks, 48/48 label or rejection checks, 1/1 blocked scene, 31/31 centered dials and 20/20 aligned values. The 48-frame registration, crop and recognition path reported 2.30 ms median and 3.80 ms p95. The one-region six-sample average was 20.13 displayed fps. The maximum centered-dial error increased from about 0.0134 to 0.03 units while off-center results improved on the separate seeded inputs. The browser bench shares rendering assumptions with the demo. Neither suite substitutes for physical tests.

## Reproduce locally

From the Phase 3 source directory, install dependencies and run the [verification commands](../README.md). For paired runs use the previous source archive available in the original checkout’s private release directory or a separately preserved Phase 2 build. The source archive excludes other releases.

```sh
npm ci
npm run build
npm run stress -- 3107 /tmp/statelens-development.json
old=$(mktemp -d)
(cd release && shasum -a 256 -c statelens-phase2-source.tgz.sha256)
tar -xzf release/statelens-phase2-source.tgz -C "$old"
(cd "$old" && npm ci && npm run build)
npm run compare -- "$old" /tmp/statelens-comparison.json
BENCH_ROOT="$old" BENCH_SECONDS=330 node tools/stream-bench.mjs /tmp/statelens-old-stream.json
BENCH_SECONDS=330 node tools/stream-bench.mjs /tmp/statelens-new-stream.json
```

Run one stream job at a time on port 4396. Use a trusted checkout. Without Phase 2, run `npm run stress -- 916247` and repeat for the other seeds. The generator is deterministic for numerical outputs. CPU timings and stream counts can vary. See [physical evidence requirements](BENCHMARKS.md) before extending the claims.
