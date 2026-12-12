# Prior art and design boundaries

| Existing approach | What it establishes | StateLens design choice |
| --- | --- | --- |
| [MxD camera retrofit project](https://www.mxdusa.org/project/cameras-capture-digital-info-from-legacy-machines/) | Industrial vision can already digitize legacy gauges and displays with a camera and deliver operational alerts. | A local browser workflow for labeling individual regions and emitting a device-specific event contract. Installation and alignment are manual. |
| [VizLens](https://www.cs.cmu.edu/~jbigham/pubs/pdfs/2016/vizlens.pdf) | Camera assistance for inaccessible interfaces includes practical framing and interaction challenges. | Spoken notifications for a fixed, already aimed camera. StateLens has no camera guidance or validated accessibility study. |
| [Teachable Machine](https://blog.google/innovation-and-ai/products/teachable-machine/) | End users can teach image categories by example. | Small spatial signatures with explicit rejection, region-level history and a local subscription API. The baseline lacks learned visual invariance. |
| [Prototypical Networks](https://arxiv.org/abs/1703.05175) | Few-shot classification can compare examples in a learned metric space. | The app uses handcrafted features and nearest stored samples. Class means support inspection. No embedding network is trained. |
| [AWS IoT SiteWise Edge](https://docs.aws.amazon.com/iot-sitewise/latest/userguide/gateways.html) | Gateways collect and forward equipment data. | The optical input can observe a light even when there is no compatible equipment interface. The local server has no fleet management, guaranteed delivery or industrial protocol support. |
| [DTW and prototype learning](https://openaccess.thecvf.com/content/CVPR2021/papers/Chang_Learning_Discriminative_Prototypes_With_Dynamic_Time_Warping_CVPR_2021_paper.pdf) | Time alignment can help compare sequences with different timing. | Consider alignment only if speed variation is irrelevant. Warping may erase meaningful differences between blink rates. No DTW implementation is claimed. |

Here optical telemetry means obtaining measurements from ordinary visible behavior. There is no added optical transmitter or encoded communications protocol. Programming by demonstration currently consists of showing appearances and attaching labels. Rules are selected explicitly. The proposed contribution is the combination of local region calibration, interpretable rejection, persistent profiles and typed external subscriptions. Testing that combination on independent real recordings remains necessary. No priority claim is made.

## Commercial comparisons

Two vendors illustrate that camera-based metering and external data access already exist. These descriptions are from the vendors. There has been no independent head-to-head evaluation.

| Product | Existing capability | Where StateLens would compete |
|---|---|---|
| [LiLz Gauge](https://www.lilz.io/global/products/lilz-gauge) | Wireless IoT cameras, a cloud meter inspection service, site grouping, threshold alerts, CSV and API access to readings and images | An operator with an existing webcam can teach appearances locally and expose labels and readings to a nearby client. StateLens lacks a wireless fleet, managed inspection service and validated meter coverage |
| [Einnosys eiGaugeMonitor](https://www.einnosys.com/eigaugemonitor/) | Industrial edge cameras for analog readings and telemetry into systems such as OPC UA, SCADA and MES | A local teaching and prototyping tool for teams that need a lightweight read-only event stream. No industrial gateway compatibility or field reliability is claimed |

The practical question is whether workshop staff can teach and verify an unfamiliar signal with less effort than their current process. The [venture analysis](BUSINESS.md) treats that as an untested buying hypothesis.
