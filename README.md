# StateLens

**Give the physical world an API.**

A program can miss the one detail that matters at a workbench. The light on the front panel has turned green. StateLens lets you draw a box around that light, teach it a name and receive a typed observation from another program. The camera stays outside the machine.

[![Judge Mode sampling a generated power supply](docs/judge.png)](docs/judge-demo.mp4)

[Open Judge Mode locally](http://127.0.0.1:4317/#judge) · [Watch the synthetic walkthrough](docs/judge-demo.mp4) · [Engineering report](docs/PHASE3.md) · [API and MCP](docs/API.md) · [Measured results](docs/BENCHMARKS.md) · [AI disclosure](AI_USAGE.md)

**Phase 3 status** — The local application recognizes steady visual appearances, aligned seven-segment readings and a constrained dial. It can publish observations and run alerts. The participant still owns blink recognition, confirmation of changes and the evaluation design. Physical accuracy, onboarding time and sponsor benefits are unmeasured. This is a development build for observation only. Keep it out of safety-critical workflows.

## Start in a terminal

Use Node 24.2+ with npm. The development machine ran Node 26.8.1 on Apple Silicon. From the project folder run

```sh
npm ci
npm start
```

Open [127.0.0.1:4317](http://127.0.0.1:4317/) and keep the terminal open. No camera or account is needed for the demo. Once installed, the core app runs without internet. Use the same browser, hostname and port to return to saved work. The optional local agent bridge and event stream need the private token in your server terminal. See [deployment and recovery](docs/DEPLOYMENT.md) for the portable runtime, optional environment settings and troubleshooting.

## Judge Mode in 30 seconds

Select **Judge Mode** for an in-memory demonstration. Switch to Red to fire the Warning log rule. Cover the light to see an unknown. Choose Teach and record three seconds of Blue under your own label. Switch colors, draw a different crop, then use Fit region to restore it. The tilted supply display is artwork. Measure uses a separate live seven-segment input and a dial you can move.

**Connect** sends only this synthetic feed to the companion after you opt in. Inspect the actual HTTP response and compare an event ID. **Evidence** presents the saved stress run, a separate browser check you can execute yourself and a graph fixture excluded from live events. The session leaves no saved profile. See [the walkthrough and Q&A](docs/JUDGES.md), [mobile view](docs/judge-mobile.png) and [desktop evidence](docs/evidence.png).

| Synthetic evidence | Observed in the paired Phase 3 run |
|---|---|
| Independent color and rejection crops | 3,521 / 3,600 correct, macro F1 0.9789. All 79 misses were dim |
| Noisy digit values and offset dials | 705 / 720 numerical values correct, 15 abstentions. 540 / 540 dials within one unit |
| Four simultaneous readers over 330 seconds | 2,576 ordered events per client. On the first reader, 7 ms median and 13 ms p95 from local event creation to receipt |

These figures measure generated inputs and local transport only. [Compare both builds, the failure cases and memory samples](docs/PHASE3.md). The participant’s physical experiment is outstanding.

## Explore the full studio

1. Choose **Try demo**. The generated supply has two labeled reference colors. Switch Green to Red and then Blue. The studio should show Ready, Warning and Unknown in order.
2. Keep Blue selected. Enter **Standby** and select **Record 3s**. Switch away and back. Open **Compare learned states** to see how far apart the spatial signatures are.
3. Select **Lock scene**. In **Simulate conditions**, shift the scene 12 pixels, lower the light to 68% and add 8 levels of noise. Check the offset and live result. Block the scene, inspect the rejection, reset the fixture and unlock.
4. In **Automations**, choose the LED, **Label observed**, Standby and **Log alert**. Add the rule and start monitoring. Inspect Recent alerts and expand a real event in **Event log**. Repeating observations can trigger again after the cooldown.
5. Choose **Digits** or **Dial** in Monitor. The generated fixtures have known geometry. The angled product illustration is decorative. Check the measured value, plot, range and filtered CSV. **Pulse** generates input for sampling checks. Frequency recognition awaits participant code.
6. Use **Developer → Enable sharing**. Follow [the client guide](docs/API.md) to inspect a live feed in another process. Turn sharing off when done. **Lab → Run checks** measures the included synthetic cases on your own machine. The optional state graph preview is a separate labeled fixture that never enters history.
7. Choose **Devices** to return. A demo creates a persistent local profile. Export it or delete it when finished. For a real device see the [camera and recording checklist](docs/PHYSICAL_TESTING.md).

## What the software does

| Area | Working behavior | Boundary |
|---|---|---|
| Capture | Silent webcam, supported local video, generated scenes, input selection, resize, seek and source-loss handling | Foreground browser required. Camera permissions, hardware and codecs vary |
| Optical State Compiler | Up to eight normalized regions, example capture, class inspection, single-frame similarity, uncertainty reasons, LED suggestions, optional scene registration and per-label spatial outlier checks | Similarity is a distance score. It is not a calibrated probability. The scene lock compensates for small translations and moderate global brightness changes |
| Instruments | Equal-cell signed and decimal seven-segment templates with polarity and contrast controls, centered red-needle linear gauges, plots and exports | No general OCR. A valid mask can still be a wrong reading. Check alignment |
| Device twin | Per-region observations, quality and recent history, confirmed-state duration and graph when decisions exist | A record of observations. It cannot simulate internal behavior or control a device |
| Automation | Rules, holds, cooldowns, log, visual, voice, browser and audible alerts, optional signed webhook, fresh labels from another open device | State-specific rules require the participant machine. Multi-camera operation depends on hardware and the browser |
| Integration | Per-device schema, authenticated REST and SSE, seven read-only MCP tools, calibration import and export | Loopback, trusted user, bounded history. Imported profiles have new IDs and disabled rules |
| Research | Reproducible optical and stream checks, condition-specific comparisons, offline data checks, gated Adaption SDK tooling | No live sponsor jobs, paid usage or real-world evaluation |

## System boundary

```mermaid
flowchart LR
    C[Camera or local replay] --> P[Canvas and regions]
    S[Explicit synthetic input] --> P
    P --> V[Spatial readings and rejection]
    P -.-> T[Participant timing module]
    T -.-> V
    V --> O[Observations]
    V -.-> M[Participant state machine]
    M -.-> D[Confirmed decisions]
    O --> E[Rules and event log]
    D --> E
    E --> B[IndexedDB and file exports]
    E -->|Opt in| L[Loopback companion]
    L --> A[REST / SSE / MCP]
    L -->|Optional signed rule| H[Approved HTTPS receiver]
```

The [architecture notes](docs/ARCHITECTURE.md) describe feature scaling, retention, trust boundaries, clocks and how to add the participant modules. Profiles and logs can reveal operational details. Only enable sharing with trusted clients. Source frames are processed locally. The optional sponsor CLI works from separately reviewed files.

## Reproduce the checks

```sh
npm run check
npm run lint
npm test
npm run e2e
npm run test:package
```

Install Chrome for the browser checks. Playwright uses a fake media device and a generated video. The tests create isolated servers on ports 4398 and 4397. Four contract tests are intentionally skipped until the participant supplies their algorithms. With the default app running, use `npm run bench` and `node tools/preview.mjs`. Run `BENCH_SECONDS=330 npm run bench:stream` for the four-subscriber transport check on 4396 and `npm run stress -- 916247` for one generated seed. See [verification instructions](docs/BENCHMARKS.md) for cross-browser smoke tests, the captioned recording, exact measurements and limitations.

## Project guide

- [Judge questions](docs/JUDGES.md) · [Paired synthetic measurements](docs/PHASE3.md) · [Local API proof](docs/judge-api.png) · [Full studio](docs/studio.png) · [Earlier studio walkthrough](docs/synthetic-demo.mp4)

- [Participant engineering handoff](docs/BUILD_YOUR_CORE.md) · [Physical verification](docs/PHYSICAL_TESTING.md) · [Adaption and scoring](docs/ADAPTION.md)
- [Prior work](docs/RELATED_WORK.md) · [Commercial hypotheses](docs/BUSINESS.md) · [Judging evidence](docs/RUBRIC.md) · [Submission draft and checklist](docs/SUBMISSION.md)
- [Landing page](docs/home.png) · [Phone layout](docs/phone.png) · [Mobile studio](docs/mobile.png) · [Profiles](docs/devices.png) · [Automation](docs/rules.png) · [Graph fixture](docs/graph.png) · [Developer](docs/api.png) · [Lab](docs/lab.png) · [Hypothetical calculator](docs/calculator.png)

The [target repository](https://github.com/HrishikeshLenin13/StateLens) has no published copy of this local work yet. Review the [assistance record](AI_USAGE.md) and confirm competition tooling rules before release.
