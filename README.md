# PhoticAPI

[Final engineering evidence](docs/FINAL.md) · [Try the false accept](https://photicapi.vercel.app/#secondLook) · [Physical test](docs/PHYSICAL_TESTING.md)

On 1,200 new **synthetic** lamp crops, the advisory policy got 1,165 right versus 1,137 for the existing hybrid. False accepts fell from 35 to 2 while known-color rejections rose from 28 to 33. No automatic override. The [teammate timing revision](https://github.com/HrishikeshLenin13/PhoticAPI/commit/b896b19) passed 11 of 12 synthetic decisions. Four 2 Hz phases scored 100% similarity. At 20 fps, 18 Hz still appeared as 2 Hz. Hardware validation is pending.

**Give the physical world an API.**

[Try Judge Mode](https://photicapi.vercel.app/#judge) · [Explore the website](https://photicapi.vercel.app/) · [Watch the synthetic walkthrough](docs/judge-demo.mp4) · [Inspect the results](docs/BENCHMARKS.md)

An instrument finishes a job. Its light tells the person beside it, but the software logging the experiment never hears about it. In Photic Studio, frame that light, teach the meaning of a few appearances and let a program subscribe to the observations. The instrument stays intact.

[![PhoticAPI reading the synthetic supply’s green indicator and producing a Ready observation](docs/home.png)](https://photicapi.vercel.app/#judge)

## Try it in under a minute

The [public tour](https://photicapi.vercel.app/#judge) runs on generated pixels in one tab. It needs no account, camera, key or installation.

1. **Observe** · Select Red to trigger a log rule. Choose Covered to see the reader abstain.
2. **Teach** · Blue starts as Unknown. Choose **Record blue · 3s**, switch to Green, then return to Blue. Move the crop away and select **Fit region** to recover.
3. **Connect** · A separate listener in this tab receives the event. Select **Read browser API** for a copy with the event ID, timestamp, label, similarity and measured evidence.
4. **Measure** · Watch the changing seven-segment reading, then select Dial and move the angle. **Advanced** shows saved results and a fresh browser check. **Reset** discards the lesson.

The angled supply display is artwork. Measure renders separate calibrated digit and pointer pixels. The tour computes each result. The state graph preview uses labeled fixtures excluded from events. [Mobile view](docs/judge-mobile.png) · [Judging notes](docs/JUDGES.md) · [Media kit](docs/MEDIA.md)

## The Optical State Compiler

The operator defines the region and its meaning. The Photic Engine compares RGB, quadrant brightness and variation with stored examples. It rejects weak or ambiguous matches, screens for incompatible color direction and tries a bounded exposure correction on uniform lamps. Similarity is a distance score. A downstream program can see why the reader abstained. A numeric region uses separate geometric readers.

```mermaid
flowchart LR
  A[Camera or replay] --> B[Selected region]
  T[Synthetic pixels] --> B
  B --> C[Alignment and sampling]
  C --> D[Examples or calibrated geometry]
  D --> E[Observation or Unknown]
  E --> F[Public in-tab listener]
  E --> G[Studio rules and local log]
  G -->|Share explicitly| H[Loopback companion]
  H --> I[REST / SSE / Photic MCP]
```

The public build accepts only synthetic inputs. Studio adds camera and replay capture, an observational device twin, local persistence, training and held-out examples, a guided device test, rules and opt-in integrations. [Detailed architecture](docs/ARCHITECTURE.md) · [Prior work and differences](docs/RELATED_WORK.md) · [Teaching lab use case](docs/BUSINESS.md)

## Can a second reader help when the first abstains?

[Try a dim lamp](https://photicapi.vercel.app/#secondLook) or choose **Adaptive Intelligence** in Studio. A small local model learned color prototypes from 1,200 synthetic lamp crops. Its suggestions raised correct answers from **583 to 675 out of 720** on a separate synthetic audit, including 103 of 120 dim cases. Both methods falsely accepted the same 23 unknowns. The reviewer leaves device states and automations alone.

[Reproduce the experiment](docs/ADAPTIVE.md) · [Inspect the matrix](docs/ADAPTIVE.json) · [Check the Adaption integration status](docs/ADAPTION.md). These are local results. The optional Adaption training experiment awaits eligibility, funding verification and approval.

## Can it reject a light it has never seen?

We froze [four separate holdout seeds](https://github.com/HrishikeshLenin13/PhoticAPI/commit/d50b955) before the [reader change](https://github.com/HrishikeshLenin13/PhoticAPI/commit/3f2b003). Both readers saw the same generated crops at a 0.85 threshold.

| Synthetic holdout | Phase 4 | Photic Engine |
|---|---:|---:|
| Correct including unknowns | 8,973 / 9,600 | **9,370 / 9,600** |
| Accuracy | 93.47% | **97.60%** |
| Macro F1 including unknown | 0.9178 | 0.9702 |
| Dim matches | 772 / 1,200 | 1,012 / 1,200 |
| False accepts | 199 / 6,000 | 42 / 6,000 |

**188 dim lamps were missed.** The reader accepted 41 unfamiliar colors and one partial shadow. On the separate, previously used 7,200-crop set, accuracy went from 94.68% to 98.71% and false accepts fell from 79 to six. These are simulator results. Physical-device accuracy remains unknown.

A loaded 330-second run delivered the same 2,584 event IDs to four local subscribers, but first-reader delay reached **15,083 ms p95**. Two shorter repeats measured 12 ms median and 229 ms p95 under load, then **7 ms median and 12 ms p95** with lower host load. These numbers cover event creation to local receipt only. Check timestamps before acting. Never rely on the prototype for safety, medical, security or emergency decisions.

[Holdout matrix](docs/PHOTIC-LIGHT.json) · [Replay](docs/PHOTIC-REPLAY.json) · [Controlled optics](docs/PHOTIC-CONTROLLED.json) · [Loaded stream](docs/PHOTIC-STREAM.json) · [Repeat](docs/PHOTIC-REPEAT.json) · [Lower load](docs/PHOTIC-LOWLOAD.json)

## Run Photic Studio

Use Node 24.2+ and npm. From a new directory run

```sh
git clone https://github.com/HrishikeshLenin13/PhoticAPI.git
cd PhoticAPI
npm ci
npm start
```

Open [Photic Studio](http://127.0.0.1:4317/#devices). Choose **Try demo** for a saved fixture or **New device** for a camera or video. Keep the server terminal private. Profiles stay in this browser on this origin. Sharing starts off. The [device guide](docs/PHYSICAL_TESTING.md) covers independent references, numeric agreement, rejected observations, interrupted trials, reports and consent.

[![Photic Studio monitoring a synthetic signal](docs/studio.png)](docs/synthetic-demo.mp4)

[Teaching](docs/teaching.png) · [Signal history](docs/signal.png) · [Twin](docs/twin.png) · [Event inspector](docs/inspector.png) · [Developer](docs/api.png) · [Device test](docs/field.png) · [Tutorial](docs/tutorial.png)

### Studio shortcuts

| Task | Controls |
|---|---|
| Find a command or saved device | ⌘ K or Ctrl K, then ↑ ↓ and Return. Escape closes the sheet |
| Toggle the sidebar | ⌘ `\` or Ctrl `\` |
| Switch workspaces | Option or Alt and 1–8 outside text fields |
| Resize an open pane | Drag a divider or focus it and use ← →. Enter or a double-click restores its width |
| Inspect a reading | Open Event log and expand a row for its JSON |
| Open camera and region actions | Right-click the viewport or use the toolbar’s ••• button |

On smaller screens, open the sidebar to search saved devices. On phones the signal inspector follows the camera.

### Read an event

In the public tour console run `window.photicAPI.events(1)`. In **local Studio**, choose **Developer → Enable sharing**. In a second macOS zsh terminal, run the first line, paste the private server token at the silent prompt, then run the other lines. Start monitoring to receive new events.

```sh
read -rs STATELENS_TOKEN
export STATELENS_TOKEN
curl --noproxy '*' -fsSN -H "Authorization: Bearer $STATELENS_TOKEN" http://127.0.0.1:4317/stream
```

Press Ctrl-C, run `unset STATELENS_TOKEN`, then disable sharing and disconnect. Legacy names for keys, schemas and headers preserve compatibility. [JavaScript, Python, curl and MCP](docs/API.md) · [Private operation and distribution](docs/DEPLOYMENT.md)

## Reproduce the experiments

From the checkout after `npm ci`, use a clean temporary directory for the earlier release.

```sh
npm run build
baseline=$(mktemp -d)
git archive d7d2c10 | tar -x -C "$baseline"
(cd "$baseline" && npm ci && npm run build)
node tools/light.mjs "$baseline" "$baseline/holdout.json" holdout
node tools/light.mjs "$baseline" "$baseline/replay.json" replay
cmp "$baseline/holdout.json" docs/PHOTIC-LIGHT.json
cmp "$baseline/replay.json" docs/PHOTIC-REPLAY.json
BENCH_SECONDS=120 npm run bench:stream -- "$baseline/stream.json"
```

For the browser suite install Chrome and the Playwright engines. Leave the local server running for compatibility and the optical bench. Use separate terminals as needed. Run the stream test separately from other browser workloads.

```sh
npx playwright install firefox webkit
npm run check && npm run lint && npm test
npm run e2e
npm run test:compat
npm run test:package
npm run test:public
npm run review:layouts
npm run verify:site
npm run audit:release
npm run bench -- "$baseline/controlled.json"
```

The portable judge file is generated at `release/PhoticAPI-Judge.html`. [Release notes and risk review](docs/RELEASE.md) · [Evidence and scope](docs/BENCHMARKS.md)

## Authorship and limits

OpenAI Codex generated most of this prototype, tests, fixtures and release materials under participant direction. The [personal modules](personal) are active in local Studio through team commits `e804871`, `0e4d87e` and `b896b19`, which credit GitHub Copilot. The public tour isolates these hooks. The independent physical experiment, real-device film and final participant review remain outstanding. No Adaption training run or sponsor performance is claimed.

[AI assistance](AI_USAGE.md) · [Development history](docs/HISTORY.md) · [Personal workshop](docs/BUILD_YOUR_CORE.md) · [Submission checklist](docs/HANDOFF.md) · [Rubric evidence](docs/RUBRIC.md)

During the competition the participant owns the reserved engineering work. Report defects with synthetic reproductions and omit device exports, footage and secrets. The repository is public for review. No separate open-source license has been selected.
