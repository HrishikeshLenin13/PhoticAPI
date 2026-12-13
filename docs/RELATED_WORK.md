# Prior art and design boundaries

| Existing approach | What it establishes | PhoticAPI design choice |
| --- | --- | --- |
| [MxD camera retrofit project](https://www.mxdusa.org/project/cameras-capture-digital-info-from-legacy-machines/) | Industrial vision can already digitize legacy gauges and displays with a camera and deliver operational alerts. | A local browser workflow for labeling individual regions and emitting a device-specific event contract. Installation and alignment are manual. |
| [VizLens](https://www.cs.cmu.edu/~jbigham/pubs/pdfs/2016/vizlens.pdf) | Camera assistance for inaccessible interfaces includes practical framing and interaction challenges. | Spoken notifications for a fixed, already aimed camera. PhoticAPI has no camera guidance or validated accessibility study. |
| [Teachable Machine](https://blog.google/innovation-and-ai/products/teachable-machine/) | End users can teach image categories by example. | Small spatial signatures with explicit rejection, region-level history and a local subscription API. The baseline lacks learned visual invariance. |
| [Prototypical Networks](https://arxiv.org/abs/1703.05175) | Few-shot classification can compare examples in a learned metric space. | The app uses handcrafted features and nearest stored samples. Class means support inspection. No embedding network is trained. |
| [AWS IoT SiteWise Edge](https://docs.aws.amazon.com/iot-sitewise/latest/userguide/gateways.html) | Gateways collect and forward equipment data. | The optical input can observe a light even when there is no compatible equipment interface. The local server has no fleet management, guaranteed delivery or industrial protocol support. |
| [DTW and prototype learning](https://openaccess.thecvf.com/content/CVPR2021/papers/Chang_Learning_Discriminative_Prototypes_With_Dynamic_Time_Warping_CVPR_2021_paper.pdf) | Time alignment can help compare sequences with different timing. | Consider alignment only if speed variation is irrelevant. Warping may erase meaningful differences between blink rates. No DTW implementation is claimed. |

Here optical telemetry means obtaining measurements from ordinary visible behavior. There is no added optical transmitter or encoded communications protocol. Programming by demonstration currently consists of showing appearances and attaching labels. Rules are selected explicitly. The proposed contribution is the combination of local region calibration, interpretable rejection, persistent profiles and typed external subscriptions. Testing that combination on independent real recordings remains necessary. No priority claim is made.

## Name and scope

The unrelated [StateLens research paper by Guo and colleagues](https://www.cs.cmu.edu/~jbigham/pubs/pdfs/2019/statelens.pdf) reconstructs interfaces from usage video to support blind users on existing touchscreens. That project predates this hackathon. Here StateLens was an earlier working name only. PhoticAPI relies on an operator to choose a fixed region and teach visible labels, then delivers observations to programs. It does not infer a touchscreen navigation model. No affiliation or authorship connection is claimed.

A fixed color rule may be easier to validate for one stable signal. In PhoticAPI a user can add examples in the same UI that exposes rejection reasons, reframe the crop, transfer a calibration and subscribe to typed events. A vendor-supported data port remains preferable where available. The defensible design contribution is this combination. Timing interpretation and state confirmation remain future participant work.

## Commercial comparisons

Two vendors illustrate that camera-based metering and external data access already exist. These descriptions are from the vendors. There has been no independent head-to-head evaluation.

| Product | Existing capability | Where PhoticAPI would compete |
|---|---|---|
| [LiLz Gauge](https://www.lilz.io/global/products/lilz-gauge) | Wireless IoT cameras, a cloud meter inspection service, site grouping, threshold alerts, CSV and API access to readings and images | An operator with an existing webcam can teach appearances locally and expose labels and readings to a nearby client. PhoticAPI lacks a wireless fleet, managed inspection service and validated meter coverage |
| [Einnosys eiGaugeMonitor](https://www.einnosys.com/eigaugemonitor/) | Industrial edge cameras for analog readings and telemetry into systems such as OPC UA, SCADA and MES | A local teaching and prototyping tool for teams that need a lightweight read-only event stream. No industrial gateway compatibility or field reliability is claimed |

The practical question is whether workshop staff can teach and verify an unfamiliar signal with less effort than their current process. The [venture analysis](BUSINESS.md) treats that as an untested buying hypothesis.

## Buying an inspection system versus building an observation

The following compares the published scope of each tool with the working local build as of December 12, 2026. Individual capabilities overlap. These are design comparisons without a price, speed or accuracy ranking. A skilled integrator can combine several alternatives to deliver a similar result.

| Reference and its output | Where that approach fits better | Specific difference a reviewer can check |
|---|---|---|
| [Google MediaPipe Object Detector](https://developers.google.com/edge/mediapipe/solutions/vision/object_detector) returns localized objects and categories | Locating objects in a changing scene | PhoticAPI asks the operator which fixed pixels matter. The same object remains present while a small light changes. Switch Green → Red and inspect region identity and example similarity. Motion beyond translation breaks the assumption |
| [Tesseract](https://tesseract-ocr.github.io/tessdoc/) recognizes text across scripts and languages | Printed text, varied glyphs and document images | PhoticAPI has a much narrower geometry for seven segments, a sign and a dot. It also reads a straight red pointer and taught appearances without text. Change the digit box to expose the dependence on alignment |
| [AWS IoT SiteWise Edge](https://docs.aws.amazon.com/iot-sitewise/latest/userguide/gateways.html) collects machine data and supports local processing | Existing telemetry, integrated equipment and managed operations | A fixed camera supplies visual evidence where an accessible machine interface is missing. Each read includes a clock and uncertainty information. It cannot observe hidden registers, guarantee sampling or write to equipment |
| [Cognex In-Sight tools](https://docs.cognex.com/is_630/web/EN/ise/Content/GettingStarted/BuildJob_SetupTools.htm) include configured edge, blob, color and pattern inspections | Repeatable commissioned inspection jobs under controlled lighting | PhoticAPI also uses geometric and threshold rules. Its operator can label a new appearance from the same screen used to inspect the event and export the calibration. No claim of equivalent optics, commissioning, repeatability or industrial support |
| [Be My Eyes](https://www.bemyeyes.com/) connects people with volunteers or AI through video | Open-ended questions, finding an object or help getting a useful view | A previously calibrated fixed view can trigger a named local cue without a new question. Aiming, audible delivery and independent use still require user evaluation. Never rely on this cue as the only means of knowing a device state |
| [Node-RED](https://nodered.org/about/) connects sources and actions in browser-edited flows | Rich orchestration and many integrations | PhoticAPI supplies a visual source and limited built-in actions. A downstream flow could consume its JSON. No Node-RED integration was tested |
| [OpenAI vision models](https://developers.openai.com/api/docs/guides/images-vision) interpret images and text and have documented localization limitations | A new scene, a question about context or variable layouts | PhoticAPI processes each crop locally with fixed arithmetic and stored examples. Inspect the exact color evidence, reason for a rejection and typed payload. It has no broad visual understanding or spontaneous explanation |

## Defensible contribution

**Presentation line.** Point at one light on an instrument, teach the camera what it means and give another program a stream of labeled observations. Every reading keeps the region, source and evidence that produced it, including the times the software had to say “unknown.”

The most persuasive demonstration follows one region through a new teaching example, an unfamiliar input, the reason for rejection and a real local API read. The optional graph consumes supplied decisions separately. Camera retrofits, teaching classifiers, reading gauges, publishing events and spoken assistance all have precedents. The engineering claim is the inspectable combination, including explicit uncertainty, per-region calibration transfer and local client access. Any claim that this reduces commissioning time or works across unfamiliar equipment needs a physical comparison with the current workflow.
