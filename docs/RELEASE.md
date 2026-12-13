# PhoticAPI 0.5 · release record

[Website](https://photicapi.vercel.app/) · [Direct tour](https://photicapi.vercel.app/#judge) · [Source](https://github.com/HrishikeshLenin13/PhoticAPI) · [Physical test checklist](PHYSICAL_TESTING.md)

The synthetic release is distinct from a completed competition entry. This project started as StateLens. The [baseline](PHOTIC-BASELINE.md) and [history](HISTORY.md) preserve that provenance.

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
