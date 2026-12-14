// Synthetic HTTP contract fixtures. No external services or measured model claims.
import { test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { available, configured, verify } from "../dist/backend/checkpoint.js";
import { instruction } from "../dist/src/adaptive.js";
import { compact, partition, lines } from "../tools/optical-data.mjs";
import { paired } from "../tools/checkpoint.mjs";

const x = [9, 72, 5, 54, 54, 53, 56, 2];
const fixture = {
  PHOTIC_CHECKPOINT_REVIEWED: "local-only",
  PHOTIC_CHECKPOINT_RUN: "fixture-run",
  PHOTIC_CHECKPOINT_MODEL: "fixture/version-1",
  PHOTIC_BASE_MODEL: "fixture/base",
};
const model = fixture.PHOTIC_CHECKPOINT_MODEL;
async function listen(server) {
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  return String(server.address().port);
}
async function runtime(t) {
  const requests = [];
  const ctx = {
    requests,
    reply: (_model) => '{"state":"green"}',
    catalog: [model, fixture.PHOTIC_BASE_MODEL],
  };
  const server = createServer(async (req, res) => {
    if (req.url === "/v1/models")
      return res.end(JSON.stringify({ data: ctx.catalog.map((id) => ({ id })) }));
    assert.equal(req.url, "/v1/chat/completions");
    assert.equal(req.headers.authorization, undefined);
    const data = [];
    for await (const part of req) data.push(part);
    const input = JSON.parse(Buffer.concat(data));
    requests.push(input);
    const content = ctx.reply(input.model);
    if (content === "redirect") {
      res.writeHead(307, { Location: "/must-not-follow" });
      return res.end();
    }
    res.end(
      JSON.stringify({
        model: ctx.returned ?? input.model,
        choices: [{ message: { content }, finish_reason: "stop" }],
      }),
    );
  });
  const port = await listen(server);
  t.after(() => server.close());
  return Object.assign(ctx, {
    env: { ...fixture, PHOTIC_CHECKPOINT_PORT: port, PHOTIC_BASE_PORT: port },
  });
}

test("Checkpoint is opt-in, loopback only and rejects malformed operator configuration", () => {
  for (const port of [undefined, "443", "65536", "1e4", "1234/path", "https://example.org"])
    assert.equal(configured({ ...fixture, PHOTIC_CHECKPOINT_PORT: port }), null);
  const valid = { ...fixture, PHOTIC_CHECKPOINT_PORT: "5555" };
  assert.equal(configured(valid).port, 5555);
  for (const field of ["PHOTIC_CHECKPOINT_REVIEWED", "PHOTIC_CHECKPOINT_RUN", "PHOTIC_CHECKPOINT_MODEL"])
    assert.equal(configured({ ...valid, [field]: undefined }), null);
});
test("Local inference fixture rejects redirects, oversized bodies, model mismatches and ambiguous output", async (t) => {
  const ctx = await runtime(t),
    config = configured(ctx.env);
  ctx.catalog = [];
  assert.equal(await available(config), false);
  await assert.rejects(verify(config, x), /unavailable/);
  assert.equal(ctx.requests.length, 0);
  ctx.catalog = [model];
  ctx.returned = "different";
  await assert.rejects(verify(config, x), /Unverified/);
  ctx.returned = model;
  for (const content of [
    "redirect",
    "a".repeat(25000),
    '{"state":"blue"}',
    '{"state":"red","state":"green"}',
    '{"state":"amber","other":1}',
    "plain prose",
  ]) {
    ctx.reply = () => content;
    await assert.rejects(verify(config, x));
  }
  ctx.reply = () => '{"state":null}';
  assert.equal((await verify(config, x)).state, null);
});
test("Studio checkpoint bridge requires same-origin one-crop consent, limits requests and fails closed", async (t) => {
  const ctx = await runtime(t);
  const reserve = createServer(),
    port = await listen(reserve);
  await new Promise((resolve) => reserve.close(resolve));
  const origin = "http://127.0.0.1:" + port;
  const app = spawn(process.execPath, ["dist/server.js"], {
    env: { ...ctx.env, PORT: port },
    stdio: ["ignore", "pipe", "ignore"],
  });
  t.after(() => app.kill());
  await once(app.stdout, "data");
  const status = async () => (await fetch(origin + "/adaptive/status")).json();
  assert.deepEqual(await status(), { connected: true, model, run: "fixture-run" });
  const body = { consent: true, evidence: x };
  const post = (payload = body, o = origin) =>
    fetch(origin + "/adaptive/verify", {
      method: "POST",
      headers: { Origin: o, "Content-type": "application/json" },
      body: JSON.stringify(payload),
    });
  assert.equal((await post(body, "http://localhost:" + port)).status, 403);
  assert.equal((await post({ ...body, consent: false })).status, 403);
  assert.equal((await post({ ...body, extra: "private label" })).status, 400);
  assert.equal((await post({ ...body, evidence: [-1, ...x.slice(1)] })).status, 400);
  assert.equal((await post({ ...body, extra: "x".repeat(520) })).status, 413);
  assert.equal(ctx.requests.length, 0);
  const result = await (await post()).json();
  assert.equal(result.state, "green");
  assert.equal(result.model, model);
  assert.equal(result.run, "fixture-run");
  assert.ok(result.ms >= 0);
  assert.deepEqual(ctx.requests[0].messages, [{ role: "user", content: instruction(x) }]);
  ctx.catalog = [];
  assert.deepEqual(await status(), { connected: false, model: null, run: null });
  assert.equal((await post()).status, 503);
  ctx.catalog = [model];
  for (let i = 0; i < 18; i++) assert.equal((await post()).status, 200);
  assert.equal((await post()).status, 429);
});
test("Paired fixture protects held-out groups, compares identical prompts and preserves primary matches", async (t) => {
  const ctx = await runtime(t);
  const rows = partition("validation").map(compact);
  const raw = Buffer.from(lines(rows));
  await assert.rejects(paired(raw, "final", ctx.env), /Freeze/);
  await assert.rejects(paired(raw, "validation", { ...ctx.env, PHOTIC_BASE_MODEL: model }), /distinct/);
  await assert.rejects(paired(Buffer.from(lines(rows.slice(1))), "validation", ctx.env), /complete/);
  await assert.rejects(paired(Buffer.from(lines(rows.toReversed())), "validation", ctx.env), /complete/);
  assert.equal(ctx.requests.length, 0);
  ctx.reply = (id) => (id === model ? '{"state":"green"}' : '{"state":null}');
  const report = await paired(raw, "validation", ctx.env);
  assert.equal(ctx.requests.length, 2 * rows.length);
  for (let i = 0; i < rows.length; i++) {
    const { primary } = rows[i];
    assert.deepEqual(ctx.requests[2 * i].messages, ctx.requests[2 * i + 1].messages);
    if (primary.reliable) assert.equal(report.cases[i].hybrid, primary.label);
  }
  assert.equal(report.inputSha256, createHash("sha256").update(raw).digest("hex"));
  assert.equal(report.base.abstention, 1);
  assert.equal(report.trained.coverage, 1);
  assert.equal(report.trained.falsePositiveRate, 1);
  assert.equal(report.trained.accuracy, rows.filter((r) => r.expected === "green").length / rows.length);
  ctx.reply = () => "invalid";
  await assert.rejects(paired(raw, "validation", ctx.env));
});
