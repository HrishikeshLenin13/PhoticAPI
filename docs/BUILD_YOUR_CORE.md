# Your three engineering contributions

These components belong to the participant. The supplied hooks intentionally abstain. Keep your intermediate revisions and reasoning. Use the sketches below to design and write your own algorithms. Rebuild after edits and reload the browser.

## 1. Start with a timing sketch

Open [personal/temporal.ts](../personal/temporal.ts) and [the types](../src/types.ts). Draw a square wave on paper. Mark the timestamps of two adjacent rising edges and a falling edge. If the edges rise at 130 and 630 ms, their separation is 500 ms. That is 2 Hz. A fall at 330 ms gives a 200 ms pulse and a 0.40 duty fraction. Counting bright frames instead would bias the estimate if the camera stalls.

Your function accepts a read-only sequence of spatial samples, oldest first. The studio passes approximately three seconds per region, using media timestamps in milliseconds when available. Training windows can be slightly longer. Luma mean, median, deviation and quadrant averages are on a 0–255 scale. RGB uses the same scale. HSV hue is degrees, saturation and value are fractions. Bright is the fraction of pixels at or above 128 luma. Contrast is deviation divided by mean with a floor of one. Dominant is a representative color from the most populated quantized RGB bin.

Return null while collecting evidence. Return a Temporal object with a fixed-length finite vector and a reliability flag otherwise. Optional fields are hz, duty and pulseMs. An uncertain rate can be omitted. A steady state can still have a reliable color signature. A missing sample interval is not an off pulse. Your vector replaces the frame-only vector for both training and prediction. The current similarity calculation is max(0, 1 − Euclidean distance / 2). Scale your vector deliberately, retain color information and reconsider thresholds on validation data.

Pseudocode to refine in your own design

    check span, timestamp order, gaps and valid samples
    choose a brightness reference and deal with noise
    identify complete pulses with separate entry and exit criteria
    estimate period from comparable edges and measure pulse widths
    assess whether sampling supports the estimate
    combine timing with spatial evidence in a normalized signature

Decide how much missing time to tolerate, how to handle no edges, and what to do if phase or exposure changes. A sample rate above twice the signal frequency is a minimum for an ideal sinusoid. Narrow pulses need enough samples during the shorter interval. Inspect real sample gaps. If ambiguous, abstain. Set temporalEnabled to true only when ready. Run npm test. The synthetic timing test then becomes active. Add your own cases with dropped frames, slow blinking, changed duty, constant color, and adversarial lighting. One-frame demo examples do not have timing data. Replace them with recordings.

## 2. Confirm changes

Open [personal/transitions.ts](../personal/transitions.ts). Return a new closure from createMachine. Each instance serves one region during one continuous monitoring period. It receives a Match and a millisecond timestamp at processing cadence. Its output is null or exactly one Decision containing previous, current and at. Null labels mean unknown. Use the supplied sample clock for at. The event publisher handles wall time. The graph and transition rules unlock through this contract.

    decide what evidence is admissible and how to handle discontinuities
    track a candidate separately from the confirmed state
    require both adequate elapsed support and enough consecutive observations
    decide how long uncertainty should persist before invalidation
    validate a proposed change against any constraints
    emit once on confirmation, otherwise abstain

Write down your initialization and unknown-state policies. Test single-frame errors, a genuine change, duplicates, loss, re-entry, long gaps and two independent regions. Repeated observations are intentional. Do not treat those as confirmations. The provided spike test becomes active when your factory returns a closure.

## 3. Own the experiment

Complete [BENCHMARKS.md](BENCHMARKS.md) before collecting final results. You decide the questions, devices, modes, conditions, labels, replication, partitioning and analysis. Keep ground truth independent of model predictions.

    write down hypotheses, success criteria and scoring rules
    identify distinct original recordings and lock group assignments
    use only training recordings to fit and augment
    choose thresholds on validation data, then freeze the pipeline
    score each frozen system on the same untouched material
    preserve all misses, false alarms, timing and negative results

Reopening a video creates a new session ID. Group those IDs under one original recording in your manifest. Never teach the studio a validation or test segment in the profile used as your baseline. Save exports before the bounded log rolls over. Ask for review with your code, tests, decisions and redacted failure examples.

## Activate your implementation

1. Start from your own notes and edit only the relevant participant source for each algorithm. `extractTemporal(window: readonly Sample[]): Temporal | null` is the timing hook. Set `temporalEnabled` in that same file only after you have written it. Leave the spatial baseline intact. Empty, repeated and irregular samples are good tests for your own choices.
2. In the other file return a `Machine` from `createMachine()`. Its call signature is `(observation: Match, t: number) => Decision | null`. There is a capability check during startup. Keep the factory free of side effects. The runtime creates new instances per region for monitoring. Confirmations must use the supplied source clock. The host adds duration only after a decision. It does not infer state changes.
3. Run `npm run check`, `npm run lint`, `npm test` and `npm run e2e`. The six conditional contract tests in [participant.test.mjs](../tests/participant.test.mjs) activate independently. Add your own tests to the suite. Neither a contract pass nor the browser test that injects fixed fixture outputs measures real algorithm quality.
4. Reload the app after building. Open **Monitor → Capture settings**. Enable **Use temporal signatures for this profile** and **Confirm state changes for this profile** when the implementations are installed. The switches appear only for available hooks or previously enabled profiles. Both start off on new profiles. Changing them stops monitoring. Recheck calibration and then explicitly restart. Store the spatial reference export before switching. Use fresh sequences for a timing profile and keep the one-frame demo for the spatial path.
5. A reliable temporal signature is compared by the same distance and score-gap policy as other examples. Missing timing evidence abstains. The comparison chart always describes spatial separation. Inspect the waveform, optional evidence.hz and reason. Check that only your confirmations reach **Event log → State graph** with the synthetic preview off. Try state-entered, exited, changed and maintained rules and inspect raw event IDs.
6. Complete your own design record in [the evidence ledger](BENCHMARKS.md) and follow [the collection guide](PHYSICAL_TESTING.md). Fill the manifest and trial list yourself. The scorer respects the exported profile's timing flag and rejects a timing profile if the module is unavailable. Review your errors before updating the [assistance record](../AI_USAGE.md) with personal contributions. Document any later AI review honestly.

