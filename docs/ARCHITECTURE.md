# Architecture and operating limits

[Decision diagrams and failure analysis](FINAL.md). The advisory path reuses frozen crop measurements. Its output is isolated from monitoring, rules and API events. The primary classifier and participant implementations remain unchanged.

The browser owns the capture session, calibration, local decisions and history. The Node process serves compiled static files and provides actual loopback access for another process. Neither the optional Python tools nor an internet connection sit in the monitoring path. See [the system diagram](../README.md#the-optical-state-compiler).

## The Optical State Compiler

The public experience and local studio share spatial readers. A device profile tells the reader which pixels matter and what the examples mean. The term compiler describes converting those definitions into a reusable reader and typed event contract. No code is generated from user input.

```mermaid
flowchart TB
  subgraph Public["Public website and portable Judge Mode"]
    A["Synthetic instrument"] --> B["Selected pixels"]
    B --> C["Photic Engine"]
    C --> D["Observation or Unknown"]
    D --> E["In-tab API and independent listener"]
    D --> F["Ephemeral log rule"]
  end
  subgraph Local["Photic Studio · trusted computer"]
    G["Camera / replay / labeled fixture"] --> H["Region and optional registration"]
    H --> I["Spatial samples"]
    I --> J["Example comparison / digits / dial"]
    I -. "optional temporal signatures" .-> J
    J --> K["signal.observed"]
    K -. "optional state confirmation" .-> L["state.changed"]
    J -. "eligible steady lamp rejection" .-> Q["Adaptive Intelligence · manual review"]
    K --> M["Rules and bounded IndexedDB history"]
    L -.-> M
    M --> N["Opt-in loopback companion"]
    N --> O["REST / SSE / Photic MCP"]
    N --> P["Optional authorized signed webhook"]
  end
```

There is no network route between the public listener and Studio. Source loss is recorded separately when monitoring. Raw labels can drive observation rules without asserting a confirmed state. A graph fixture is isolated from history. Browser camera and video capture run on the foreground main thread. Inspect the [spatial reader](../src/optics.ts), [event builder](../src/model.ts), [ordered publisher](../src/publisher.ts) and [companion](../server.ts).

## A frame through the system

```mermaid
sequenceDiagram
    participant C as Capture
    participant V as Vision
    participant P as Participant hooks
    participant S as Studio and rules
    participant B as Browser storage
    participant L as Loopback
    participant X as Other process
    C->>V: Frame and source time
    V->>V: Register outside signals, sample crops
    opt Participant temporal module enabled
        V->>P: Ordered spatial samples
        P-->>V: Signature or abstention
    end
    V->>S: Match or reading with quality
    opt Monitoring and state machine present
        S->>P: Match and source time
        P-->>S: Decision or no event
    end
    S->>S: Scheduled observation, explicit decisions and rules
    S->>B: Bounded event history
    opt Sharing enabled
        S->>L: Metadata and new events only
        L-->>X: Filtered SSE
        X->>L: Authenticated GET
        L-->>X: History or twin
    end
```

[Capture](../src/capture.ts) requests video only. Choosing another source releases tracks and object URLs. It prefers decoded media time, with a playhead fallback. The studio caps preview dimensions at 1,280 × 1,920 while preserving aspect ratio, samples at the selected target rate and skips repeated media frames. A seek, geometry edit or connection change resets the affected processing context. Camera and replay clocks can restart. UTC event creation time is a separate field. Hiding a tab can suspend processing. A gap over 1.5 seconds between processed frames resets the working window and cancels an incomplete example to avoid combining disconnected intervals.

[Scene registration](../src/vision.ts) stores an in-memory grayscale reference at reduced resolution, excluding defined signals. It samples textured surroundings, compares translations using normalized cross-correlation and measures a brightness ratio. A boundary displacement or preliminary correlation under 0.60 fails. Scores below 0.92 require a second check on visible pixels covering at least 83% of the reference and a correlation of at least 0.82. A gain outside 0.54–2.4 fails. A lock can fail on blank, repetitive or moving backgrounds. It does not handle perspective, zoom or rotation. The lock is temporary. Reframe and relock after moving the camera.

[Spatial classification](../src/optics.ts) reduces a visual region to 32 × 32 pixels and calculates color, intensity statistics and quadrant brightness. The baseline uses RGB divided by 255, the four quadrant means divided by 510 and brightness deviation divided by 255. Each class takes its best example score, max(0, 1 − Euclidean distance / 2). The default threshold is 0.85, with a spatial distance ceiling equivalent to 0.74 similarity and a 0.04 minimum lead over the next class. Dark, clipped or newly shadowed crops can abstain. A quadrant below 66% of the current mean triggers review against the matching label’s spatial examples. These are engineering settings awaiting validation. Held-out examples stay out of the model, class means and shared label vocabulary. A previously unseen appearance can still look close to a known one.

[Seven-segment sampling](../src/digits.ts) uses a 36 × 60 patch per cell and small median neighborhoods at expected segments. The decimal uses a trimmed patch mean and a one-pixel search when resolution permits. Automatic contrast uses the low and high brightness tails. Ambiguous masks return null. [Dial sampling](../src/vision.ts) searches clockwise radial angles for a red shaft, rejects competing directions, then refines using a chroma-weighted principal axis before scaling to configured endpoints. A wrong crop can still yield a legal value. Neither reader reports calibration accuracy.

On rejected spatial matches only, a [bounded gain fit](PHASE4.md) tests whether scalar dimming explains a uniformly colored patch. The reader tests all references and vetoes multiple plausible taught labels. This path changes no accepted raw label and cannot confirm a state transition.

## State and rules

The team added [temporal recognition](../personal/temporal.ts) and [transition confirmation](../personal/transitions.ts) in [e804871](https://github.com/HrishikeshLenin13/PhoticAPI/commit/e804871) and hardened clock resets in [0e4d87e](https://github.com/HrishikeshLenin13/PhoticAPI/commit/0e4d87e). Both commits include Copilot co-authorship. Each option is enabled per profile in Studio. The public tour keeps both hooks inert.

The temporal reader estimates periods from like edges within segments. Inconsistent intervals or insufficient evidence can yield no signature. The transition machine establishes its initial state silently. A different reliable label requires at least three consecutive observations spanning at least 200 ms. Duplicate timestamps are ignored. A clock reversal resets the machine. A gap over one second or sustained unknown input can invalidate a confirmed state. The [contract tests](../tests/participant.test.mjs) exercise these cases on generated inputs.

[Studio](../src/app.ts) keeps a three-second sample window capped at 140 frames, up to 240 plot samples, 50 examples per region and 2,000 events per profile. A typical observation arrives roughly once per source second per region. Rendering is throttled independently. A state change can be published at processing cadence only when the [participant factory](../personal/transitions.ts) explicitly emits it. The [graph](../src/insight.ts) aggregates these events by region and directed edge. Duration is measured from a supplied decision on the same sample clock. No decision means no duration.

[Rule conditions](../src/automation.ts) consume logged events. Hold measures consecutive qualifying observations in wall time. A gap of at least 2.2 seconds breaks a hold. Cooldown allows repeats after its interval. A peer condition requires a reliable matching observation no older than three seconds, received through same-origin BroadcastChannel. An alert means a rule fired. It does not certify notification delivery. Unknown, low similarity, source loss and registration failures are explicit anomaly indicators. The optional [spatial outlier check](../src/anomaly.ts) adds a separate reason for rejection.

For steady visual regions, **Unusual appearances** can reject a match that is unusually different along one spatial dimension despite high overall similarity. For each label with three or more non-held examples, the check builds a robust reference for RGB, four quadrant brightnesses and within-frame brightness deviation. Each example contributes equally. The center is the median of the example medians. The scale is 1.4826 times the median of the per-example median absolute deviations from that center, floored at eight intensity levels. A deviation over four scaled units on any dimension rejects the frame. The alert names the largest deviation. The check ignores sample clocks, runs only for spatial classification and is disabled by default. A poor training set can cause false alarms. It cannot diagnose equipment faults.

## Data boundaries

| Location | Contents | Lifetime and control |
|---|---|---|
| Browser memory | Source video, transient pixel buffers, reference points and active trace | Disconnect to stop capture. Close the tab to discard working memory |
| IndexedDB | Profile, regions, features, conditions, labels, rules and bounded events | Until deletion, storage eviction or browser clearing. Web Locks prevent duplicate edits where supported |
| Other same-origin windows | Refresh requests and recent observed labels, readings and evidence | Used for the device list and peer rules. Keep other pages on this origin trusted |
| Server memory | Opt-in region metadata, state and bounded recent events | Disable sharing to request removal. Stale registrations expire. Restart to clear everything |
| Export files | Calibration with examples or separate event records | Managed by the operator. Treat labels, measurements and conditions as private |
| Optional external endpoints | Signed alert events or separately approved training rows | Disabled by default. Recipient retention is outside this application |

[Profile import](../src/profiles.ts) validates known values and constructs new objects. Identity is regenerated, history ignored, rules disabled and peer bindings omitted. Recording IDs remain available for provenance. External readers must use the newly issued device and region IDs. The browser writes calibration as a snapshot and appends new history. Large training sets can still raise storage costs. There is no background daemon, multi-user isolation, guaranteed delivery or durable synchronization. See [the API trust model](API.md).

## Adaptive Intelligence

The [reviewer](../src/adaptive.ts) accepts a bounded vector of eight crop measurements. The local classifier compares a normalized feature vector with fitted color prototypes and rejects distant or closely competing matches. Review is restricted to weak, ambiguous or out-of-range spatial matches. A reliable primary label remains authoritative. A suggestion has no path to calibration, state machines, event history or rules.

The [synthetic experiment](ADAPTIVE.md) uses grouped generated samples. Its [audit](ADAPTIVE.json) is independent of physical measurements. A separate optional checkpoint path requires a configured local model and explicit consent for a single sample. Keep the runtime on loopback without upstream forwarding. The sponsor account is outside the inference path. No AutoScientist run has been completed.

## Participant recording workflow

This separate diagram describes private evaluation with operator-assigned recording groups. Dashed sponsor steps remain pending eligibility, verified sponsor credits and approval. The optional Python runner currently permits offline planning only.

```mermaid
flowchart LR
    P[Calibration export] --> R[Participant inventory and grouped split]
    R --> T[Training rows only]
    R --> H[Held-out cases]
    T --> B[Local baseline]
    T -. approved upload .-> A[Adaption job and manual review]
    A -. approved training .-> C[Checkpoint served locally]
    B --> S[Same trial list and scorer]
    H --> S
    C -. optional .-> S
    S --> L[Local JSON report in Lab]
```

The split, interpretation of negative examples, trial selection, event alignment and validity judgments belong to the participant. [Sponsor commands](ADAPTION.md) are separate from monitoring. The candidate is evaluated offline and has no authority to change an observation or fire a rule.

## Persistence and guided sessions

[Storage v2](../src/storage.ts) keeps profile metadata, examples and cooldowns in profiles and individual observations under a monotonically increasing local index per profile in history. A write updates both stores atomically. After a reload, the first save rebuilds that profile’s bounded sequence. Existing v1 profiles remain readable and migrate on their first save. Clear and delete remove history in the same transaction. Failed validation isolates a broken profile. Do not clear all site data to resolve one failed import.

[Judge Mode](../src/judge.ts) constructs a temporary two-example device, selects the active region and reuses the studio renderer, capture crop, classifier, recorder, measurement, event and rule paths. Nothing is saved to IndexedDB or sent to the peer broadcast channel for this device. The only action is a local log rule. Sharing is optional and scoped to synthetic events. Evidence pauses the monitor and runs a separate browser test bench. The [graph preview](../src/views.ts) displays an independent fixed sequence and never appends it to the device.


## Release boundaries

```mermaid
flowchart LR
    F[Controlled synthetic frames] --> R[Shared optical reader]
    C[Local camera or replay] --> R
    R --> E[Typed observations]
    E --> J[Judge session in memory]
    J --> A[Browser API for synthetic data]
    R -->|Uncertain spatial crop| V[Eight numeric measurements]
    V --> P[Local prototype reviewer]
    V -->|One explicit consent| B[Optional loopback checkpoint]
    P --> M[Manual review only]
    B --> M
    E --> T[Device test in local studio]
    G[Operator reference] --> T
    T --> D[Local benchmark JSON]
    E --> H[Local studio history]
    H -->|Explicit opt-in| L[Loopback companion]
    L --> S[Authenticated REST and SSE]
```

The [static entry point](../tools/public.mjs) accepts the synthetic branch only. It embeds the reviewed artwork and evidence, excludes storage, publication and personal implementations, and binds the compiled script to its hash. The [field recorder](../src/field.ts) uses the current studio source, requires a reference before starting and stops on interruption. The [report builder](../src/trials.ts) stores derived measurements in tab memory. It does not send reports to the companion. The [interactive tutorial](../src/tutorial.ts) exercises installed interfaces on its own synthetic input, without device history or downstream effects.

## Revised temporal path

Local Studio uses [revision b896b19](https://github.com/HrishikeshLenin13/PhoticAPI/commit/b896b19). The public tour isolates participant code. [Sampling conditions and measured limitations](FINAL.md#timing-and-sampling-limits).

```mermaid
flowchart LR
  A[Timestamped samples] --> B[Segment gaps and find pulse edges]
  B --> C[Light and dark RGB medians]
  B --> D[Log frequency basis and pulse features]
  C --> E[Compare taught and live signatures]
  D --> E
  E --> F[Match or abstain]
  F --> G[Optional transition confirmation]
```
