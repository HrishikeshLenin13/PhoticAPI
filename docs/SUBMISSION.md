# PhoticAPI — Give the Physical World an API

**Devpost draft · participant review required.** Replace the bracketed prompts with your own work before filing. Keep the attribution in the description. The [rules](https://launchhacks-v.devpost.com/rules) require participant code, source and a video.

## Elevator pitch

Teach a camera what an instrument’s light means. PhoticAPI lets software subscribe to the result, even when the instrument has no usable data port.

## Inspiration

A bench supply can tell a person when something changes with a single light. The program keeping the lab log has to wait for someone to notice and type it in. That gap is the starting point for PhoticAPI. What if the label an operator gives that light could become an event other programs understand?

[Participant · Add one specific moment you actually observed and why you chose this problem.]

## What it does

Change the light on the synthetic bench supply to red. A crop turns red, the reader recognizes Warning and a rule records an alert. Blue is unfamiliar. Give it a label, record three seconds, switch away and come back. The new label follows the pixels. A separate listener in the browser receives an event with a timestamp, an identifier and the evidence behind the match.

Photic Studio runs locally. An operator can frame an indicator with an existing camera, replay a video, calibrate a seven-segment display or read a straight red pointer. Other programs can read shared observations through a local authenticated API. Each result describes something visible. The machine stays unmodified.

## How it was built

The Optical State Compiler starts with a region the operator selects. A small spatial signature represents its color, variation and brightness across four quadrants. The Photic Engine compares that signature with labeled examples, checks ambiguity and reports a reason when it abstains. Numeric readers use the geometry of the display. The browser keeps local profiles and bounded event history. An optional Node companion serves JSON, Server-Sent Events and a read-only Photic MCP bridge.

In Studio, the team added [timing recognition](https://github.com/HrishikeshLenin13/PhoticAPI/commit/e804871) and [clock-reset handling](https://github.com/HrishikeshLenin13/PhoticAPI/commit/0e4d87e). These options let a profile compare repeating patterns and wait for consistent evidence before reporting a change.

Adaptive Intelligence gives the operator a second look at uncertain lamps. It compares eight measurements with color examples learned locally from generated signals. The operator can review a suggested color while the original event stays unchanged. The [separate synthetic audit](https://github.com/HrishikeshLenin13/PhoticAPI/blob/main/docs/ADAPTIVE.md) covers the local methods.

[Participant · Describe one decision you made, who implemented each part, and what your tests caught.]

## Challenges

A dim indicator can look far from its example. A previously unseen color can look surprisingly close. Raising sensitivity alone risks giving a confident name to the wrong light. Comparing the differences between color channels helps screen out incompatible hues, and a bounded brightness correction can recover a dim, uniform lamp. An ambiguous second label still blocks the correction.

## Accomplishments

The team can demonstrate teaching, abstention, rule execution, browser delivery and a separate loopback consumer. In a frozen synthetic holdout, the earlier reader classified 8,973 of 9,600 crops correctly. The new reader classified 9,370 correctly, including 1,012 of 1,200 dim crops. False accepts fell from 199 to 42 among 6,000 unknowns. The remaining errors include 188 missed dim signals, 41 unfamiliar colors and one shadow. This measures generated pixels. Hardware performance remains unverified.

On a separate 720-crop synthetic test, the local reviewer recovered 92 correct colors from uncertain cases. The combined score rose from 583 to 675 correct. Both methods still accepted 23 unknown inputs. This result uses only our local model.

We asked what happens when the first reader is confident and wrong. In a new 1,200-crop synthetic evaluation, the hybrid accepted 35 of 500 unknowns. An advisory check cut that to two while rejecting five additional known signals. We kept the decision with the operator. Our teammate’s [timing revision](https://github.com/HrishikeshLenin13/PhoticAPI/commit/b896b19) raised correct decisions from 4 to 11 on 12 synthetic diagnostic cases. A 2 Hz signal matched at all four tested phases. At 20 frames per second, 18 Hz still looked like 2 Hz. We would need independent information about the source or a faster camera to resolve that ambiguity.

[Participant · Report independently checked hardware results with counts, conditions, reference method, exclusions and failures. Revise the validation status only after the work.]

## What was learned

The synthetic results expose a limit that overall accuracy hides. A system with 97.60% accuracy still missed nearly one in six dim signals. The useful question for a lab operator is which observations deserve manual review under their own lighting.

[Participant · Describe a personal design decision you changed after a real failure, what you tried and what happened.]

## What comes next

The first proposed users are teaching labs with recurring, low-consequence checks on older instruments. The next question is whether time saved on transcription exceeds setup, recalibration and review. Accessibility applications would need co-design with users. Existing camera metering products and teachable classifiers are important precedents. The contribution here combines operator-defined visual meaning, inspectable uncertainty and a local event interface.

## AI assistance and integrations

OpenAI Codex generated most of the current implementation and assisted with the UI, optics, local service, synthetic fixtures, tests, artwork, evaluation, deployment and writing. [Participant · List the parts you personally designed, wrote and tested and any other tools used.] The complete assistance log is in [AI_USAGE.md](https://github.com/HrishikeshLenin13/PhoticAPI/blob/main/AI_USAGE.md). The timing and transition commits credit GitHub Copilot as co-author. The team inspected Adaption’s model catalog through MCP. No sponsor dataset was uploaded, no AutoScientist training ran and no sponsor performance is claimed.

## Built with

TypeScript, JavaScript, HTML, CSS, Canvas, MediaDevices, IndexedDB, Web Locks, Node.js, Server-Sent Events, SVG, MCP, Playwright, Python for offline tooling, Blender and FFmpeg.

## Filing notes · keep separate from the description

Keep the main entry independent of training. Only add a sponsor demonstration after the [approval and evidence checks](ADAPTION.md#conditional-demonstration) are complete.

- [Website](https://photicapi.vercel.app/) · [Direct demo](https://photicapi.vercel.app/#judge) · [Source and history](https://github.com/HrishikeshLenin13/PhoticAPI) · [Evidence](https://github.com/HrishikeshLenin13/PhoticAPI/blob/main/docs/BENCHMARKS.md)
- Use the [3:2 thumbnail](brand/devpost.png). Start the gallery with your real device and verified result. Add [Judge Mode](judge.png), [teaching](teaching.png), [event inspector](inspector.png) and [phone](judge-mobile.png).
- [Participant · Supply the final signed-out video URL.] The [synthetic preview](judge-demo.mp4) is supplementary. Review the [checklist](HANDOFF.md) before filing personally.
