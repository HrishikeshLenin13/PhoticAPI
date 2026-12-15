# PhoticAPI 0.5 · release record

[December 14 engineering review](FINAL.md) supersedes older measurements only for the explicitly paired trials. See [handoff](HANDOFF.md) before recording. Agreement is advisory, 18 Hz aliases to 2 Hz at 20 fps despite 11/12 correct synthetic timing decisions and hardware evidence is missing.

[Website](https://photicapi.vercel.app/) · [Direct tour](https://photicapi.vercel.app/#judge) · [Source](https://github.com/HrishikeshLenin13/PhoticAPI) · [Physical test checklist](PHYSICAL_TESTING.md)

The synthetic release is distinct from a completed competition entry. This project started as StateLens. The [baseline](PHOTIC-BASELINE.md) and [history](HISTORY.md) preserve that provenance.

## Adaptive Intelligence · December 14, 2026

[Explore a synthetic crop](https://photicapi.vercel.app/#secondLook) · [Experiment and commands](ADAPTIVE.md) · [Integration boundaries](ADAPTION.md)

The team’s two personal modules are active in local Studio. The original public Judge Mode continues to use the isolated synthetic pipeline. The following results supersede the December 13 build checks.

| Check | Observed result |
|---|---|
| Project | TypeScript, Biome and dependency audit passed. 54 Node tests passed with no skips, including all ten participant tests. Ten Python tests passed with local fixtures |
| Chrome | 47 browser scenarios passed, including consent, disagreement, manual review and paired report checks. Automated accessibility checks include Adaptive Intelligence |
| Layout | 29 captures at each of 390, 768, 1024 and 1440 CSS pixels. No horizontal document overflow or page errors reported. Narrow widths emulate layouts on desktop engines |
| Standalone | File and static HTTP checks passed in Chromium, WebKit and Firefox. Narrow local Studio checks passed in WebKit and Firefox. The extracted portable package passed its smoke test |
| Clean GitHub clone | Installed locked dependencies, ran checks, lint, unit tests, extracted runtime and public build. Reproduced the training JSONL, audit inputs and public document byte for byte. Timing measurements vary |
| Public deployment | Signed-out Chrome sessions passed at all four review widths. Checks covered content and security headers, crop review, Judge Mode, teaching and recall, browser subscriber, evidence, reset, social image and 404 recovery |
| Sponsor readiness | Read-only catalog discovery succeeded. The base and tuned checkpoint transports were tested with synthetic fixtures. No upload, estimate, training, real checkpoint or Adaption benefit was measured. Eligibility and funding checks remain open |

The December 14 production HTML is 584,800 bytes with SHA-256 `c6f664262e3081b3da17cb00f78959e2ec78416f02ad088fe435fd8eb4644382`. The local benchmark is restricted to synthetic colors and cannot establish accuracy on physical devices. The untouched comparison partition remains reserved.

## Previous interface release · December 13, 2026

The [website](https://photicapi.vercel.app/) runs the synthetic reader in the browser. The [Judge Mode recording](judge-demo.mp4) uses the standalone HTML. The [Studio recording](synthetic-demo.mp4) uses the local companion. Both are scripted screen captures with captions and generated inputs. The [gallery](MEDIA.md) includes 20 product screenshots. The participant still needs to film equipment and verify the result.

| Check | Observed result |
|---|---|
| Build and unit tests | TypeScript check and compile, Biome and npm audit passed. 34 Node tests passed, zero failed. Six tests skipped because their participant hooks are inactive |
| Studio in Chrome 158 | All 43 Playwright scenarios passed, including the two workshop scenarios. Camera acceptance, loss and denial use test inputs. Profiles, replay, export, field reports, rule actions, API boundaries, SSE and MCP are covered |
| Accessibility and layout | The local axe checks covered 19 screen states, including command search and the action menu. Overflow checks ran at 320, 390, 768, 1024 and 1440 px. No violations reported for the selected tags. Manual assistive technology testing remains open |
| Standalone builds | File and HTTP passed in Chrome 158, WebKit 26.5 and Firefox 157, six runs. No secondary requests, camera access, database opens or policy violations were observed. WebKit and Firefox also passed the narrow Studio checks |
| Published site | Fresh signed-out Chrome sessions passed at 390, 768, 1024 and 1440 px. Checked teaching and recall, event ID in a second listener, numeric readers, evidence, reset, 404 recovery, headers and content. Six surfaces per width passed axe and overflow checks |
| Portable Studio | The extracted package served the tour, scoped API, saved evidence, local logging and dial in Chrome |
| Optional integration | Ten Python mock tests and the environment dependency check passed. Live Adaption use remains disabled and untested |

The reviewed production HTML contains 542,191 bytes. Its SHA-256 is `962a910da8650b49d09511234a9370dd9df18d1695715b794b47314825583c7c`. Run `npm run build:public && npm run verify:site` to compare the published document and social image to a local build. The mobile checks use desktop engines at narrow widths.

The [layout review](../tools/layout.mjs) produced 27 screenshots at each of the four production test widths, covering the website, synthetic tour and local Studio. No page errors or horizontal document overflow appeared. Run `npm run review:layouts` with the site built and the local server on port 4317. Inspect the files under `release/layout/`. The [interaction tests](../tests/workspace.spec.mjs) also check keyboard and pointer resizing, aligned crops, menu bounds and reduced motion.

During earlier runs on a heavily loaded host, browser navigation exceeded test time limits. The browser checks allow longer for startup and the final runs passed. A status label during teaching could also be mistaken for a result. The tour now displays sampling progress and the production check requires a distinct custom label, switches away and confirms recall. See [the measurement record](BENCHMARKS.md) for remaining mistakes and scheduling delays.

## Review boundaries

| Area | Behavior and evidence | Remaining risk |
|---|---|---|
| Static publication | Explicit local modules, compressed embedded art, inert personal hooks, one hashed script, no network connects, denied camera and microphone. [Signed-out verification](../tools/verify-site.mjs) checks production bytes and headers | The static tour does not run a server, persist lessons or support camera capture. The deployment is manually updated |
| Local read and write | IPv4 loopback only. Host, origin, JSON type, owner key, bounded batch and event validation guard publication. Read clients use a private bearer. Judge preview has narrower authority. [Boundary tests](../tests/judge.spec.mjs) and [field filters](../tests/release.test.mjs) | Trust the local account and browser. Do not forward the port. Restart changes a generated token. Keep the private startup terminal out of screenshots |
| Optional webhooks | Separate dispatch consent and key, approved HTTPS hostname, checked IPv4 resolution, pinned address, time limit, signature, no redirects. Local tests intercept the receiver | No real destination or third-party delivery guarantee. Do not enable without explicit consent |
| Local storage | Bounded event window per profile and Web Locks when available. Profile import rekeys identities, excludes history and disables imported actions. Fixture migration and export checks exercise the browser database | Users can create more profiles. Browser quota and clearing data affect retention. Exports contain derived labels, timestamps, features or rules. Keep them private |
| Distribution | Locked development dependencies, explicit portable runtime manifest, ignored recordings, environment and build outputs. The history audit checks tracked paths and historical content and requires manual review of approved binary artwork | Pattern checks cannot establish absence of every secret. Review the staged diff, archive manifest, screenshots and recordings before every release |
| Performance | [Bench and stream evidence](BENCHMARKS.md) distinguish crop time, UI rate and subscriber receipt. The foreground process owns capture and analysis. No worker queue or background service is required | The load test contains multi-second outliers. Source loss, backgrounding, glare, sampling gaps, alignment and low saturation limit use. No reliability guarantee for unattended operation |
| Accessibility | Real controls, text for status and uncertainty, keyboard crop adjustment, reduced-motion rules, contrast checks, a live region for results and multiple widths | Automated axe and browser checks cannot certify accessibility or substitute for assistive-technology user research |
| Ownership | [AI assistance record](../AI_USAGE.md), git history and conditional tests separate generated work from future contributions | Personal algorithms, original experimental design and real footage are pending. Adaption is disabled. No sponsor performance, market traction or score is claimed |

## Operator sequence

1. Use the [tour](https://photicapi.vercel.app/#judge), teach a unique blue label, change inputs, inspect the second listener and move the dial. Check the saved benchmarks under **Advanced**.
2. Follow [local setup](DEPLOYMENT.md). In Photic Studio use **Try demo** first. Inspect the device twin, compare taught examples, start monitoring, create a log alert and check the event inspector.
3. In **Developer**, enable local sharing, run one of the [client examples](API.md), verify IDs, disable sharing and disconnect. These operations must remain local.
4. Complete [personal work and filming](HANDOFF.md) before submitting. Review [the evidence matrix](RUBRIC.md) and [known comparisons](RELATED_WORK.md).
