# PhoticAPI · Devpost submission copy

**Release draft.** The copy below describes verified work as of December 12. Complete the [participant checklist](HANDOFF.md), then revise the authorship and physical-results paragraphs with actual evidence before filing. The [storyboard](STORYBOARD.md) is a filming plan. A competition video has not been submitted.

## Project name

PhoticAPI

## Elevator pitch

Teach a camera what an instrument’s light means. PhoticAPI turns visible changes into inspectable events another program can read, even when the instrument has no usable API.

## Inspiration

A lab instrument can announce that a job is finished to everyone standing beside it and still leave the software recording the experiment completely unaware. Its front panel already carries useful information. Could the person who understands the equipment teach a camera how to read it?

## What it does

PhoticAPI lets an operator draw a box around a signal and name a short example. The studio shows the sampled crop, a similarity score and a reason for accepting or declining the match. A local rule can log an alert. A separate program can subscribe to observations and check their source, timestamp, region and evidence.

A browser-only tour uses a generated bench supply. Change the light, cover it, teach a new color and read the resulting event. The local studio adds camera input, private video replay, profile storage, calibrated numerical readers, an HTTP event stream and read-only tools. Camera frames stay in the browser. Sharing derived measurements is optional.

## How it was built

The TypeScript pipeline uses Canvas to sample a selected region. It compares color, quadrant brightness and variation with labeled examples. A scene lock can correct modest translation and illumination changes. If a dim patch fails the initial comparison, a second check asks whether one brightness adjustment explains its color and structure. A competing taught label with a compatible color direction vetoes the adjustment.

The Node companion exposes selected observations over authenticated loopback endpoints and Server-Sent Events. IndexedDB retains profiles and bounded history. A log rule can fire directly on an observation. The separate participant interfaces for temporal features and confirmed transitions are still inactive in this release.

## Challenges

A lower threshold can make a dim light easier to recognize while accepting more unfamiliar inputs. Of the original 79 misses, 75 amber examples lacked a clear lead over a competing label and four green ones were below threshold. Keeping the threshold fixed and fitting a constrained brightness change recovered those examples. Replaying those same cases was only a first check, so a second generator with different palettes and lighting was committed before revising the reader.

## Accomplishments

On 7,200 fresh synthetic crops, correct classifications rose from 6,582 to 6,817, or 91.42% to 94.68%. The revised reader recognized 896 of 1,200 dim examples, up from 661. It still missed 304. Both versions accepted 79 of 4,800 unknown examples. An aligned digit reader returned 705 exact strings and declined 15 of 720 generated cases.

In a separate synthetic stream run of roughly five and a half minutes, four local subscribers received the same 2,584 event IDs in order. The first subscriber measured 15 ms at the 95th percentile from event creation to receipt. That clock excludes camera acquisition, recognition and confirmation. The [engineering report](https://github.com/HrishikeshLenin13/PhoticAPI/blob/main/docs/PHASE4.md) includes data, reproduction commands and limitations. Physical performance remains unmeasured.

## What the engineering showed

The most informative result was the breakdown of errors. A high overall score obscured weaker performance on dim signals. Keeping unknowns, rejected known states and wrong labels separate showed exactly where the correction helped. An operator can inspect why a reading was withheld and decide whether to reposition the camera.

Related products already use cameras to inspect meters and classify appearances. The design explored here combines operator-defined labels, local uncertainty evidence and a programmable event stream. The [prior-work comparison](https://github.com/HrishikeshLenin13/PhoticAPI/blob/main/docs/RELATED_WORK.md) explains those overlaps.

## What comes next

A teaching lab could try PhoticAPI on existing equipment before replacing an instrument solely for logging. That idea needs operator feedback, independent trials, setup time, failure counts and a measurement of how often a person still has to check the reading. There are no verified savings or field results. The current tool is for observation only.

## AI assistance and sponsor status

I used OpenAI Codex extensively. It generated most of the application, including the studio, spatial readers, companion, synthetic fixtures, release tooling, tests and documentation. It also provided debugging, design guidance and pseudocode. The current release reserves temporal extraction, state confirmation and the physical evaluation design for my own work. The [AI assistance record](https://github.com/HrishikeshLenin13/PhoticAPI/blob/main/AI_USAGE.md) and [development history](https://github.com/HrishikeshLenin13/PhoticAPI/blob/main/docs/HISTORY.md) explain the division of work and archived snapshot imports.

Adaption is disabled pending eligibility confirmation. Optional offline planning and mock tests supplied no live sponsor results. No sponsor credits were used.

## Built with

TypeScript, JavaScript, HTML, CSS, Canvas, MediaDevices, IndexedDB, Web Locks, Node.js, Server-Sent Events, SVG, MCP, Python for optional offline tooling, Blender for the synthetic instrument, FFmpeg, Playwright, axe-core and Biome.

## Project links and filing notes

- [GitHub source and history](https://github.com/HrishikeshLenin13/PhoticAPI) · [Setup](https://github.com/HrishikeshLenin13/PhoticAPI#try-it-in-under-a-minute) · [Captioned synthetic preview](https://github.com/HrishikeshLenin13/PhoticAPI/blob/main/docs/judge-demo.mp4)
- Use a real signed-out-accessible final video URL once filmed. The software preview alone omits required human work. Add a hosted demo only after approval and a successful live check. No public app URL exists at this checkpoint.
- For the gallery, lead with the real device beside its result. Follow with a cropped, redacted event view, [desktop Judge Mode](judge.png), [mobile controls](judge-mobile.png) and [synthetic evidence](evidence.png). Label each source.
- Before submission, keep direct AI attribution and add exactly what you personally wrote, the relevant commit links, tests and the measured outcomes of your own design. Check the [rules](https://launchhacks-v.devpost.com/rules), [rubric](RUBRIC.md) and [event listing](https://launchhacks-v.devpost.com/). No score or sponsor prize is claimed.
