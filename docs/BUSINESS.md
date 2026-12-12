# Where StateLens could earn a place on the bench

## The first buyer

Start with a teaching or research lab that already has a computer beside several older instruments. An operator walks back to check a front panel and transcribes a value or status. A lab manager is a plausible buyer when staff time is scarce, approved equipment cannot easily be modified and the manufacturer offers no usable data feed.

The first workflow is a supervised observation log. A technician frames an indicator or aligned display, checks its interpretation, enables a local observation stream and reviews the resulting CSV against the instrument. Uncertain readings require review. A lab can pilot this without introducing a hosted video archive. No customer interviews or revenue have been recorded.

## Competitive position

Prefer a supported manufacturer interface when it is available and reliable. A paper log can be cheaper for infrequent checks. [Existing camera and industrial retrofit solutions](RELATED_WORK.md) already cover remote meter inspection, automated reporting and industrial protocols. StateLens offers a different combination of an ordinary camera, named regions taught locally, explicit rejection, portable calibration and device-specific access through REST, SSE and read-only MCP. All are inspectable in the local build. Setup time, accuracy and cost advantages require evidence.

A defensible asset could be a growing collection of verified device profiles, alignment instructions and independently reviewed failure data across cameras and conditions. The current export format is only a starting point. A copied calibration can fail on another installation. A future catalog would need provenance, owner permission, versioning, compatible firmware and camera notes, reproducible validation, privacy review and withdrawal of unreliable entries. No catalog or network effect exists yet.

## Hypothetical economics

Open the [interactive calculator](http://127.0.0.1:4317/#calculator) while the local server runs. Every input is editable. It estimates monthly time freed and its gross labor value less recurring costs. It does not measure cash flow, revenue or actual savings.

- Baseline hours equal daily checks × minutes per check × working days ÷ 60.
- Hours freed equal baseline hours × (1 − remaining manual effort ÷ 100).
- Net value equals hours freed × hourly labor cost − total monthly costs.

With the example inputs of 24 checks, two minutes per check and 20 working days, the baseline is 16 hours. At 40% manual effort remaining, 9.6 hours could be freed. At $25 per hour and $50 total monthly cost, the hypothetical net value is $190. If all work remains manual, the same calculation produces a $50 loss. The break-even point for those rate and cost inputs is two hours of genuinely displaced work. Include verification, exceptions, support and retraining in the remaining effort. Include amortized equipment, setup and operating costs in the cost field. Freed time is only valuable if it can be used productively.

| Offer to test | Hypothesis | Why a buyer might decline |
|---|---|---|
| Individual, free | A local installation, basic profiles and exports encourage trials | Setup and camera access may exceed the effort of manual checks |
| Lab, $49 per site per month | Operators may pay for reviewed calibrations, shared retention and audit tools | Support, error handling or IT approvals may exceed the value |
| Integration services, quoted per project | A team may fund connector development and commissioning | An existing gateway may already meet the requirement |

Those prices are interview prompts. The paid features have not been built. At $49 per month a site would contribute only $19 before fixed costs if it needed $30 of monthly support and infrastructure. Track onboarding hours, failure tickets, rework and renewal intent before building a hosted service.

## Learning and scaling

1. Ask operators to walk through the last real transcription task. Identify the data owner, consequence of a wrong value, current frequency, privacy approvals, existing interfaces and actual time spent. Seek evidence that a supervised log improves work. Preserve objections.
2. Validate on local, noncritical use cases. A second possible pilot is a visible IT status panel. Accessible spoken cues for appliances require co-design with users, a dependable way to aim the camera and a fall-back cue. Educational robotics or a read-only agent can consume observations with source and freshness checks. No autonomous response is provided.
3. If pilots succeed, separate capture into an edge process with bounded spooling, health monitoring, replay-safe delivery and measured resource budgets. Keep video local. Add authenticated per-user ingestion, device identity, role-based access, deletion controls and explicit retention before considering shared deployment.
4. Offer managed configuration and approved connectors only after addressing installation drift, support burden, network outages and security review. A curated profile library would need independent performance records. Industrial monitoring, maintenance decisions and regulated uses require substantially more validation. Avoid using this prototype to protect people or equipment.
