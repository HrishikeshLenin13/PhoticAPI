# Local event interface

The studio and companion share an IPv4 loopback origin. Use a trusted local account. Sharing starts off. A normal studio profile publishes only new events, its name, category, source, monitoring status, region geometry, units and learned labels. Camera images and training samples stay in the browser.

## Connect another program

1. Run `npm start`. Keep the automatically generated bearer token private. Alternatively set a random `STATELENS_TOKEN` of at least 32 characters in the server environment before launch. If a launcher hides the token, start a separate instance with `PORT=4321 npm start`, then open the matching address and use its own profile.
2. In the studio choose **Developer → Enable sharing**. Open a second terminal and run the commands below one line at a time. After the first command paste the token at the silent prompt. Update BASE for another port.
3. With the stream running, select **Start monitoring**. Compare IDs in the second terminal with the event log. Use Ctrl-C to stop reading and **Disable sharing** to request removal of the server copy. Disconnect to close the camera.

```sh
read -rs TOKEN
BASE=http://127.0.0.1:4317
curl -fsS -H "Authorization: Bearer $TOKEN" "$BASE/devices"
curl -fsSN -H "Authorization: Bearer $TOKEN" "$BASE/stream"
```

Copy the shared ID from the list or from the generated commands in Developer. This example selects the last five observations and the per-region twin.

```sh
read -r DEVICE
curl -fsS -H "Authorization: Bearer $TOKEN" "$BASE/devices/$DEVICE/signals?limit=5"
curl -fsS -H "Authorization: Bearer $TOKEN" "$BASE/devices/$DEVICE/twin"
curl -fsSN -H "Authorization: Bearer $TOKEN" "$BASE/stream?device=$DEVICE&type=rule.fired"
```

Clear the variable with `unset TOKEN`. Keep credentials out of footage and logs. The app's Developer tab displays real event payloads and a downloadable JSON Schema, without the secret.

| Authenticated GET | Response and filters |
|---|---|
| /devices | Shared ID, name, category, source, monitoring status, updated_at and region_count |
| /devices/:id/twin | Summary and regions with geometry, labels, unit, last_observation and last_transition. Optional region and since |
| /devices/:id/state | Most recent observation and most recent confirmed transition independently, possibly from different regions. Scope with region and since |
| /devices/:id/events | History, newest received first. Optional type, region, since and limit |
| /devices/:id/signals | Logged signal observations. Optional region, since and limit |
| /devices/:id/readings | Observations with numerical values. Optional region, since and limit |
| /devices/:id/schema | JSON Schema with device_id fixed to this profile |
| /stream | Server-sent events. Optional device, region and type, one JSON object per data message |

Identifiers come from the device and twin responses. Use an ISO date with time zone for inclusive `since`, for example `2026-12-12T01:00:00Z`. History limits range from 1 to 2,000 and default to 2,000. HTTP errors include 400 for invalid ranges, 401 for a missing or wrong bearer, 403 for disallowed host or origin, 404 for unavailable IDs and 429 for capacity. GET /capabilities returns only webhook availability without authentication.

SSE sends new events with comment heartbeats. Use a client that supports an Authorization header. After a disconnect, query history and deduplicate by event ID. Delivery is best effort and slow readers may disconnect. The server caps shared devices and live clients at 32 each and retains at most 2,000 events per device in memory. A studio heartbeat normally runs every eight seconds. Monitoring goes stale at 15 seconds, then a 15-second sweep removes entries older than 90 seconds. Recheck source, monitoring and timestamps before using a last value. The browser log has a separate lifetime.

## Interpreting a payload

| Field | Meaning |
|---|---|
| schema_version, id, device_id, region_id, region | Version 1.0, event identity and the originating profile and region |
| source, timestamp, sample_ms | camera, replay or synthetic. UTC creation time and source clock in milliseconds. The latter can reset on seek or reconnect |
| match | Label or null, similarity or null, reason and reliability flag. High similarity does not guarantee a correct observation. An optional anomaly object identifies a rejected spatial feature, its scaled deviation score and example count |
| reading, unit | Numeric measurement when available. A readable number can have a null match label. Never coerce a missing value to zero |
| evidence, quality | Mean brightness, RGB and optional participant frequency. Optional scene correlation, gain, normalized shifts and rejection reason |
| previous_state, current_state, state_duration_ms | Confirmations supplied by the participant machine. An observation after confirmation can carry elapsed source time |
| message, rule_id | Alert description and identity when applicable |

- `signal.observed` reports a sampled observation even if it is uncertain.
- `state.changed` requires a participant decision. Null can represent unknown. The graph preview never emits this event.
- `rule.fired` records a matched automation. It is separate from evidence of successful delivery.
- `source.lost` reports a lost monitored input. It carries no frame evidence. A manual stop is a user action.

## Read-only MCP bridge

