# StateLens · Devpost draft and recording plan

**Draft only.** Rewrite the personal sections in the participant's voice after implementation. Replace the status with measured results and keep attribution in the description. No entry, deployment or video has been submitted.

## Give the physical world an API

**One-line pitch.** Teach a camera what a front-panel signal means, then let another program subscribe to observations with a timestamp, a crop identity and a reason to trust or question each reading.

[Rehearse the first 30 seconds and questions](JUDGES.md) · [See the synthetic proof](judge-demo.mp4) · [Review the official criteria](RUBRIC.md)

### Inspiration

The light on a bench instrument can tell the person standing beside it that a job is done. The software recording that job may have no way to know. I wanted the person who understands the machine to be able to teach that meaning directly.

### What it does

StateLens watches selected parts of a camera feed or a local recording. You draw a region, show it an appearance and give that appearance a name. The studio displays the match, explains uncertain results and publishes time-stamped observations. Another program can subscribe locally, a rule can notify an operator and an aligned numerical display can become a CSV log.

The current build supports single-frame visual matches, equal-cell seven-segment displays and a constrained red-needle dial. Blink recognition, confirmed state changes and physical evaluation await the participant contributions.

### How it was built

The studio uses TypeScript, browser video capture, Canvas, IndexedDB, SVG and Web Locks. It compares normalized spatial samples with demonstrations. A scene lock uses stationary background detail to compensate for small shifts and brightness changes. A Node companion provides bearer-protected reads, a live event stream, optional signed notifications and a read-only MCP bridge. The browser can work locally without a cloud model.

### Challenges and accomplishments

A plausible wrong reading can be harder to catch than a missing one. The studio exposes the signal crop, similarity, uncertainty reason and source. It rejects weak or ambiguous matches and keeps observations separate from confirmed transitions. The graph preview is explicitly synthetic.

Across three fresh synthetic seeds, the spatial classifier got 3,521 of 3,600 crops right. All 79 misses were dim signals. The revised gauge reader brought 540 of 540 generated dial readings within one unit, up from 475 on the same inputs. The decimal reader returned 705 correct numbers and declined 15. The previous reader got one more right but also made two incorrect readings.

In a 330-second software run, four separate subscribers each received the same 2,576 events in order. For the first subscriber, the time from event creation to receipt was 7 ms at the median and 13 ms at the 95th percentile. This excludes capture and recognition. The [paired report](PHASE3.md) records both builds and the [evidence ledger](BENCHMARKS.md) separates physical work still needed.

### What the engineering showed

The replay position a user sees and the timestamp of the last decoded frame can differ. Separating them made the playback controls easier to interpret while preserving sample timing. A second lesson came from evaluation. A model that predicts an extra class can change the apparent macro F1 denominator. The scorer now uses the same supported truth classes for both systems.

### Adaption status

An optional SDK workflow prepares structured training examples from reviewed signals, requests transformation estimates and can compare a locally served checkpoint with the baseline on identical trials. Only offline and mocked paths have been verified so far. There has been no live sponsor run. Before claiming sponsor use, include actual data provenance, a redacted job record, model and objective, comparison and limitations. Omit a prize claim without that evidence.

### Impact and next steps

A teaching lab could try a supervised log before buying a replacement instrument. That case depends on actual setup time, reading errors and review effort. The calculator shows how the conclusion changes if the operator still needs to check every result. The next steps are independent hardware testing, measuring useful coverage and understanding which setups repeatedly fail.

### Assistance and links

I used OpenAI Codex extensively for implementation, research, debugging, tests, synthetic assets and documentation. The [full disclosure](../AI_USAGE.md) records the division of work and tools. The final description must also describe the code and evaluation I personally completed.