## Work one small revision at a time

1. Open the project in your editor. Read [Sample, Temporal, Match and Decision](../src/types.ts) beside the two participant files. Trace one small hand-drawn signal through the boxes in the [architecture diagram](../README.md#from-pixels-to-a-second-program). A function receives data and returns one answer. A closure retains its own memory between calls. Write down which data you want to remember and why.
2. Make an initial baseline record before editing. Save the output from the commands below with the date and your notes. Six conditional cases should skip while both hooks abstain. A skip is unfinished work.
3. Work on the timing file first. Write your own function in stages and try it on paper before turning on the feature. Use the sample clock, report frequencies in cycles per second and duty as a fraction. Check the vector against itself and an unrelated example. A reliable signature with an empty or changing vector cannot support meaningful distance comparisons.
4. Enable only your first hook. Run the focused test command. Three timing cases should now execute. Compare the first unexpected value with your hand calculation. If the shift test fails, check whether the absolute recording start leaked into a relative measurement. Explain your own choices about noise and insufficient evidence. Preserve failing examples.
5. Implement the transition file separately. The factory returns a fresh function each time. Trace A, an isolated B, A again and sustained B in separate columns for each region. Only your algorithm decides when to confirm, abstain or return to unknown. The remaining three contract cases start running when the factory returns a function. Check that confirmation time belongs to the input clock and never comes from the wall clock.
6. Run every suite, then make a new profile and activate the settings above. Record **your** physical observations and failure cases. Design the independent evaluation before final collection. Write down your choices and rationale in a versioned document of your own. Keep a dated revision for each human-authored change and disclose any review help.

```sh
npm run build
node --test tests/participant.test.mjs
npm run check
npm run lint
npm test
npm run e2e
```

| What you see | Check first |
|---|---|
| A setting is missing | Rebuild and reload. Check the exported boolean or factory return value in the participant file |
| No timing match after activation | A single stored frame cannot establish a period. Inspect your sample count, time span, reliability flag and training vector dimension |
| A spike creates two events | Trace your candidate and confirmed values separately. Decide which observations may advance each one |
| The graph is empty | Verify that confirmations are enabled, monitoring is active, the correct region is selected and real state.changed rows exist |
| A test passes but a new recording fails | Keep the recording in its original split. Document the failure and decide how a future revision should be judged on fresh evidence |

The six bundled checks are AI-authored **software interface examples**. Their fixture tolerances do not choose any physical trial, acceptance criterion, adjudication rule or experimental design for you.

## Interactive review

Open any profile → **Tutorial**. Complete Timing and Changes by hand and use Integration to check your work. The panel has no arbitrary code runner. Edit your own TypeScript files locally and rebuild. From the project directory run the following commands with the development dependencies and Chrome installed.

```sh
npm run verify:personal
npm run check
npm run lint
npm test
npm run e2e
```

The first command builds, runs six conditional Node tests and exercises the tutorial in Chrome. Pending modules produce skips. A second browser test supplies literal answers solely to verify feedback. It does not measure your code. After installing both modules, require six Node passes with zero skips. Reload the studio, choose **Run interface checks**, inspect the two individual results, then test the actual profile switches as described above. Review source, tests and failure examples before using any result in the submission. Your protocol and evaluation remain separate work.

## Integration checkpoint

In **Photic Studio → Try demo → Tutorial**, answer the gap and region-scope prompts before coding. Write down an expected result before running each example. Keep debugging prints local. Do not print frames, tokens or device names.

| Stage | Inspect | Failure clue |
|---|---|---|
| Window | Sample times and span entering your extractor | A valid pattern shifts after a replay seek. Inspect clock discontinuities and reset behavior |
| Features | Vector length, finite coordinates and relative scales in training and prediction | A single coordinate dominates the distance. Compare a shifted sample of the same pattern with a different rhythm |
| Confirmation | Region, sample time, reliable label, candidate, current and returned decision | Duplicates or cross-talk suggest state was reused or not reset |
| Publication | Compare sample_ms, previous_state, current_state and event ID with the local stream | A raw observation alone is insufficient evidence of a confirmation |

Rebuild, reload and run **Run interface checks**. Inspect the six named contracts in [the test file](../tests/participant.test.mjs). Skipped means missing. Use a separate real recording for your validation. When the hooks work, compare a pair with similar spatial appearance and different rhythms under spatial-only and timing settings, then show only the behavior you actually measured. The public synthetic build always excludes those hooks. Ask for review of your actual source and independent cases before updating the disclosure.
