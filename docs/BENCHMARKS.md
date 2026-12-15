# Evidence ledger

[Final paired evaluation](FINAL.md) includes negative outcomes, [per-class evidence](FINAL-evaluation.json), [phase and transition trials](TIMING.json) and matched delivery traces. Keep the previous experiments below separate.

## December 14 · Local color review

A [frozen prototype model and validation policy](ADAPTIVE-PLAN.json) yielded 675 correct out of 720 in hybrid review versus 583 for the primary on those same synthetic crops. Of 300 unknowns both falsely accepted 23. The model alone reached 681 correct but missed more known colors. [Methods, limitations and per-task results](ADAPTIVE.md) · [Raw metrics](ADAPTIVE.json). Training used no sponsor credits. This is a separate generated distribution from the earlier optical holdout below.

## PhoticAPI · December 12–13, 2026

[Current held-out comparison](#frozen-candidate-3f2b003-vs-d7d2c10) · [Generation protocol](#photicapi-evaluation-protocol) · [Raw holdout](PHOTIC-LIGHT.json) · [Raw replay](PHOTIC-REPLAY.json)

The [controlled optical bench](PHOTIC-CONTROLLED.json) ran in foreground Chrome 158 on Apple Silicon. Position within two pixels and color or rejection each passed 48/48, cover 1/1, dial within 0.5 units 31/31 and aligned strings 20/20. On 48 single-lamp frames, registration, crop and classification took 5.2 ms median and 17.2 ms p95. Six UI rate samples averaged 20.13 fps at a target of 20. These few, generated cases are regression checks.

### Delivery and scheduling

With the companion on loopback, a visible 800×480 fixture and eight overlapping regions, four SSE readers in a separate Node process saw identical, ordered IDs in each run. One region had labeled examples. Seven were deliberately untrained. Each event contains the browser creation time. The following delays end when the first subscriber parses the message. They exclude camera acquisition and recognition. Rate is the mean of sampled UI rates.

| Run | Seconds | Events per reader | Median | p95 | Max | FPS |
|---|---:|---:|---:|---:|---:|---:|
| [Phase 4 reference](SOAK_PHASE4_REPEAT.json) | 330.877 | 2,584 | 6 ms | 14 ms | 61 ms | see trace |
| [PhoticAPI under heavy host load](PHOTIC-STREAM.json) | 330.926 | 2,584 | 29 ms | 15,083 ms | 23,622 ms | 19.50 |
| [Instrumented repeat](PHOTIC-REPEAT.json) | 121.466 | 952 | 12 ms | 229 ms | 2,172 ms | 19.71 |
| [Lower host load, Dec 13](PHOTIC-LOWLOAD.json) | 120.896 | 944 | 7 ms | 12 ms | 16 ms | 20.01 |

The long run retained the latest 2,000 events on the server and after a browser reload. Multi-second delays occurred while the host was heavily loaded. The repeat started the ordered publish before rendering the log and added diagnostics. The one-minute host load was 234 at the start and 173 at the end. The receiving process’s 20 ms timer hit a 715 ms maximum. Each reader still received 14 events more than a second late.

On December 13 the same instrumented code ran for another two minutes. The one-minute host load went from 4.06 to 4.22. The four readers received the same 944 unique IDs in order, with p95 delays of 12, 13, 13 and 14 ms. The largest delay across all readers was 18 ms. The server and reloaded browser retained 944 observations. The different loads and durations prevent attributing the improvement to a code change. Check timestamps and discard stale observations for time-sensitive applications. Never treat this as a safety mechanism.

Memory snapshots in the reports include Chrome JS heap, DOM and listeners and server RSS before forced collection. They do not bound total media memory or exclude a leak. The browser caps trace windows at 140 samples and plots at 240 values, and each region stores up to 50 examples. Event history retains 2,000 per profile. The publisher bounds its queue, fails closed on backlog and filters metadata. Work runs in the foreground. Camera loss, replay seeking, background suspension and other work on the machine can interrupt capture. Physical mobile performance and prolonged unattended operation are unverified.

Reproduce on an otherwise idle host. Run `npm run bench -- docs/your-run.json` with the local studio already running, or choose a private output outside the repository. For the stream use `BENCH_SECONDS=330 npm run bench:stream -- /tmp/photic-stream.json` and repeat with 120 seconds. The tool launches its own loopback server. The current harness also reports per-client delay and reader scheduling. Do not overwrite the archived results.

## Phase 4 release · historical

[Engineering report and reproduction](PHASE4.md) · [New light test](LIGHT.json) · [Original regression set](RECOVERY.json) · [Controlled browser run](CONTROLLED_PHASE4.json) · [Streaming run](SOAK_PHASE4.json) · [Post-filtering repeat](SOAK_PHASE4_REPEAT.json)

The [fresh light evaluation](LIGHT.json) reached 6,817 correct of 7,200. Dim matches rose from 661 to 896 of 1,200. Counts of false accepts held at 79 of 4,800 unknowns. These are synthetic crop classifications. A hardware report must follow the participant's [evaluation decisions](#physical-evaluation--participant-design-required). Capture with [Device test](PHYSICAL_TESTING.md) and keep identifiable files off GitHub.

| December 12 software checks | Result | Scope |
|---|---|---|
| TypeScript, Biome and Node | Type check, build and lint passed. 32 tests passed and six conditional cases skipped | Hooks remain inactive |
| Chrome | 36 scenarios passed | Generated camera and replay fixtures, input denial and loss, studio, Judge Mode, rules, report, tutorial, HTTP, streaming, MCP and recovery |
| Automated accessibility | No violations reported in 17 screen states for the selected axe WCAG A and AA tags. Five viewport widths per state checked for overflow | Additional Judge tour coverage at eight widths. Manual screen reader and real phone checks outstanding |
| Browser-only release | File and HTTP each passed in Chrome 158, WebKit 26.5 and Firefox 157 | Six runs, opt-in browser event read, restart and no secondary requests. No hosted origin tested |
| Local runtime | Extracted package passed. WebKit and Firefox passed narrow studio checks | Mobile-sized desktop views |
| GitHub reproduction | Clean installation at 8618f6f, build, lint, unit tests and extracted runtime passed. Both paired comparisons reproduced from the published snapshots | macOS arm64, Node 26.8.1 and npm 11.19.0. Timing fields excluded from replay equality |
| Optional integration | Ten Python checks passed using local mocks. Dependency check passed | No Adaption calls, credentials or sponsor results |

The first full Chrome run passed 36 cases. A later clean-clone run on c0263f9 exposed a test-reader race, with 35 passes and one failure. A stream heartbeat arrived between the connection message and the expected rule event. Two test clients had assumed one whole event per network chunk. The [shared test reader](../tests/stream.mjs) now buffers UTF-8, ignores comments and checks the first complete event. A deterministic test covers split bytes, combined events, malformed data and early close. Both affected browser scenarios passed three consecutive runs each. The application's stream transport was unchanged.

The regression command is `npm run e2e`. Use `npm run test:public` for both standalone paths and `npm run audit:release` to inspect tracked files and historical objects against the release filters. A passing automated audit does not certify accessibility, privacy or security. The previous release records below preserve their original measurement scopes.

## Phase 3 evidence

See the [paired comparison, engineering audit and reproduction commands](PHASE3.md) for the December 12 seeded stress cases and four-client foreground sessions. [Judge Mode](JUDGES.md) shows the saved independent results and can run the in-browser controlled checks. The release [controlled bench](CONTROLLED.json) and [repeat monitoring run](SOAK_REPEAT.json) are also available. The earlier figures below belong to a different workload. Keep the two sets separate.

## Phase 2 measured software behavior

The saved observations below come from a local synthetic run on an Apple Silicon Mac using Node 26.8.1 and foreground Chrome 158.0.8127.108. Component and transport measurements were made on December 11, 2026 in Chicago. Both [optical results](SYNTHETIC.json) and [delivery results](STREAM.json) are available as JSON. These are development checks on generated inputs. No physical device, human experiment or sponsor model has been evaluated.

| Check | Observed result | Scope |
|---|---:|---|
| Position within two source pixels | 48/48 | Generated translated supply at 800 × 480 with a textured reference |
| Correct class or requested rejection | 48/48 | Same frames and artwork. Green and red were known. Blue and covered were expected to abstain |
| Blocked scene rejected | 1/1 | One severe synthetic occlusion with scene lock |
| Aligned digit strings | 20/20 | Four cells, 12.40–12.49 at two brightness settings |
| Centered dial within 0.5 unit | 31/31 | −135° through 135° in 9° steps. Maximum absolute error about 0.0134 on the generated 0–100 scale |
| Registration, crop and classification | 2.40 ms reported median, 3.70 ms p95 | Single LED over 48 processed inputs. Excludes capture, fixture rendering, event delivery and training |
| Foreground rate, one region | 20.13 fps mean | Six displayed rates at 1.1-second intervals, 20 fps target |
| Foreground rate, eight regions | 20.01 fps mean | 120 displayed rates over 120.798 s. One taught LED, seven overlapping untrained regions, scene lock on |
| Browser event to separate SSE client | 5 ms median, 9 ms p95, 16 ms max | Same machine, integer wall milliseconds from event creation to receipt. Includes browser and loopback transport. Excludes waiting for recognition or scheduled logging |
| Stream reconciliation | 944 unique IDs matched all 944 server records | Eight regions. Stored browser count verified after reload. No assertion of guaranteed future delivery |

The optical harness uses known inputs from [the generated scene](../src/simulation.ts) and the same render used for the color references. It cycles brightness through 60%, 78%, 92% and 100%, uses bounded seeded noise of 0, ±5 or ±10 levels and horizontal offsets from −16 to 16 pixels. The independent code path for registration tests additional two-axis shifts and excessive motion. The pulse generator checks five frequency settings from 0.5 to 8 Hz at 10%, 25%, 50% and 90% duty. Those verify generated pulse widths and sampling inputs only. The participant's timing estimator is inactive.

The optional spatial outlier check was exercised separately using synthetic examples and a dimmed image. It was off for the stored optical timing run. The fixed inputs make regressions easy to spot. They also constrain the problem heavily. The digit generator shares expected segment geometry with the decoder. The dial was drawn to match the reader's optical assumptions. The reported median uses the middle order statistic at zero-based index 24 for 48 timings. Latency and throughput depend on browser load. There is no hardware accuracy estimate, statistically independent validation, proof of all-day reliability or evidence that a general instrument can be read.

## Reproduction

Use the [source setup](DEPLOYMENT.md) with Chrome installed. With the default server running, open **Lab → Run checks** or run the two commands below from another terminal. Save a dated copy before replacing any earlier evidence. The second command starts an isolated local server on port 4396.

```sh
mkdir -p datasets
node tools/bench.mjs datasets/optical-repeat.json
node tools/stream-bench.mjs datasets/stream-repeat.json
```

Run `npm run check`, `npm run lint`, `npm test`, `npm run e2e` and `npm run test:package` from the checkout. The default suite uses isolated Playwright contexts and Chrome's fake camera. The generated VP8 replay in [tests/fixtures](../tests/fixtures/colors.webm) is six seconds at 320 × 180 and 15 fps, split between solid red and blue. Browser speech, audible output and operating-system notifications use intercepted interfaces. The [browser tests](../tests/studio.spec.mjs) launch a real Node MCP child against the live test API. One browser test intercepts the two participant imports and supplies fixed outputs. That test verifies transport and presentation only. Neither participant algorithm is part of the installed fixture.

Install the matching Playwright Firefox and WebKit binaries for `npm run test:compat` or provide FIREFOX_PATH and WEBKIT_PATH pointing at existing Playwright executables. It opens a narrow 390 × 844 viewport on the default local server. Run `.venv/bin/python sponsor/test_adaptive.py` after [optional SDK setup](ADAPTION.md). No live sponsor call is needed. Recreate screenshots with `node tools/preview.mjs` and the captioned Judge Mode clip with `node tools/judge.mjs`. The earlier studio recording uses `node tools/walkthrough.mjs`. The latter needs Playwright's video encoder and FFmpeg with libx264.

## Defects encountered

- Replay seek initially mixed the playhead and decoded sample timestamps. The interface now shows the playhead and keeps decoded media time for analysis when available.
- A coarse angular maximum biased the centered dial. A refined weighted needle position improved the fixture. Off-axis dials, alternate colors and nonlinear scales remain outside scope.
- Two windows could race during profile handoff. Exclusive locks now wait briefly for a release. The duplicate-window and fixed-interface checks passed five consecutive repetitions each.
- A long interruption caused a capture test to exceed its deadline. The studio now cancels an incomplete example and resets working buffers after a processing gap longer than 1.5 seconds. The holdout and simulated-resume checks each passed three consecutive repetitions.
- The scorer originally changed the macro F1 denominator when one model predicted an extra class. It now averages the classes with ground-truth support, preserving false predictions in the matrix.
- A transport harness initially raised a stream error during cleanup. The reader now explicitly cancels its subscription before aborting.

## Physical evaluation · participant design required

Choose the questions, definitions, recording groups, trial counts, reference clocks and scoring procedure yourself. Use [physical operating instructions](PHYSICAL_TESTING.md) and [the scoring interface](ADAPTION.md). Complete the design section **before** collecting final evidence. Preserve failures and denominators, including abstentions.

| Decision or result | Participant record |
|---|---|
| Question, hypotheses, success criteria and baseline revision | Pending |
| Devices or controlled scenarios, camera, mount, settings and provenance | Pending |
| Independent recording groups, repetitions and split rationale | Pending |
| Source of truth, ambiguous intervals, alignment policy and evaluation units | Pending |
| Light, distance, movement, occlusion, unfamiliar patterns and controls | Pending |
| Freeze point, intended analyses, exclusions and treatment of invalid output | Pending |
| Accuracy, confusion matrix, per-class precision and recall, macro F1 | Unmeasured |
| Unknown rejection, false events per unit time, missed event rate | Unmeasured |
| Detection latency, throughput, reading error, time to onboard | Unmeasured |
| Matched baseline and candidate including per-condition results | Unmeasured |
| Failure cases, uncertainty, proposed corrections and retest evidence | Pending |

**Time alignment.** Use source-relative sample_ms for frame alignment. UTC timestamp marks event creation. A seek or reconnect can restart the source clock. Scheduled observations are sampled about once per source second per region. Use raw example sequences for debugging. A scheduled observation is not confirmation. Save the whole event log before retention rotates it.

## Phase 3 regression record · December 12, 2026

| Suite | Actual outcome | Boundary |
|---|---|---|
| TypeScript checks, production compile and Biome lint | Passed | No type or lint diagnostics in the final run |
| Node tests | 28 passed, 4 skipped, 0 failed | Four participant cases await the temporal and transition hooks. They cover irregular sampling, clock offsets, a spike and independent regions |
| Playwright Chrome | 29 passed, 0 failed | Camera path uses fake media. Includes Judge Mode, database migration, interrupted enumeration, delivery authorization, real loopback subscriptions, all seven stdio tools, held-out calibration, profile handoff, interrupted capture, spatial outlier alerts, held numerical rules and fixed participant interface fixtures |
| WebKit 26.5 and Firefox 157 | Both smoke runs passed | Judge Mode, scoped API, evidence, synthetic color, observation log, aligned digits and persistence in narrow desktop-browser viewports |
| Optional Adaption SDK | 9 passed | Mocked SDK requests, approvals, re-quoting, quality evaluation, rate limits, object-store transfer and staged downloads. No external execution |
| Portable runtime | Passed | SHA-256 verified. Extracted to a new directory and exercised Judge Mode, the scoped API, evidence, synthetic recognition, the local event log and dial |
| npm audit | Zero reported vulnerabilities with optional packages omitted | Dependency advisory check only. This does not certify the application |

Screenshots and the captioned clip are representative local runs. The browser regression suite checks narrow and desktop layouts from 320 to 1440 pixels, including eight walkthrough widths. No real mobile device, physical camera, operating-system alert delivery, screen-reader user study, external webhook endpoint, third-party agent application or hosted model was tested.

### PhoticAPI evaluation protocol

The extended generator in `tools/light.mjs` fixes disjoint development and holdout seeds before recognition changes. Run `node tools/light.mjs /path/to/built-phase4 /tmp/report.json develop` for exploration. Reserve `holdout` for the frozen candidate. Use `replay` for the former 7,200 crops. Both readers receive identical pixels at threshold 0.85. Each new device has four colors and two training exposures per label. The extended sets vary crop geometry, lower dim exposures, change the hue offsets and add a lateral obstruction and ambient color wash. Development has 4,800 trials and the holdout has 9,600. The latter includes 3,600 known and 6,000 negative examples. Null is a class in macro F1. These correlated procedural trials measure this generator only. There is no temporal, human or physical evaluation in these scores.

The development run with the candidate below reduced wrong accepts from 118 to 31 and increased dim recovery from 400 to 516 of 600. Neutral offsets and brightness changes can preserve hue while shrinking raw RGB differences. For sufficiently colorful patches the candidate compares channel differences with the taught hue direction and rejects conflicts over 30 degrees. A uniform lamp can use a gain up to 1.85 only with residual at most 0.05 above the former 1.6 limit. The raw 0.26 ceiling, runner-up veto and user threshold still apply. Check quadrant shadows down to mean luminance 10. Low chroma, similar new colors and obstruction that leaves the patch looking like another label remain risks.

### Frozen candidate 3f2b003 vs d7d2c10

|Synthetic split|Reader|Correct|Macro F1|Dim correct / 1,200|False accepts / unknowns|
|---|---|---:|---:|---:|---:|
|[Holdout](PHOTIC-LIGHT.json)|Phase 4|8,973 / 9,600 (93.47%)|0.9178|772|199 / 6,000|
|Holdout|Photic Engine|9,370 / 9,600 (97.60%)|0.9702|1,012|42 / 6,000|
|[Replay](PHOTIC-REPLAY.json)|Phase 4|6,817 / 7,200 (94.68%)|0.9251|896|79 / 4,800|
|Replay|Photic Engine|7,107 / 7,200 (98.71%)|0.9824|1,113|6 / 4,800|

The holdout still has 188 dim misses, 41 accepted unseen colors and one accepted shadow. The replay retains 87 dim misses, three unseen colors and all three shadow errors. No wrong known label occurred on either set. There is no claim that all uncertainty can be detected. Four fresh seeds and new perturbations test generalization within the same simulator, not transfer to household or lab equipment.

## Final timing update

[Revision b896b19 on the same 12 probes](FINAL.md#timing-and-sampling-limits) yielded 11 correct decisions versus four previously. The previously published frequency error is distinct from classifier decisions. An 18 Hz alias remains at 20 fps.