[Target source repository](https://github.com/HrishikeshLenin13/StateLens) · [Local setup](../README.md) · [Technical overview](ARCHITECTURE.md) · [Prior work](RELATED_WORK.md) · [Captioned software preview](synthetic-demo.mp4). The current work is local. No public deployment link is available.

## Recording script · about 150 seconds

Shoot only verified actions. Use a continuous take for the critical physical sequence where possible. Label every replay, screen-generated target and synthetic example throughout. Keep private tokens, unrelated surroundings and personal data off camera.

| Time | Picture and evidence | Suggested narration |
|---|---|---|
| 0–12 s | Show the actual device and the visible indicator. Establish its real meaning | “This machine already tells me when its job is done. My software can't hear it.” |
| 12–35 s | Connect the camera, draw the region, show the crop and record a named state | “I can teach that signal using a camera and a few examples. The instrument stays untouched.” |
| 35–58 s | Show a separate, unfamiliar signal. Demonstrate independent recognition only if it works. Briefly show the participant code and explain the actual decision | “The important question is how much evidence is enough.” Explain the chosen timing and confirmation rules in the participant's own words |
| 58–82 s | Change the device normally. Show client and studio side by side. Match the event ID, time and source. Show an alert | “Here is the event arriving in another program.” Identify the actual event type. Show the graph only if it reflects a real decision |
| 82–98 s | Introduce a real unfamiliar or obstructed view. Keep an incorrect result visible if it happens | Explain exactly what happened, how the operator would notice and why the limitation matters |
| 98–119 s | Show the separate physical display, the changing reading, chart and a matching CSV entry | “The same workflow can record an instrument reading. I can check the value against the original display.” |
| 119–141 s | Show the participant's actual evaluation table and one failure. Include Adaption evidence only if real | Give denominators, conditions, measured results and limitations. Separate classification from delivery time |
| 141–150 s | Return to the machine and the receiving program | “StateLens gives the physical world an API, without requiring the physical world to be rebuilt.” |

The [short synthetic walkthrough](synthetic-demo.mp4) is a software preview. A competition recording still needs the participant's own explanation and original physical evidence.

## Evidence to fill after human work

| Required before making this claim | Missing evidence |
|---|---|
| Participant engineering | Exact source revisions, design decisions in the participant’s words, self-written tests and a genuine debugging trace |
| Physical validation | Device and camera, conditions, independent truth, split provenance, denominators, misses, wrong readings, abstentions, confirmed-event latency and missed or extra events |
| Sponsor contribution, conditional | Eligibility, approved data digest, actual cost, redacted job ID, accepted and rejected derived rows, checkpoint and matched results. Omit sponsor performance claims if this stays empty |
| Customer or economic impact | Consented evidence of workflow, actual setup and verification effort and relevant alternatives. Keep all unmeasured estimates labeled hypothetical |

## Final gate

The [LaunchHacks V rules](https://launchhacks-v.devpost.com/rules) require original project work within the competition window, participant-written code, source, a video and project-description attribution for code-generation tools. The [event page](https://launchhacks-v.devpost.com/) lists **December 15, 2026 at 6 p.m. Pacific, 8 p.m. Chicago time**. Recheck the listing and submit with time to verify receipt.

- [x] Local application, setup guide, API reference, controlled optical checks, regression suites and evidence matrix prepared.
- [x] Synthetic walkthrough and screenshots labeled. Sponsor paths separated from live monitoring.
- [ ] Participant writes and explains the temporal extractor and state machine, adds original tests and personally designs the experiment. Keep real revision history.
- [ ] Confirm eligibility, team size and organizer interpretation of the outside-code restrictions for npm development tools, the optional Adaption SDK and other tooling. The rule text does not expressly exempt standard libraries.
- [ ] Complete [physical checks](PHYSICAL_TESTING.md), verify indicator meanings and independent truth, record errors and amendment history, then rerun all tests including the four participant contracts.
- [ ] If pursuing the sponsor prize, verify the [age and account restrictions](ADAPTION.md), confirm credit redemption and approve the exact data release and costs separately. Preserve genuine platform evidence. Otherwise remove sponsor-performance language.
- [ ] Update the write-up and [AI disclosure](../AI_USAGE.md) with actual human work, tools, resources and limitations. Check that every screenshot and number comes from the described build.
- [ ] With approval, publish the reviewed source and genuine version history. Exclude keys, datasets, recordings without consent and local credentials. Verify access and a clean install as a judge. The local API must stay on loopback.
- [ ] Record and caption the final video. Verify audio, permissions and the share link from a signed-out browser. Confirm any size or duration limits in the submission form.
- [ ] Confirm applicable award selections. Review the final entry, submit with permission and verify receipt before the cutoff.