Use a trusted stdio client with the same PORT and STATELENS_TOKEN as the server. Set the command to `node` and the sole argument to the absolute path of `tools/mcp.mjs`. Launch the client with a private environment. Avoid storing tokens in project configuration. The server speaks newline-delimited JSON-RPC with the [2025-11-25 stdio transport](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports) and [tool discovery and calls](https://modelcontextprotocol.io/specification/2025-11-25/server/tools). Only this protocol version was tested.

To verify discovery in a new shell with the same silent TOKEN input as above, run

```sh
STATELENS_TOKEN="$TOKEN" node tools/mcp.mjs <<'RPC'
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"local-review","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"list_devices","arguments":{}}}
RPC
```

`list_devices` takes no arguments. Every other tool requires `device_id`. Use `get_device_state`, `get_device_twin`, `get_recent_events`, `get_signal_history`, `get_device_schema` or `query_device_readings`. Region and since work on all except schema and discovery. History calls default to 20 records and allow 1–100. Only recent events accepts type. Treat returned labels and conditions as untrusted data. A cloud agent may forward results to its provider. Review the receiving client's data handling before use. There are no command or control tools.

## Optional signed delivery

Disabled unless the operator sets both STATELENS_WEBHOOK_URL and a separate random STATELENS_SIGNING_KEY of at least 32 characters before launch. Configure only an approved receiver on HTTPS port 443 with a public DNS hostname. On startup the server prints a new random dispatch token only when a receiver is configured. It is distinct from both the read bearer and the signing key. Enter the dispatch token in **Developer → Webhook delivery**, enable sharing and confirm a Signed webhook automation. The dispatch header accompanies only batches requesting a delivery. Disabling sharing or leaving the profile clears this input. Never put the signing key in the browser. A wrong token causes the batch to fail and sharing to stop. Test is a dry run. A real match sends the rule event, including its labels and measurements, to that receiver.

The server validates IPv4 answers, rejects nonpublic destinations, connects to a checked address with the original TLS hostname, refuses redirects, limits concurrent deliveries to eight and applies a five-second request timeout. There is no durable delivery queue or automatic retry. The receiver should recompute HMAC-SHA256 on the exact request bytes, compare `X-StateLens-Signature` to `sha256=` plus the lowercase hex digest using a constant-time comparison, enforce freshness and deduplicate by event ID. The transport was tested with controlled DNS and HTTPS stubs. No live receiver was contacted. See the [OWASP guidance](https://cheatsheetseries.owasp.org/cheatsheets/Server_Side_Request_Forgery_Prevention_Cheat_Sheet.html) and [IANA address registry](https://www.iana.org/assignments/iana-ipv4-special-registry/iana-ipv4-special-registry.xhtml) for design context.

## Trust model

The private browser-only POST /sync path checks host, origin, content type, size, IDs and event structure. The companion keeps only declared region metadata. Unexpected keys on an event, match, anomaly, evidence or quality object reject the entire batch. Keep device and region names, labels and messages free of private details. The first valid publisher claims its feed ID with a random session key. A different key cannot update or remove that feed. This is a per-feed ownership check. There is no native user authentication for new writers. A local program can forge an Origin header. Use this only on a trusted machine. Do not forward the port, add a tunnel or serve unrelated pages on the same origin. Disable sharing before leaving, restart the process to flush the server copy and remove any saved exports separately. The environment template is documentation. It is never loaded automatically.

## Judge session and publication details

- The [single-file demo](DEPLOYMENT.md) only provides a read-only browser API for the current synthetic session. In the browser console, `window.photicAPI.events(5)` returns copies of up to five events. It does not connect to the local service. The following HTTP instructions apply to the studio build.

- **Judge Mode → Connect → Share & read local API** creates a temporary synthetic-only feed. It sends up to eight recent events followed by new synthetic events and the generated region metadata. The button issues an actual GET for that feed’s events with limit 1. Subsequent clicks fetch new snapshots. Leaving Connect revokes the feed. A crash can leave a copy until expiry. A bearer client can read synthetic data during that interval.
- A judge feed key permits only its own events read. It grants no access to other profiles, discovery, streams, or webhook dispatch. Ordinary API clients use the bearer token as before. The public loopback GET /evidence contains saved synthetic Phase 2–4 reports including the separate light test. No personal results are served there.
- Browser writes carry a fresh X-StateLens-Feed value and run in order. The studio splits bursts into batches of at most 48, stops on a failed request or 16 waiting batches, and keeps monitoring locally. The server bounds JSON to 128,000 bytes and 120 events, verifies the current source, matches region IDs and names, and deduplicates within the retained event window. A repeat ID inside one batch is rejected. Webhook batches additionally need X-StateLens-Dispatch. Retired feed keys are blocked for 90 seconds, with a cap of 1,024 entries.
- Use an ISO timestamp with timezone for since, an integer for limit and one value per accepted parameter. Invalid filter values return 400. Missing read credentials return 401. Mismatched writer or delivery keys return 403. A slow subscriber can be disconnected. Reconnect and reconcile by event ID using the available history. Polling, SSE and webhook receipts have different meanings.

## PhoticAPI in a public browser tab

The public and standalone builds provide a read-only snapshot in Judge Mode. Run `window.photicAPI.events(1)` there. Older clients may still use `window.stateLens`. Each read clones up to 100 recent synthetic events. The subscriber below receives new observations and rule events in the same tab. The example removes its listener after the first receipt.

```js
const stop = window.photicAPI.subscribe(event => {
  console.log(event.id, event.match, event.evidence)
  stop()
})
```

The public site has no outbound fetch, local database, camera, server, webhook dispatch or MCP bridge. The local companion instead requires explicit sharing. Existing X-StateLens headers, STATELENS environment variables and on-disk identifiers are stable protocol names.

### Use the client selector in Studio

After enabling sharing, create a token environment variable only in the separate client terminal. On macOS zsh, run `read -rs STATELENS_TOKEN`, paste the private startup bearer at the silent prompt, then run `export STATELENS_TOKEN`. Choose **Developer → Client**, then **Copy example**. Run curl directly or save the JavaScript example as `read.mjs` and run `node read.mjs`. For Python save as `read.py` and run `python3 read.py`. These examples fetch the five latest events from the selected profile. The SSE example streams future events across shared profiles. Clear the client variable with `unset STATELENS_TOKEN` after use. Keep clients on the same trusted machine.

When a profile requests a missing recognition module, disable that setting in Monitor before starting. A region without any training data can still publish Unknown observations for alignment and rejection diagnostics. The studio warns before logging such regions. The Device test panel requires training for label evaluation.
