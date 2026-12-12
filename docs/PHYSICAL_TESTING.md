# Physical-device checklist

**No physical validation has been performed.** These are operating instructions for exercising the software. The participant chooses and documents the research question, cases, labels, repetitions, recording groups, split assignments, scoring and acceptance criteria in [the evidence ledger](BENCHMARKS.md).

## Prepare the bench

1. Use an existing visible indicator or display that can be observed without opening or modifying equipment. Keep people, identifying paperwork and screens unrelated to the test out of frame. Obtain permission to record. Use a noncritical demonstration where missed observations cannot cause harm.
2. From the checkout run `npm start`, open [StateLens](http://127.0.0.1:4317) and keep this origin for the entire session. Use a supported webcam or an iPhone already offered as a camera by macOS. Keep the browser window visible. Use a stationary support. Disable unneeded external destinations.
3. Choose **Launch app → New device**. Enter a nonidentifying name and category. Choose **Camera** and allow video. In **Capture settings** choose the intended camera, preferred width and target fps. Select Camera again to apply a different input or width. Check the actual processing dimensions and rate in the strip below the feed.
4. Frame the subject front-on with some stationary texture around it. Avoid reflections and overexposed highlights. Verify that the displayed picture and the physical device agree. A camera permission failure, source loss, glare or insufficient resolution is a result to record. Reconnect after correcting it.
5. Keep a session log outside the app. Record source, dates, camera settings, actual distance, lighting, expected values, reference timestamps and reasons for any exclusions. A local profile stores derived features and events. It does not save the source video. Use an independent recording method with permission if you need reviewable video or timing truth.

## Indicator or switch

1. Verify the meaning of the visible appearance with the device's own documentation or a known action. Draw a tight box over the signal. **Find LED** can suggest a saturated area. Verify the crop and rename the region. Select **Visual state**. Drag to move or use the corner to resize. With a region button focused, arrow keys move it and Shift plus arrows resize it.
2. Keep enough pixels to cover the signal. Four source pixels per axis is the minimum visual check. An overexposed white patch loses color. Empty darkness can be rejected by the spatial path. If the appearance depends on a switch position, include the parts that visibly move.
3. Once the framing is stable, choose **Lock scene**. Unlock before editing. A failed lock needs more textured surroundings. Relock after changing the camera position. Small translations can be corrected. Review all apparent matches after a shift.
4. Use a training session to enter the verified state name and nonidentifying conditions. Select **Record 3s**. Keep the intended behavior present for the full window. Repeat using the independent examples in your plan. Review the learned states and remove mislabeled examples. Do not place evaluation clips in training.
5. For steady labels with at least three independent examples, optionally enable **Unusual appearances → Reject unusual matches**. Note the labels listed as active. Inspect any feature cited in a rejection. Record whether the check was active in your evaluation. Watch the result, similarity, reason and plot before choosing **Start monitoring**. For the automation demonstration use **Label observed → Log alert** with an exact taught label. Use **Automations → Recent alerts** and **Event log** to verify the alert and its source. If testing speech, sound or browser notifications, test permission and actual output separately.
6. Present an unfamiliar appearance or briefly obscure the signal without touching the equipment. Check whether Unknown or a questionable match appears. Try the lighting, distance and movement conditions you chose. Preserve wrong answers and missed events. A dark cover and a genuinely dark signal may look identical.

## Numerical instrument

1. Select an existing display with clear, equal-width seven-segment cells. Draw a box tightly around the cells only. Avoid icons and units. Choose **7-segment**, enter the cell count from 1–8 and enter the unit. Include a leading minus as its own cell. A decimal point belongs to the lower-right area of the preceding cell.
2. Aim for at least 16 horizontal source pixels per cell and 24 pixels in height. Use **Dark digits** if appropriate. Try **Automatic contrast** or adjust Cutoff against your calibration material. Readings can be wrong even when the mask is valid. Verify the actual visible value independently.
3. Start monitoring, let the visible reading change normally and inspect the number, recent min/max and plot. In **Event log**, filter by region, choose the time range and download CSV and JSON. Verify timestamps, units, missing readings and expected sign and decimal placement.
4. For a dial choose **Red dial**. Frame a centered, straight-on circular face with a single red needle. Use a linear scale increasing clockwise. Enter start and end angles relative to twelve o'clock and the corresponding minimum, maximum and unit. The sweep must be positive and less than a full revolution. Skip incompatible dials. Never infer an instrument's accuracy from the test fixture.

## Unfamiliar blinking signal and event client

1. Finish both [participant algorithms](BUILD_YOUR_CORE.md) first. Use your own controlled signal on a separate device or second display. Clearly identify a screen-generated source as a controlled optical target even when captured by a camera. The built-in Pulse fixture alone is a synthetic software check.
2. Choose a new device, enable both recognition switches, define a visual region and capture the demonstrations from your training plan. Check actual source timestamps and sampling support. Teach only what you can independently label. Use separate recordings for later trials.
3. Use the [client commands](API.md) with **Developer → Enable sharing**. Start the separate stream consumer, start monitoring and present your intended changes. Compare the device and region IDs, sample clock, source, match and event ID in the two views. Distinguish signal.observed from state.changed. Leave **Preview synthetic graph** unchecked. Inspect the real transition count, timestamps and durations.
4. To try a peer rule, open two different profiles in separate visible windows of the same origin. Select different cameras if available. Configure **Also require** with the other profile's visual region and exact label. Start both. Confirm the rule stops matching when the other source disconnects. Record any camera contention, throttling or missing peer data.

## Replay, preserve and close

- Choose **Open video** to play a consented local recording. Recheck framing. Play before capturing examples. Pausing, seeking or reaching the end stops logging. Restart monitoring manually. Reopening the same video creates a new session ID but the underlying recording must stay in one partition.
- For validation or test captures check **Hold out next example from training** before each capture. The checkbox resets. Use independent ground truth and the [review index and scorer](ADAPTION.md) after export. Avoid examining test predictions until your analysis rules are frozen.
- Save filtered CSV, full JSON and **Developer → Export profile** before the 2,000-event log rolls over. Store private data under ignored datasets/ or another private location. Keep a separate record of hardware, software version and failures. Profile import creates new IDs.
- Disable sharing, stop monitoring, disconnect, verify the camera indicator turns off and close the client. Delete unwanted profiles and exported files separately. Redact credentials, names, environment details and incidental footage before sharing any evidence.
