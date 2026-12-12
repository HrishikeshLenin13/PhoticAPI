# Release evidence · December 12, 2026

## When a warning light dims

A darkened amber indicator can move toward another label in RGB space. The original run missed 79 of 693 dim signals. The [paired replay](RECOVERY.json) records 75 amber rejections on the separation check and four green rejections on the similarity threshold. All 79 were abstentions. The original 3,600-crop set was examined during development, so improvement there measures regression recovery.

The [spatial reader](../src/optics.ts) first evaluates the ordinary appearance model. A weak or ambiguous crop gets a second look only when it is bright enough, saturated and spatially uniform. Each reference suggests a scalar gain from the RGB dot product divided by squared input magnitude. The reader checks color direction, limits gain to 1.10–1.60, and requires a small residual over the complete spatial vector. It retains 40% of the uncorrected distance as a penalty.

Two taught labels consistent with the same color direction veto correction. The original raw distance ceiling of 0.26, profile threshold, 0.04 separation, shadow and optional appearance checks still apply. Accepted raw answers stay unchanged. Timing signatures bypass the correction. There is no lookup by color name, device, fixture identifier or seed. A corrected observation exposes its reason in the UI and event.

## Fresh evaluation

[The generator](../tools/light.mjs) was [committed before the correction](https://github.com/HrishikeshLenin13/StateLens/commit/f7a239a). It generates randomized hues, independent 21 × 23 crops, channel imbalance, gain, spatial gradients, ambient light and noise separately from the app renderer and the original stress harness. The same AI assistant wrote the generator and reader. This is an internal software check with new inputs. There is no independent human replication.

Four fixed seeds produce 48 simulated four-label palettes. Each label gets two training crops. The threshold is 0.85. Both versions see the same evaluation crops. The known dim group spans gains of 0.45–0.80. The unknown groups use colors displaced from the palette, partial shadows, unlit lamps and near-neutral lamps. Each group has 1,200 examples. The generation policy defines truth. Actual devices may behave differently.

| Correct predictions including unknown rejection | Phase 3 | Phase 4 |
|---|---:|---:|
| Dim known | 661 | 896 |
| Ordinary known | 1,200 | 1,200 |
| Unseen hue | 1,124 | 1,124 |
| Partial shadow | 1,197 | 1,197 |
| Unlit | 1,200 | 1,200 |
| Near-neutral | 1,200 | 1,200 |
| Total out of 7,200 | 6,582 | 6,817 |
| Accuracy | 91.42% | 94.68% |
| Macro F1, including unknown | 0.874 | 0.925 |
| Unknown rejection | 98.35% | 98.35% |

**The central result is 235 additional dim matches out of 1,200.** The new reader correctly classified 74.67% of these dim crops. It abstained on the other 304. Neither version confused one known label with a different known label on this set. Both accepted 76 unseen hues and three shadows. These 79 false accepts are separate from the 79 original dim misses. Two thirds of the fresh set are unknown, so overall accuracy alone overstates success on hard known signals. The direction of change was consistent across all four seeds. [Raw matrices, subgroup counts and per-seed totals](LIGHT.json) are included. Further tuning should use different development material and reserve another untouched evaluation.

## Replayed engineering checks

| Synthetic task | Result | Interpretation |
|---|---|---|
| Original three-seed spatial set | 3,521 → 3,600 correct of 3,600 | Includes 693 dim and 1,471 unknown cases. Reused data |
| Four simultaneous crops | 843 → 900 all-correct groups of 900 | Derived from that same set |
| Near-duplicate labels | 900 of 900 rejected | Separate ambiguity check |
| Seven-segment strings | 705 of 720 exact, 15 unreadable, zero wrong accepted | Aligned cells only |
| Linear red dial | 540 of 540 within one unit | Mean absolute error 0.0665 units on synthetic readable examples |
| Translation | 360 of 360 within one pixel | Limited generated motion |
| Two independent log rules | 134 firings per rule, zero extra firings in about 22 simulated minutes | Synthetic clock and scheduled observations only |

The separate [Chrome optical bench](CONTROLLED_PHASE4.json) recorded 48 of 48 position checks, 48 of 48 color or rejection checks, one blocked scene rejected, 31 of 31 dial checks and 20 of 20 digit strings. Registration, crop and classification took 2.6 ms median and 4.2 ms p95 on this run. Acquisition, state confirmation, rendering and delivery are outside that timer. The browser displayed a 20.13 fps mean across six samples with one region and a 20 fps target. Timing depends on the machine and other activity.

## Streaming and retention

The [first foreground run](SOAK_PHASE4.json) used eight regions, one learned LED and seven overlapping untrained crops with the scene lock enabled. Four same-host subscribers each received 2,584 identical ordered event IDs in 330.954 seconds. The first subscriber measured 6 ms median, 15 ms p95 and 77 ms maximum from browser event creation to receipt. The mean displayed analysis rate was 20.00 fps. The companion retained the newest 2,000 IDs and the browser reported the same history count after a reload. Sampling, device response and any confirmation delay occur before that timer. There was other browser test activity on the host. The run preceded the final metadata filtering change.

A [second run after metadata filtering](SOAK_PHASE4_REPEAT.json) delivered 2,584 ordered IDs per subscriber in 330.877 seconds with four subscribers. The first reader measured 6 ms median, 14 ms p95 and 61 ms maximum. Mean displayed rate was 20.00 fps. Both retention checks passed again. The one-millisecond p95 difference is too small to support a performance improvement claim.

## Reproduce the comparison

Use Node 24.2+ and npm in a full checkout with history. These commands use temporary paths and keep the checked-in evidence unchanged. The historical source is an authentic archived snapshot imported on December 12. See the [history record](HISTORY.md).

```sh
npm ci
npm run build
scratch=$(mktemp -d)
mkdir "$scratch/baseline"
git archive 4635e446af725c0e9d38d8fe609a43cb8e966504 | tar -xf - -C "$scratch/baseline"
(cd "$scratch/baseline" && npm ci && npm run build)
node tools/compare.mjs "$scratch/baseline" "$scratch/replay.json" --phase4
node tools/light.mjs "$scratch/baseline" "$scratch/light.json"
```

A fresh GitHub clone of revision 8618f6f rebuilt both readers on December 12 with Node 26.8.1. The fresh light report matched byte for byte. The replay report matched after omitting the p50 and p95 timing fields. Results include seed lists, matrices, counts and runtime version. The generated classification counts should reproduce. Timing will vary. Run `node tools/bench.mjs` with the local studio running to check browser behavior. Run `BENCH_SECONDS=330 npm run bench:stream` to measure four subscribers on an isolated loopback server.

## What remains unmeasured

The participant owns temporal feature extraction, transition confirmation and the physical evaluation design. The new [Device test panel](PHYSICAL_TESTING.md) records user-labeled intervals. Its training fixtures and simulated browser camera have no standing as physical results. There are no measured outcomes for camera detection latency, real device accuracy, customer savings or sponsor benefit. See the [evidence ledger](BENCHMARKS.md), [rubric](RUBRIC.md) and [AI record](../AI_USAGE.md).
