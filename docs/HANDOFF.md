# Participant release checklist

**First review [the failed timing cases](FINAL.md#timing-failure-and-teammate-correction-specification).** Keep frequency-based claims out of the film until the authors revise and independently verify their algorithms. Use a steady indicator, the second terminal and the supplied mixed-color counterexample for the main demonstration.

The software is ready for synthetic review. The [rules](https://launchhacks-v.devpost.com/rules) require participant code and an attribution in the project description. Work in your own voice and record what you actually changed. A commit associated with your account does not establish who wrote the code.

## 1. Verify the team’s two algorithms

From this checkout, run the following in Terminal. Use the address it prints. If the studio is already running, use that instance or set `PORT=4321 npm start` in a new terminal. Keep the bearer token private.

```sh
cd "$HOME/Documents/StateLens"
git status -sb
npm ci
npm start
```

Open [the studio](http://127.0.0.1:4317), choose **Open Photic Studio → Try demo → Tutorial** and work through Timing, Changes and Integration. Read [the contracts and pseudocode](BUILD_YOUR_CORE.md), [types](../src/types.ts) and [conditional tests](../tests/participant.test.mjs).

The team added [timing and transitions](https://github.com/HrishikeshLenin13/PhoticAPI/commit/e804871) and [clock-reset handling](https://github.com/HrishikeshLenin13/PhoticAPI/commit/0e4d87e). Both commits include Copilot co-authorship. Preserve them. Review [the timing implementation](../personal/temporal.ts), [state machine](../personal/transitions.ts) and [tests](../tests/participant.test.mjs) with the authors. Record the division of work and AI assistance accurately.

In a second terminal, use the same project directory.

```sh
cd "$HOME/Documents/StateLens"
npm run verify:personal
npm run check
npm run lint
npm test
npm run e2e
git diff -- personal tests
```

Require all nine participant tests to run and pass with zero skips. Reload Tutorial and select **Run interface checks**. A literal-output fixture is only a wiring test. In a new Studio profile open **Monitor → Capture settings** and enable **Use temporal signatures for this profile** and **Confirm state changes for this profile**. Teach new sequences. Confirm the actual `state.changed` events, timestamps and graph with the graph preview off. Compare against the spatial profile on your own evaluation material.

## 2. Own the experiment

Fill in [the blank evaluation ledger](BENCHMARKS.md#physical-evaluation--participant-design-required) before collecting final data. Personally choose the research question, devices, conditions, labels, recording groups, split, repetitions, independent truth source, treatment of gaps, scoring and failure criteria. Preserve a dated copy of the plan. Keep unreviewed material outside Git. Report negative and ambiguous outcomes.

## 3. Exercise real hardware

Use the MacBook camera or a webcam, a stable support, and equipment you can operate normally with permission. One filming option is an existing USB speaker or charging case with a documented visible indicator. For a second device, use an independent timer or clock with a clear seven-segment display. A compatible red-needle dial is optional. Only claim patterns and meanings actually observed on your chosen devices. No electrical modifications are required.

1. Follow [the camera guide](PHYSICAL_TESTING.md). Select the real camera, check the displayed processing rate and frame a tight crop. Teach from training material, then verify on separate observations. Keep bystanders, serial numbers, paperwork and credentials out of view.
2. Use **Automations → Label observed → Log alert** for a taught label. In Developer enable sharing only on the trusted local machine. Use the [second-terminal instructions](API.md#connect-another-program) to match an actual event ID on the stream and in the UI. Keep the token and request headers out of the recording.
3. For stable intervals, **Start monitoring → Device test**. Declare the source, enter the anonymous original recording group, condition, independently checked reference and duration, then **Measure interval**. Use **Download benchmark** before reloading or changing calibration. Preserve reports privately. Review interruption reasons, coverage and false accepts. Collect independent change-time evidence separately if making latency claims.
4. Turn off sharing, stop monitoring and disconnect. Verify the camera indicator turns off. Compare reported results with your own records before publishing any aggregate.

## 4. Review the final revision

Update [AI_USAGE.md](../AI_USAGE.md), the physical ledger, README, [rubric](RUBRIC.md) and [Devpost text](SUBMISSION.md) with exact personal contributions and supportable results. Keep raw profiles, videos, identifiers and tokens private. Stage only reviewed source, tests and documents. Inspect each staged diff and use a meaningful message for the actual change.

```sh
git diff --cached --check
git diff --cached --stat
npm run audit:release
npm run test:package
npm run test:public
git status -sb
```

Use fast-forward pushes only after committing reviewed work. Send your actual development branch to GitHub and merge the reviewed work into main before supplying the final SHA. The single-file Judge build deliberately excludes personal hooks, cameras and storage. Use the full studio to demonstrate the personal implementation.

For the current branch, review `git diff -- personal tests` and stage only your own code, relevant tests and sanitized documentation. Use `git diff --cached`, then `git commit` with an accurate message followed by `git push --atomic origin HEAD:main HEAD:codex/statelens`. Stop to review any remote changes if a fast-forward is refused. Keep dated evidence of your own decisions.

## 5. Submit

1. Follow the [filming plan](STORYBOARD.md). Caption the final recording. Check video permissions signed out. Keep the short synthetic walkthrough labeled as a separate software demonstration.
2. Recheck [the public tour](https://photicapi.vercel.app/#judge) while signed out. It deliberately excludes personal hooks. Demonstrate those locally on camera. Only upload reviewed [static output](DEPLOYMENT.md) when updating the site. Never supply a localhost address as a public demo.
3. Use the [local synthetic audit](ADAPTIVE.md) independently. Keep sponsor uploads and training paused until eligibility, credit provenance, a quote and explicit approval are recorded. Do not delay the main submission for the [conditional sponsor demo](ADAPTION.md#conditional-demonstration).
4. Open [LaunchHacks V](https://launchhacks-v.devpost.com/) and use the project submission form. Confirm the team, current deadlines, rules, eligible tools and required fields. Enter the title, pitch, narrative with direct AI attribution, technologies, source URL and actual video. Add approved screenshots and demo URL if applicable. Review as a judge, submit yourself and verify receipt.

The [official deadline](https://launchhacks-v.devpost.com/rules) checked on December 14 is **December 15, 2026 at 8:00 pm Chicago time**. Confirm the December 11–15 creation window, team limit of four, personal eligibility, originality, permitted external tooling, AI attribution in the description, source link and accessible video. Sponsor eligibility is a separate question. Ask organizers for written confirmation before any sponsor upload or training and obtain explicit authorization before any data transfer or credit use.

Open [My projects](https://devpost.com/submit-to/21633-launchhacks-v/manage/submissions), select your entry, use the [draft](SUBMISSION.md) and [thumbnail](brand/devpost.png), complete your personal sections, remove drafting prompts, check the gallery and all URLs signed out, confirm applicable categories and submit yourself. Keep the submission confirmation. The project has not been submitted by Codex.
