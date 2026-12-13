# PhoticAPI

**Teach a camera what an indicator means. Let another program subscribe.**

A bench instrument finishes its job. The light changes, but the software keeping the lab log never hears about it. PhoticAPI lets an operator frame that light, label a short example and publish what the camera observes. The instrument stays intact.

[Watch the 58-second synthetic demo](docs/judge-demo.mp4) · [Run Judge Mode](#try-it-in-under-a-minute) · [Inspect the results](docs/PHASE4.md) · [Read the source history](docs/HISTORY.md) · [AI assistance](AI_USAGE.md)

[![Judge Mode sampling a synthetic bench supply and displaying a live observation](docs/judge.png)](docs/judge-demo.mp4)

## Try it in under a minute

**If you received PhoticAPI-Judge.html**, open it directly in a modern desktop browser. It runs in one tab without installing software, connecting a camera or sending events over the network. [How to build the file](docs/DEPLOYMENT.md) · [Phone view](docs/judge-mobile.png)

**From source**, install Node 24.2+ and npm, then run

```sh
git clone https://github.com/HrishikeshLenin13/PhoticAPI.git
cd PhoticAPI
npm ci
npm start
```

Open [Judge Mode on localhost](http://127.0.0.1:4317/#judge). Keep the startup token private. The source repository is public. Hosted deployment is pending approval.

1. **Observe** → Choose Red. A log rule records Warning. Choose Covered to see the reader abstain.
2. **Teach** → Blue starts as Unknown. Select **Record blue · 3s**, then Green and Blue. The new label follows the sampled pixels. Move the box away to break recognition and use **Fit region** to restore it.
3. **Connect** → Inspect a real event with source, sample clock, label and evidence. Use **Read browser API** in the portable file. The local app offers **Share & read local API** for an opt-in HTTP round trip.
4. **Measure** → Watch an aligned display change, then select Dial and adjust its angle.
5. **Evidence** → Inspect the saved evaluation and run the separate optical bench. The sample graph is explicitly a fixture and never enters the event stream.

This tour uses synthetic inputs and the working recognition pipeline. The illustrated supply's tilted voltage screen is artwork. Measure uses actual generated digit and needle pixels.

## What changed when the light got dimmer?

On the initial stress set, the reader missed 79 dim signals. The new spatial check asks whether **one consistent change in brightness** explains the entire crop. It retains a brightness penalty and abstains when different taught labels plausibly share that color direction. The change recovered the 79 original misses. A second generator was committed before the change to check generalization on unfamiliar palettes.

| Fresh synthetic evaluation | Earlier reader | Release reader |
|---|---:|---:|
| Correct classifications, including unknown | 6,582 / 7,200 | **6,817 / 7,200** |
| Overall accuracy | 91.42% | **94.68%** |
| Dim labels recognized | 661 / 1,200 | **896 / 1,200** |
| Unknowns incorrectly accepted | 79 / 4,800 | 79 / 4,800 |
| Macro F1 including unknown | 0.874 | 0.925 |

**304 dim signals still went unrecognized.** False accepts included 76 unseen colors and three partial shadows. Those errors are distinct from the original dim misses. In separate generated numerical checks, 705 of 720 digit strings were exact and 15 were unreadable. All 540 constrained dial estimates were within one unit. These are software fixtures. Physical accuracy and detection latency remain unmeasured.

[Fresh matrices](docs/LIGHT.json) · [Original set replay](docs/RECOVERY.json) · [Release report and reproduction](docs/PHASE4.md) · [Browser check](docs/evidence.png)

## From pixels to a second program

```mermaid
flowchart LR
  A[Camera or local replay] --> B[User-selected regions]
  F[Labeled synthetic input] --> B
  B --> C[Registration and spatial sampling]
  C --> D[Examples or calibrated numerical reader]
  D --> E[Observation or unknown]
  E --> H[Local history and rules]
  E -. participant hook .-> M[Confirmed changes pending]
  H -->|Opt in| S[Loopback HTTP and SSE]
  S --> P[External consumer or read-only MCP]
```

The user teaches meaning at the region level. A consumer can inspect the crop measurements and rejection reason behind each answer. A similarity score describes distance to examples. It is not a probability. A rule firing on an observation does not establish a confirmed state change. [Prior work](docs/RELATED_WORK.md) covers existing optical readers and teaching tools.

The full [studio](docs/studio.png) includes local video replay, up to eight regions, scene alignment, held-out examples, calibration export, local history and automation. **Developer → Enable sharing** exposes selected derived results on loopback. Follow the [client instructions](docs/API.md) to inspect events from another terminal. Disable sharing when finished. Do not expose the server to a network or rely on it for safety-critical decisions.

## What is ready and what remains

- **Ready for software review** — [Standalone Judge Mode and local distribution](docs/DEPLOYMENT.md), [architecture](docs/ARCHITECTURE.md), [external API](docs/judge-api.png), [device testing guide](docs/PHYSICAL_TESTING.md) and [automated evidence](docs/BENCHMARKS.md).
- **Participant work** — The [interactive tutorial](docs/tutorial.png) supports the [reserved algorithms](docs/BUILD_YOUR_CORE.md). Temporal extraction and state confirmation are currently inactive. The participant must design and perform the evaluation. [Device test](docs/field.png) records independent references and exports a report. No physical trial has been claimed.
- **Competition status** — OpenAI Codex generated most of this build. [AI_USAGE.md](AI_USAGE.md) and the [Git history notes](docs/HISTORY.md) explain attribution. [Adaption](docs/ADAPTION.md) is disabled pending eligibility confirmation. No sponsor usage, hosted launch, customer savings or competition score is claimed.

## Reproduce and review

After `npm ci`, run the following in the checkout. The browser suite uses desktop Chrome and labeled test inputs. The static matrix also needs matching Playwright Firefox and WebKit binaries. See [test prerequisites and scopes](docs/BENCHMARKS.md).

```sh
npm run check
npm run lint
npm test
npm run e2e
npm run test:package
npm run test:public
npm run audit:release
```

For a real device use **Launch app → New device → Camera** on the [local app](http://127.0.0.1:4317). Draw a box, teach a visual state or calibrate a reader, start monitoring and choose **Device test**. Keep recordings and benchmark downloads private.

[Participant checklist](docs/HANDOFF.md) · [Judge Q&A](docs/JUDGES.md) · [Rubric evidence](docs/RUBRIC.md) · [Devpost draft](docs/SUBMISSION.md) · [Filming plan](docs/STORYBOARD.md) · [Impact hypothesis](docs/BUSINESS.md)
