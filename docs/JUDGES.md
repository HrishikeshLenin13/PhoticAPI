# Judge walkthrough and presentation notes

## A 45-second walkthrough

Start at [Judge Mode](https://photicapi.vercel.app/#judge), the [standalone browser file](DEPLOYMENT.md) or [local studio tour](http://127.0.0.1:4317/#judge). The [recording](judge-demo.mp4) shows the actual browser running synthetic inputs. It is a backup for the software demonstration.

1. **0–8 seconds.** Point out the small green light on the generated bench supply. “Imagine the instrument has no data port. This light tells an operator what is happening. How can a second program know?”
2. **8–16 seconds.** Select Red. Point to the measured crop, the Warning label and the log alert. “Two example crops are already labeled. That little box is the input to a software event.”
3. **16–23 seconds.** Select Covered, then Teach. “It rejects an unfamiliar appearance. I can teach the blue light a meaning.” Choose **Record blue · 3s** to accept Standby or enter your own label.
4. **23–30 seconds.** Switch to Green and back to Blue. “The new label now follows the pixels. Next I’ll inspect the event.”
5. **30–38 seconds.** Choose **Try the API**. In the hosted tour or browser file select **Read browser API**. Point to the label, source and timestamp. In the local version use **Share & read local API** and show HTTP 200.
6. **38–50 seconds.** Choose **Read numbers**, switch to **Dial** and drag the angle. Open **Advanced**. The reader still missed 188 dim inputs and accepted 42 unfamiliar ones in the synthetic holdout.

## Prove the path

- Draw away from the LED and show the changed result. Select **Fit region** to recover. Drawing in this walkthrough replaces the active crop. The full studio supports additional simultaneous regions.
- In the studio, select **Connect**, wait for a red observation, then **Share & read local API**. Inspect HTTP status, timestamp, event ID and source. Select Green, wait for the next log row and fetch again. Expand Latest event JSON to compare. A five-second cooldown applies to the Warning rule. Leaving this step disables sharing. A [separate terminal](API.md) can independently verify the stream.
- Select **Measure**. The input changes to an aligned generated voltmeter. Watch the last digit and the event value. Choose Dial and move the angle. The tilted screen on the supply illustration is static artwork.
- Select **Advanced**. Compare the saved independent fixtures with the separate **Run checks** browser bench. Expand a graph edge. Every graph transition here comes from a labeled fixture. The browser build offers **Restart tour**. The local version offers **Exit to studio** for a persistent camera profile. The walkthrough discards its temporary device.

## Questions to rehearse

**Why use a camera when many instruments have USB?** Prefer the supported interface wherever it exposes the needed data. This is for an instrument with visible output but no usable interface in the intended installation. Optical observations cannot expose hidden measurements.

**Who has already done this?** LiLz and Einnosys market camera-based inspection. Cognex has configurable color and inspection tools. Teaching a classifier from examples is well established. The [comparison](RELATED_WORK.md) explains the combination we can demonstrate and what the alternatives offer beyond it.

**Is the synthetic color passed directly to the classifier?** The simulator selects pixels on a canvas. The region is cropped and sampled before comparison with stored vectors. The reference labels belong to two generated training crops. Dragging the crop away breaks the match. The independent stress harness uses its own pixel generator.

**What does 90% mean?** The best stored example had a normalized distance corresponding to 0.90 similarity. It is not a calibrated likelihood. A weak score, close competitor, scene problem or unusual appearance can suppress a label.

**What actually determines the state?** The current code publishes observations. A rule can act on a repeated observation. A separate participant function must confirm changes. A graph demo never counts as that function. Replace this answer only after personally implementing, testing and explaining the decision policy.

**How fast does it detect a change?** Physical detection latency is unknown. The [loaded synthetic test](PHOTIC-STREAM.json) measured 29 ms median and 15,083 ms p95 from browser event creation to first local subscriber receipt. A shorter [instrumented repeat](PHOTIC-REPEAT.json) measured 12 ms and 229 ms, respectively. With [lower host load](PHOTIC-LOWLOAD.json), the same code measured 7 ms median and 12 ms p95. A consumer must check freshness. These timings exclude sensing and confirmation.

**Where did it fail?** The [9,600-crop holdout](PHOTIC-LIGHT.json) still has 188 missed dim lamps and 42 false accepts. Of these, 41 are nearby hues and one is a partial shadow. That is a reason to verify the actual setup before automating any action.

**Can I trust an unknown?** Unknown tells the consumer to withhold a label. It cannot explain what the instrument is actually doing. An unfamiliar input that looks like an example may still pass. The operator should check the instrument.

**What leaves this computer?** Ordinary capture and recognition are local. The opt-in server is on loopback. A configured webhook can transmit a signed event to an approved destination. Sponsor uploads are separate actions. A connected external agent or speech service can have its own data practices. Sensitive scenes should stay outside the demonstration.

**What happens on failure?** Disconnects stop monitoring, new sources reset the window and interrupted recordings are discarded. An API failure stops sharing while local monitoring continues. Events can be lost during an outage and history rolls over. The prototype has no uptime guarantee.

**What did the participant write?** At this checkpoint, the participant specified the product and reserved three contributions. OpenAI Codex generated the current implementation and checks. Before submission, point to the participant’s actual revisions, explain a design choice and show a failing case they fixed. Keep the [full record](../AI_USAGE.md).

**What did Adaption improve?** There is no measured improvement. The SDK paths were exercised against mock transports. An authorized operator would need reviewed training rows, permission, verified costs and a frozen matched evaluation. Dataset quality scores alone would be insufficient.

**Would anyone pay?** The initial buyer hypothesis is a university teaching lab with repeated transcription tasks. Ask to see actual work and the cost of checking uncertain values. The [calculator](BUSINESS.md) is a sensitivity analysis. There are no recorded interviews, sales or measured savings.
