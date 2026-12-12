# Local deployment and recovery

The supported installation serves the studio and companion from one IPv4 loopback process. This is the deployment used in testing. No hosted URL or cloud account is required.

## Source checkout

Install Node 24.2+ and npm. Open a terminal in the StateLens checkout. Run `npm ci` followed by `npm start`. Open http://127.0.0.1:4317 and leave the terminal running. Stop with Ctrl-C. If the port is in use, choose another with `PORT=4321 npm start`. Use the same port when returning to stored data. After installation the runtime works without internet. The optional signed receiver and sponsor experiments require connectivity.

## Portable runtime

Run `npm run package` on a build machine with tar. The command copies an explicit runtime file list and generates release/statelens-local.tgz and its SHA-256 check file. It excludes recordings, environment files, training data, the Python environment and development dependencies. This is a convenience artifact for local review. The competition requires source and contribution history as well.

On the target Mac, use a new directory. Copy the archive and checksum into it. From that directory run

```sh
shasum -a 256 -c statelens-local.tgz.sha256
mkdir app
tar -xzf statelens-local.tgz -C app
cd app
node dist/server.js
```

Open http://127.0.0.1:4317. Choose Judge Mode for a temporary session. Choose Try demo for a saved profile with a Developer tab. The bearer token printed at startup is a private random value for this server instance. Never paste it into a submission. See [API.md](API.md) for clients and secrets. Use a dedicated, trusted user account and one open studio per profile. Disable sharing, export profiles and event logs, then stop the server before moving machines. Reimport each profile and reconnect its source. The log export is an archive and cannot be restored as live history.

## Private source snapshots

The local release directory also contains statelens-phase3-source.tgz and its SHA-256 file. The prior statelens-phase2-source.tgz is retained for the comparative harness. This is a private snapshot of the AI-assisted source, documentation and generated fixtures before participant engineering. Its inactive participant hooks are intentional. To verify it in the release directory, run `shasum -a 256 -c statelens-phase3-source.tgz.sha256`. Extract into a fresh directory and follow the source checkout commands. It excludes Git internals and cannot establish version history. Keep working in the actual checkout.

## Release boundary

There is no public deployment. Do not expose the loopback writer to a LAN, a public port, or a public proxy. Public hosting needs HTTPS, separate per-user authorization for ingestion and reads, persistent tenant isolation, explicit retention and revocation, platform testing, and approval. Build a separate browser-only demo if judges need unauthenticated access. The local bundle supports reproducible judging without that infrastructure.

## Troubleshooting

| Symptom | Recovery |
|---|---|
| Another process owns 4317 | Open the running instance if it is yours or use PORT=4321 and the matching URL. Storage belongs to each origin |
| Missing camera or denied permission | Use the loopback URL. Check site and system camera permissions. Close other camera users. After granting permission, pick the input in Capture settings and reconnect |
| Blank, stalled or incorrect playback | Try a locally supported video. Verify the supplied WebM first. Keep the tab visible. Seeking stops monitoring, so restart logging explicitly |
| Scene changed | Unlock, restore the framing, keep textured surroundings outside the region and relock. Do not train on a blocked or clipped image |
| No profiles or edits refused | Reuse the original origin and browser. Allow IndexedDB and available disk space. Close another studio for the same profile |
| Empty client or stale data | Enable sharing on that device, start monitoring and check the current token, port, timestamp and selected region. Sharing has no backfill |
| No tone or speech | Test the rule with a direct click. Check browser permissions, installed voices and system output. Retain a visual or logged alert |
| Sponsor tooling unavailable | Keep using the local app. The optional Python CLI and external model server are isolated from monitoring |

The full suite ran in Chrome on macOS. WebKit and Firefox received a narrow synthetic smoke test. No browser permission bypass is required for normal use. Mobile viewport checks do not establish physical phone compatibility. The release bundle needs Node installed. The source tree is required for development, sponsor tooling, the full test suite and building participant changes.
