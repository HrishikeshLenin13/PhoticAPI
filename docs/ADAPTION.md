# Adaption and the local comparison workflow

**Status** — No sponsor credentials, uploaded records, paid operations, live datasets, real checkpoints or sponsor improvements. The optional Python SDK integration has been tested with intercepted HTTP and a mocked file-upload method. The scorer used a local stand-in for model responses. Neither test establishes that a particular remote job will be accepted.

**Eligibility first.** Read the [age, privacy and budget checks](#eligibility-and-privacy) before proceeding. Keep all remote steps disabled without eligibility and approval.

## Why this experiment

A camera user can provide examples of a machine's visible behavior. The proposed secondary task is to translate short, structured measurements into one reviewed label or JSON null. It lets an interpreter handle conditions and sequences that the spatial baseline cannot distinguish. The local algorithm remains usable if the larger model is slow, costly or worse. There is no evidence that the sponsor platform can improve a raw numerical sensor directly.

[Adaptive Data](https://docs.adaptionlabs.ai/adaptive-data-quickstart/) describes transformation of datasets. The [adapt method](https://docs.adaptionlabs.ai/api/python/resources/datasets/methods/adapt/) and [expansion guide](https://docs.adaptionlabs.ai/adaptive-data/expand-data/) support estimate requests. The [AutoScientist quickstart](https://docs.adaptionlabs.ai/autoscientist-quickstart/) describes training and the [model catalog](https://docs.adaptionlabs.ai/autoscientist/supported-models/) lists requirements that depend on the selected model. The [event page](https://launchhacks-v.devpost.com/) advertises participant credits. Redemption, balance, eligibility and availability for this account have not been verified.

## Offline setup

Core monitoring needs none of these credentials. Use the checkout, Node and Python 3.13 for the optional workflow. The isolated virtual environment is already prepared on the development Mac. To recreate it from the project root run

```sh
npm run build
mkdir -p datasets
python3.13 -m venv .venv
.venv/bin/python -m pip install -r sponsor/requirements.txt
.venv/bin/python sponsor/test_adaptive.py
```

The prepared development environment was created with uv. Its dependency check is `uv pip check --python .venv/bin/python`. The fresh standard-library virtual environment above includes pip. Both environments passed the nine Phase 3 checks. Phase 4 adds an enforced eligibility hold test. The SDK is pinned to adaption 0.21.0. Keep all input, output and credentials private. The scripts refuse to overwrite existing outputs. Use a new file for each revision.

## Inventory and recording groups

1. Write your own [evaluation plan](BENCHMARKS.md) before final collection. Select a dedicated visual region. Use original recordings with verified reference labels. Enter nonidentifying recording conditions including lighting and camera setup. Do not write the answer or any hint of the label into the conditions. Use **Hold out next example from training** for every held-out capture. Export the profile via Developer and save it as datasets/profile.json.
2. Run `node tools/inventory.mjs datasets/profile.json datasets/inventory.json`. Review region and example IDs, session IDs, frame counts and source clocks. The inventory assigns no partitions, truth labels or evaluation trials.
3. Create datasets/manifest.json as a JSON array with one row per session. Associate each session with the true original recording. Reopening the same file creates another session. Map all copies of an original to the same recording and split. The CLI cannot discover duplicate footage on its own. Use train, validation or test. The following shows the structure only.

```json
[
  {"session":"training-session-id","recording":"original-training-recording","split":"train"},
  {"session":"validation-session-id","recording":"different-recording","split":"validation"},
  {"session":"test-session-id","recording":"another-recording","split":"test"}
]
```

4. For an explicitly adjudicated training negative, the corresponding train row can have an optional `unknownExamples` list of example IDs from that session. The converter emits a null target and the offline nearest-example baseline excludes those negatives from its known labels. The live studio does not read this external manifest. Keep an offline research export separate from live calibration. Avoid contaminating the live model with a negative label.
5. Pick the region ID from the inventory. Paste only that ID when prompted.

```sh
read -r REGION
node tools/dataset.mjs datasets/profile.json datasets/manifest.json datasets/train.jsonl "$REGION"
.venv/bin/python sponsor/adaptive.py plan --file datasets/train.jsonl
```

The converter skips built-in synthetic fixtures and excludes validation and test recordings. It refuses missing assignments, conflicting recording groups, empty training data and examples marked held out under a train assignment. A local video can still contain generated content. Verify its provenance manually. The exported instruction contains relative milliseconds, RGB, luma, source, conditions and optional participant features if selected in the profile. Each response contains a JSON state. No raw frames, device names or session IDs are included. Labels and conditions can still disclose private information. Inspect every row before approval.

## Reproduce the local baseline

Make a plan file under datasets/. Set manifest to the **full array from the manifest file**, region to the selected ID and partition to validation or test. Provide your own trials. Frame is a zero-based sample index within the example. Expected must be a known training label or JSON null. Condition is for grouping reports. The format below is illustrative. Copy no invented observations into evidence.

```json
{
  "manifest": [
    {"session":"training-session-id","recording":"original-training-recording","split":"train"},
    {"session":"validation-session-id","recording":"different-recording","split":"validation"}
  ],
  "region":"region-id",
  "partition":"validation",
  "trials":[{"example":"held-out-example-id","frame":0,"expected":null,"condition":"participant-defined"}]
}
```

Run the baseline on your declared validation plan before considering sponsor spend. Keep test results sealed until the comparison is frozen.

```sh
node tools/score.mjs datasets/profile.json datasets/plan.json datasets/baseline.json
```

Open **Lab → Load report**. The JSON contains the input digest, source types, selected baseline, threshold, per-case outputs, confusion matrix with truth on rows, per-class precision and recall, accuracy, macro F1, unknown rejection, latency and condition groups. Macro F1 averages over ground-truth classes present in each group, including unknown where tested. Duplicate frame trials, mixed built-in synthetic and other sources, cross-partition cases and invalid outputs are rejected. The scorer rebuilds its training set using only the train assignment. It can use up to three seconds of earlier samples ending on the selected frame. The spatial baseline uses that final frame. The report records the optional appearance check and reproduces it using only eligible training examples. Document the different evidence available to each method.

An optional top-level adjudication object accepts integer hits, extras and misses, positive minutes and optional arrays latencyMs and readingErrors. Those must come from your own independent event alignment. The scorer computes false events per minute, missed fraction, mean latency and mean absolute reading error. It does not derive event counts from classification trials. Report absent metrics as unmeasured.

## Disabled integration reference

**The public release has no live SDK client factory.** All CLI actions except the local plan fail closed, even if credentials and approval flags are present. The following historical operator reference is inactive. Keep it disabled pending organizer confirmation of eligibility under applicable sponsor terms, a separately reviewed implementation change and explicit permission for any transfer or expense. Do not enter or share credentials while this hold is active.

The following are operator instructions for future approved use. Nothing here has been run against the sponsor. Check the competition's third-party tooling rules, credit balance and service terms. Verify destination, contents, budget and scope before each remote operation. Do not paste keys into chat or save them in the repository. Use an isolated shell. Read the key silently, then read the reviewed SHA-256 from plan.

```sh
read -rs ADAPTION_API_KEY
export ADAPTION_API_KEY
read -r DIGEST
.venv/bin/python sponsor/adaptive.py upload --file datasets/train.jsonl --approve-upload "$DIGEST" --remote
```

Use the returned dataset ID. Set ROWS to your reviewed positive cap. Check dataset status first. For adaptation, the SDK request maps instruction and response, requests minimal JSON answers, preserves labels and measurements in its instructions, disables prompt rephrasing and reasoning traces, and requests deduplication. This is a request to a model. Validate the returned data independently.

```sh
read -r DATASET
read -r ROWS
.venv/bin/python sponsor/adaptive.py status --id "$DATASET" --remote
.venv/bin/python sponsor/adaptive.py quote --id "$DATASET" --operation adapt --rows "$ROWS" --remote
```

Pause for approval of the quoted credits. Only after approval enter the ceiling. A fresh estimate above it aborts the operation. A quote is not a billing guarantee. The CLI sets deterministic idempotency keys on mutation requests where supported.

```sh
read -r CEILING
.venv/bin/python sponsor/adaptive.py adapt --id "$DATASET" --rows "$ROWS" --approve-estimate "$CEILING" --remote
```

Use the resulting dataset ID for status, quality evaluation and export once ready. If expansion is justified, quote with `--operation expand` and run `expand` in place of `adapt` only after separate approval. For expansion ROWS is the similar-row request. Keep generated rows training-only. Reject impossible timings, inconsistent labels, leaked answers and changed measurements. Never claim generated rows as physical measurements.

```sh
read -r DERIVED
.venv/bin/python sponsor/adaptive.py status --id "$DERIVED" --remote
.venv/bin/python sponsor/adaptive.py evaluation --id "$DERIVED" --remote
.venv/bin/python sponsor/adaptive.py export --id "$DERIVED" --file datasets/derived.jsonl --remote
.venv/bin/python sponsor/adaptive.py models --remote
```

For a corrected training set, review a new two-column JSONL, plan again and get fresh upload approval. Use `upload --raw` with the file, reviewed digest and remote flag for a ready instruction dataset. Keep the reviewed ID separate from unreviewed output. Check [training requirements and options](https://docs.adaptionlabs.ai/api/python/resources/autoscientist/methods/create/) manually. The CLI enforces at least 1,000 ready rows. A single region holds only 50 examples. Do not generate filler to meet a minimum. If eligible data or a defensible budget is unavailable, stop at the documented data review.

For the optional raw upload, first put the independently reviewed training JSONL in datasets/reviewed.jsonl. Review the plan and obtain approval for that digest. Run the last line only after approval.

```sh
.venv/bin/python sponsor/adaptive.py plan --file datasets/reviewed.jsonl
read -r REVIEWED_DIGEST
.venv/bin/python sponsor/adaptive.py upload --raw --file datasets/reviewed.jsonl --approve-upload "$REVIEWED_DIGEST" --remote
```

Training needs a separate pricing check and explicit approval. There is no automatic training price ceiling here. The runner requests instruction training for one iteration. Enter the approved dataset and model IDs, then use the returned experiment ID for status and [checkpoint download](https://docs.adaptionlabs.ai/autoscientist/download-the-model/).

```sh
read -r REVIEWED
read -r MODEL
.venv/bin/python sponsor/adaptive.py train --id "$REVIEWED" --model "$MODEL" --approve-training "$REVIEWED" --remote
read -r EXPERIMENT
.venv/bin/python sponsor/adaptive.py run-status --id "$EXPERIMENT" --remote
.venv/bin/python sponsor/adaptive.py checkpoint --id "$EXPERIMENT" --file datasets/checkpoint.tgz --remote
unset ADAPTION_API_KEY
```

## Candidate inference and provenance

Select a trusted local runtime compatible with the actual checkpoint and its license. No model or runtime is bundled. Verify that it serves the selected model on IPv4 loopback with an OpenAI-compatible POST /v1/chat/completions endpoint and no upstream forwarding. Enter the local port and served model name. The evaluator uses temperature zero and accepts only a single JSON key named state holding a known label or null. Invalid model outputs abort scoring. Keep the failure record and never remove the failed cases to improve scores.

```sh
read -r MODEL_PORT
read -r SERVED_MODEL
node tools/score.mjs datasets/profile.json datasets/plan.json datasets/comparison.json "$MODEL_PORT" "$SERVED_MODEL"
```

Load the comparison into **Lab**. Match the input digest with the earlier baseline. Report candidate timing as local request and generation time, baseline timing as in-process classification. These exclude physical capture. A single paired comparison cannot isolate the effect of adaptation from the choice of model. Preserve a source revision, approved input hashes, model identifier, actual costs, run IDs, reviewed and rejected row counts, physical evidence, errors and limitations privately. Publish only approved, redacted evidence. No live monitoring depends on these steps.

## Eligibility and privacy

Documentation checked on December 12, 2026.

**Check eligibility before any live step.** Adaption’s [terms of service](https://adaptionlabs.ai/terms-of-service), dated February 24, 2026, restrict use and registration to people 18 and older. An event credit offer alone does not establish an exception. If this applies to you, keep the workflow offline pending an applicable written exception from Adaption. Use only an account you are authorized to use.

| What was checked | Consequence for this project |
|---|---|
| [Python SDK authentication and errors](https://docs.adaptionlabs.ai/api/python/) | The SDK supports ADAPTION_API_KEY. The disabled release does not read a live key or construct a real client. A missing key fails locally. Check authentication for 401, permissions for 403, IDs for 404 and schema for 422. After 429, timeouts or server errors, check status and credit history before any retry. Never send an API key through the browser |
| [File ingestion](https://docs.adaptionlabs.ai/api/python/resources/datasets/methods/create/) and [ready training data](https://docs.adaptionlabs.ai/autoscientist/run-on-non-adapted-data) | StateLens accepts a reviewed two-column JSONL with a string instruction and a JSON-encoded string response. Standard upload prepares material for adaptation. The raw branch explicitly maps prompt to instruction and completion to response for a training-ready table. The SDK also uses a presigned storage URL during upload. Remote transfers require prior approval |
| [Adapt estimates](https://docs.adaptionlabs.ai/api/python/resources/datasets/methods/adapt/) and [similar-row expansion](https://docs.adaptionlabs.ai/adaptive-data/expand-data/) | Quotes contact the service. An adaptation estimate can save configuration without launching the job. The runner requests a fresh quote and rejects missing, non-finite or excessive amounts. Expansion requests new rows. Neither quote covers a separate training job. Reconcile actual costs in the account |
| [Dataset evaluation](https://docs.adaptionlabs.ai/adaptive-data/evaluate-dataset-quality/) | Run the separate evaluation command below using the resulting dataset ID. Wait for a terminal status. A skipped, failed or incomplete evaluation supplies no improvement claim. Sponsor grades describe dataset quality. Device classification still requires identical independent trials on the local baseline and candidate |
| [Instruction training limits](https://docs.adaptionlabs.ai/autoscientist/supported-models/) and [run creation](https://docs.adaptionlabs.ai/api/python/resources/autoscientist/methods/create/) | SFT needs 1,000 effective rows. The runner conservatively checks 1,000 already reviewed ready rows, uses one training iteration and leaves batch size at the model default. Review the model’s context length to avoid truncation. The runner has no training cost estimator. Obtain a separate verified budget and explicit approval |
| [Model download](https://docs.adaptionlabs.ai/autoscientist/download-the-model/) | Check success and download availability. Keep the digest and file private. Confirm license, base model, format, runtime support and resources before serving locally. This repository does not supply an inference server |
| [Privacy policy](https://adaptionlabs.ai/privacy-policy), sections 6, 8, 9 and 11 | Inputs and outputs may be processed by third-party AI providers and information may cross borders. Personal information is generally retained for the stated purposes with a three-month post-account limit subject to legal exceptions and backup handling. This is no guarantee of an individual dataset’s deletion schedule or exclusion from model training. Verify permitted use, deletion and storage terms before uploading. Use only non-sensitive authorized training data and keep validation and test material local |

After the approved adaptation and its ingestion checks, query dataset quality separately. Capture both status and any quality object. If pending, check again manually. Skip this command if no remote work has been authorized.

```sh
.venv/bin/python sponsor/adaptive.py evaluation --id "$DERIVED" --remote
```

**Offline verification.** Ten tests use a synthetic row, intercepted SDK calls, an intercepted object-store PUT and local temporary files. They exercise the exact-byte approval boundary, stricter JSON parsing, SDK request construction, quote rejection, training guards, model listing, checkpoint retrieval, rate limiting, download staging and separate quality status. No account, acceptance response, credit balance, dataset, deployment, checkpoint or measured sponsor improvement exists from these tests. Keep the [receipt checklist](SUBMISSION.md) empty for live work until it happens.
