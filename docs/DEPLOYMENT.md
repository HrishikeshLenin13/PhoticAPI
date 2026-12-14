# Judge distribution, local deployment and recovery

For this release use Node 24+, run `npm ci` and `npm start` from the repository root and open [local Studio](http://127.0.0.1:4317/). Keep the token private. Run `npm run test:package` to verify the extracted portable runtime and `npm run test:public` with the test browsers installed to check the account-free tour.

The supported installation serves the studio and companion from one IPv4 loopback process. This is the deployment used in testing. No hosted URL or cloud account is required.

## Browser-only Judge Mode

[Public website](https://photicapi.vercel.app/) · [Start the tour](https://photicapi.vercel.app/#judge)

The static distribution has two entry points. The website opens the interactive landing page. The file starts directly in Judge Mode. After building, double-click `release/PhoticAPI-Judge.html` in a modern desktop browser. The single file includes the synthetic device, saved evidence, recognition code and live controls. A judge receiving this file needs no installation or network connection. Open it in a browser, since a repository text viewer will show source.

From a clean checkout run the following on the build machine. Chrome and the Playwright WebKit and Firefox builds are needed for the optional browser matrix. Set WEBKIT_PATH and FIREFOX_PATH for custom executable locations.

```sh
npm ci
npm run build:public
npm run test:public
```

The build writes the website, matching security headers, an error page, social image and a portable copy with the same script. It uses an explicit module list, inert participant hooks and no publisher or database module. The page calls the real renderer, crop reader, classifier, event builder, log rule and optical bench. **Read browser API** uses `window.photicAPI.events(1)` to return copies of this tab's synthetic events, newest first. At most 100 are returned. The studio version offers the separate loopback HTTP path. No device storage, camera, external notification or sponsor call is needed. Reset drops the tour session and its taught labels.

### Static host configuration

1. Use Node 24.2 or newer and a clean checkout. Run `npm ci && npm run test:public` and inspect the outputs. The authenticated project is a manual static deployment. There is no Git auto-deploy or server environment.
2. Deploy only `site/index.html`, `site/404.html`, `site/social.png` and `site/vercel.json` as root files to the approved free Vercel project. The separate `_headers` file is a local test fixture for the same policy. Never upload the repository root, recordings, secrets, Studio runtime or local data. The hashed inline script and embedded image need no remote scripts, analytics or image fetches.
3. Run `npm run verify:site` against the published origin. It checks signed-out response bytes, security headers, fresh desktop and mobile sessions, the four steps, an actual subscriber, evidence, reset and the 404 recovery link. Rebuild the same revision before comparing. Host caches must revalidate. Restore an earlier verified deployment as a unit if the document and policy get out of sync.
4. Keep private operations on loopback. The offline HTML can be transferred separately and opened directly in a modern browser. The browser API and HTTP client are distinct. The public build deliberately excludes any participant hook implementation. After personal code review, revisit this boundary before promising a public timing demo.

## Source checkout

Install Node 24.2+ and npm. Open a terminal in the PhoticAPI checkout. Run `npm ci` followed by `npm start`. Open http://127.0.0.1:4317 and leave the terminal running. Stop with Ctrl-C. If the port is in use, choose another with `PORT=4321 npm start`. Use the same port when returning to stored data. After installation the runtime works without internet. Signed delivery requires an approved destination. Adaption is disabled.

## Portable runtime

Run `npm run package` on a build machine with tar. The command copies an explicit runtime file list and generates release/photicapi-local.tgz and its SHA-256 check file. It excludes recordings, environment files, training data, the Python environment and development dependencies. This is a convenience artifact for local review. The competition requires source and contribution history as well.

On the target Mac, use a new directory. Copy the archive and checksum into it. From that directory run

```sh
shasum -a 256 -c photicapi-local.tgz.sha256
mkdir app
tar -xzf photicapi-local.tgz -C app
cd app
node dist/server.js
```

Open http://127.0.0.1:4317. Choose Judge Mode for a temporary session. Choose Try demo for a saved profile with a Developer tab. The bearer token printed at startup is a private random value for this server instance. Never paste it into a submission. See [API.md](API.md) for clients and secrets. Use a dedicated, trusted user account and one open studio per profile. Disable sharing, export profiles and event logs, then stop the server before moving machines. Reimport each profile and reconnect its source. The log export is an archive and cannot be restored as live history.

## Private source snapshots

The local release directory retains statelens-phase3-source.tgz and its SHA-256 file for baseline reproduction. The prior statelens-phase2-source.tgz is retained for the comparative harness. This is a private snapshot of the AI-assisted source, documentation and generated fixtures before participant engineering. Its inactive participant hooks are intentional. To verify it in the release directory, run `shasum -a 256 -c statelens-phase3-source.tgz.sha256`. Extract into a fresh directory and follow the source checkout commands. It excludes Git internals and cannot establish version history. Keep working in the actual checkout.

## Release boundary

Only synthetic static content is approved for public viewing. Do not expose the loopback writer to a LAN, a public port, or a public proxy. Hosting a multi-user companion would need HTTPS, separate per-user authorization for ingestion and reads, persistent tenant isolation, explicit retention and revocation, platform testing, and approval.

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

The full suite ran in Chrome on macOS. WebKit and Firefox received synthetic studio smoke tests and browser-only tour checks. No browser permission bypass is required for normal use. Mobile viewport checks do not establish physical phone compatibility. The local studio runtime needs Node installed. The source tree is required for development, sponsor tooling, the full test suite and building participant changes.
