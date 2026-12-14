# Adaptive Intelligence · December 14, 2026

[Inspect a crop](https://photicapi.vercel.app/#secondLook) · [Frozen plan](ADAPTIVE-PLAN.json) · [Audit including class precision, recall and confusion](ADAPTIVE.json) · [Adaption feasibility and eligibility](ADAPTION.md)

**A local prototype classifier recovered 92 correct answers from the Photic Engine’s abstentions.** The comparison scores suggested colors on synthetic images. No human decisions were scored. The application never substitutes suggestions into observations, transitions, calibration or automations. The baseline did accept 23 unknown appearances, and that carried through unchanged. The experiment used zero sponsor credits. No Adaption checkpoint, hardware accuracy or user study result is claimed.

## See the decision

In local Studio select **Try demo → Adaptive Intelligence** or press Option/Alt 8 outside an input. The first synthetic crop is dim amber. Inspect the measured RGB, quadrant brightness, deviation and primary rejection. The reviewer suggests amber. Compare **Mixed**, where the model abstains, and **Steady**, where it skips secondary inference. A manual accept or reject stays in device-session memory. Clear it to undo the review. Under **Monitor**, select Blue on the generated supply and return to Adaptive Intelligence to inspect a frozen, uncertain observation. Live source previews show the average color only.

The public example uses recorded primary results, actual generated pixels and browser-side local prototype inference. The private controls, paired report loader, checkpoint bridge and personal hooks stay out of the static review path.

## Paired synthetic audit

The [freeze commit](https://github.com/HrishikeshLenin13/PhoticAPI/commit/b1712b0) preceded this audit. All methods saw the same 720 lamp crops. The simple rule uses fixed RGB ratios. Photic Engine uses one clean reference each for red, green and amber with a 0.85 threshold. Both learned comparisons use the same fitted model. Hybrid review invokes it only on eligible abstentions.

| Method | Correct | Macro F1 | Dim correct | Unknowns rejected | Coverage | Abstention | False positive | False negative | p50 / p95 µs |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Fixed channel rule | 606/720 | .8523 | 119/120 | 187/300 | 73.89% | 26.11% | 37.67% | 0.24% | 0.42 / 0.54 |
| Photic Engine | 583/720 | .8129 | 31/120 | 277/300 | 45.69% | 54.31% | 7.67% | 27.14% | 2.46 / 13.79 |
| Local prototypes alone | 681/720 | .9451 | 94/120 | 300/300 | 52.92% | 47.08% | 0% | 9.29% | 16.88 / 48.75 |
| Hybrid review | 675/720 | .9406 | 103/120 | 277/300 | 58.47% | 41.53% | 7.67% | 5.24% | 9.17 / 33.29 |

Accuracy counts correct rejection. Macro F1 weights the four classes equally. Coverage means a color was returned. False positives are known colors assigned to unknowns. False negatives are abstentions among 420 known lamps. Wrong-color assignments among known lamps were zero. Latencies are single-run Node measurements after sampling, excluding capture, browser drawing, transport and human review. Sub-millisecond measurements are sensitive to timer resolution, system load and warmup.

Of 345 eligible reviews, 92 recovered a known color and none added an error here. Hybrid review still missed 22 known colors. The primary errors on mixed lamps (15) and unfamiliar colors (8) survived because the primary was confident. Prototypes alone scored higher overall, but missed 17 more known lamps. The simple ratio rule recovered more dim lamps at the cost of 113 false positives. This tradeoff is why automatic overrides remain disabled. The experiment shares a generator across disjoint groups, so performance on different optics may be much worse. The earlier 9,600-crop holdout used another generator and class mix. Never compare percentages across the two tests as a gain.

## Data and reproduction

The seeded [generator](../tools/optical-data.mjs) creates 12 lighting and interference variants per group. Each group has its own camera bias, ambient light and seeded variations. The seven known conditions span steady, dim, very dim, overexposure, glare, noise and background interference. Partial obstruction, two-color mixtures, unfamiliar colors, reflection and unlit lamps have null targets by policy. Each 16 × 16 RGBA image yields eight rounded measurements. Only those measurements enter the prompt. No identifiers, source conditions, split names or ground truth enter the model input.

The splits are 100 training groups, 30 validation groups and 60 independent local audit groups. A separate 60-group final partition is reserved for a frozen base and trained pair. It has not been generated or scored. The pipeline rejects duplicate groups across partitions, exact duplicate lamp pixels or measurement vectors, and any attempt to train on a held-out partition. The raw two-column training JSONL contains 1,200 distinct examples. Its SHA-256 is `6498b86a5e6791d7e2bde53b2b758d87e7158772dda1338b9e3d7a0e28f5ba8b`.

The [fitter](../tools/experiment.mjs) normalizes channel strengths, retains intensity and spatial evidence, then runs 16 Lloyd updates from 12 deterministic farthest-first centers per target including unknown. On validation, 16 radius and margin pairs competed on macro F1 subject to no increase in false accepts. The selected radius was 0.32 and distance margin 0.15. The training fingerprint identifies the local model. The decisions and held-out hashes are reproducible. Latencies vary.

From the project root after `npm ci`, use a fresh output directory. No credentials are needed.

```sh
npm run build
dest=$(mktemp -d)
node tools/experiment.mjs prepare "$dest"
node tools/experiment.mjs audit "$dest"
node tools/weights.mjs --check
node --test tests/experiment.test.mjs tests/checkpoint.test.mjs
python3 sponsor/adaptive.py plan --file "$dest/train.jsonl" --rows 1200
```

The prepared development checkout uses `datasets/adaptive/`. Keep this directory private. The commands refuse to overwrite results. Only the train file is a candidate for a separately approved transfer. The manifest, audit, raw images and instrument data are local. The offline planner verifies schema and hash. It cannot authorize spending.

### Separate stress tasks

Each source also yields a 61-sample blink trace, a 48 × 48 seven-segment digit and a 96 × 96 red-needle dial. The instrument files hold time-stamped features or base64 RGBA images. These use the installed timing module and existing numeric readers. Their outputs are excluded from color training and scores. On 60 audit groups each, blink frequency was within 0.2 Hz on 57, with three abstentions. The display reader returned 47 correct digits and abstained on 13. All 60 dials were within 2°, with mean absolute error 0.242°. These are generated targets only.

## After a separately approved AutoScientist run

Follow the [eligibility and pricing gates](ADAPTION.md) first. Download and verify the matching base and trained checkpoint on a trusted computer. Serve each locally without forwarding, using the same prompt template and compatible inference settings. Configure the following environment variables with the exact runtime IDs and the actual experiment record. The companion accepts only IPv4 loopback ports 1024–65535.

- `PHOTIC_CHECKPOINT_REVIEWED=local-only` attests that the operator reviewed both runtimes.
- `PHOTIC_CHECKPOINT_PORT`, `PHOTIC_CHECKPOINT_MODEL`, `PHOTIC_CHECKPOINT_RUN` identify the trained runtime. The run identifier is operator-supplied. Matching a served model ID cannot authenticate weights.
- `PHOTIC_BASE_PORT` and `PHOTIC_BASE_MODEL` identify the untuned baseline. Use distinct served IDs.

Restart Studio with `npm start`. Check connection, expand **Verification, privacy and limits**, set a tab allowance and consent once for the selected observation. The companion accepts at most 20 manual attempts per process, one at a time. It sends eight numeric measurements inside the fixed prompt, with no image, credentials, user text or device metadata. A failure preserves the primary result. Disagreement keeps the suggestion unknown. The manual bridge does not start or pay for a hosted service.

For batch evaluation run `node tools/checkpoint.mjs datasets/adaptive/validation.jsonl datasets/adaptive/paired-validation.json`. This explicitly runs both local models for every row, with no UI request cap. Errors abort the report. After freezing settings, repeat with `audit.jsonl` and a fresh output path. In Studio choose **Open paired audit** to verify the audit input digest and recompute comparisons. Imported predictions are operator-supplied. The checkpoint hybrid scores the checkpoint as the secondary alone, separately from the stricter live agreement rule.

Use the untouched final partition once only after freezing the two models, generator, prompt, decision policy and run record. Set `PHOTIC_FROZEN_RUN` to the reviewed experiment ID, run `PHOTIC_FROZEN_PAIR=approved node tools/experiment.mjs final`, then `node tools/checkpoint.mjs datasets/adaptive/final.jsonl datasets/adaptive/paired-final.json`. Keep the final report separate from the example viewer. Record actual sponsor costs from the billing receipt and report all failed attempts.
