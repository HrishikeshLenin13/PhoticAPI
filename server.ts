import { createServer, type ServerResponse } from "node:http";
import { readFile } from "node:fs/promises";
import { randomBytes, timingSafeEqual } from "node:crypto";
import { schema } from "./src/model.js";
import { validEvent } from "./src/profiles.js";
import type { Observation, Source, Region } from "./src/types.js";
import { destination, deliver } from "./backend/webhook.js";
const port = Number(process.env.PORT || 4317);
const token = process.env.STATELENS_TOKEN || randomBytes(24).toString("hex");
const endpoint = process.env.STATELENS_WEBHOOK_URL
  ? destination(process.env.STATELENS_WEBHOOK_URL)
  : null;
const signingKey = process.env.STATELENS_SIGNING_KEY ?? "";
if (token.length < 32 || (endpoint && signingKey.length < 32))
  throw Error("Use at least 32 random characters per secret");
type Metadata = Pick<Region, "id" | "name" | "x" | "y" | "w" | "h" | "mode" | "unit"> & {
  labels: string[];
};
type Feed = {
  id: string;
  name: string;
  category: string;
  source: Source | null;
  monitoring: boolean;
  regions: Metadata[];
  updated: number;
  events: Observation[];
};
const feeds = new Map<string, Feed>();
type Client = { res: ServerResponse; device: string | null; type: string | null; region: string | null };
const clients = new Set<Client>();
const identifier = (id: unknown) => typeof id === "string" && /^[-a-z0-9]{1,64}$/i.test(id);
function metadata(a: Metadata) {
  return (
    a &&
    identifier(a.id) &&
    typeof a.name === "string" &&
    a.name.length <= 36 &&
    typeof a.unit === "string" &&
    a.unit.length <= 8 &&
    ["color", "digits", "gauge"].includes(a.mode) &&
    [a.x, a.y, a.w, a.h].every((v) => Number.isFinite(v) && v >= 0 && v <= 1) &&
    a.x + a.w <= 1.00001 &&
    a.y + a.h <= 1.00001 &&
    Array.isArray(a.labels) &&
    a.labels.length <= 50 &&
    a.labels.every((x) => typeof x === "string" && x.length <= 40)
  );
}
function authorized(value: string | undefined) {
  const expected = Buffer.from("Bearer " + token),
    actual = Buffer.from(value ?? "");
  return actual.length === expected.length && timingSafeEqual(expected, actual);
}
const mime: Record<string, string> = {
  html: "text/html",
  css: "text/css",
  js: "text/javascript",
  png: "image/png",
  svg: "image/svg+xml",
};
function summary(f: Feed) {
  return {
    id: f.id,
    name: f.name,
    category: f.category,
    source: f.source,
    monitoring: f.monitoring && Date.now() - f.updated < 15000,
    updated_at: new Date(f.updated).toISOString(),
    region_count: f.regions.length,
  };
}
setInterval(() => {
  for (const [id, f] of feeds) if (Date.now() - f.updated > 90000) feeds.delete(id);
  for (const c of clients) if (!c.res.write(": heartbeat\n\n")) c.res.end();
}, 15000).unref();
let deliveries = 0;
const server = createServer(async (req, res) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Cross-Origin-Resource-Policy", "same-origin");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("Permissions-Policy", "camera=(self), microphone=(), geolocation=()");
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'self'; object-src 'none'; style-src 'self' 'unsafe-inline'; media-src 'self' blob:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
  );
  const send = (code: number, data: unknown) => {
    res.writeHead(code, { "Content-Type": "application/json" });
    res.end(JSON.stringify(data));
  };
  const host = req.headers.host;
  if (!["localhost:" + port, "127.0.0.1:" + port].includes(host ?? "")) return send(403, "Invalid host");
  if (req.headers.origin && req.headers.origin !== "http://" + host) return send(403, "Invalid origin");
  try {
    const url = new URL(req.url || "/", "http://" + host),
      path = url.pathname,
      q = url.searchParams;
    if (path === "/sync" && req.method === "POST") {
      if (req.headers.origin !== "http://" + host || req.headers["content-type"] !== "application/json")
        return send(403, "Same origin only");
      const bytes: Buffer[] = [];
      let count = 0;
      for await (const part of req) {
        count += part.length;
        if (count > 128000) return send(413, "Payload too large");
        bytes.push(part);
      }
      const {
        id,
        name,
        events,
        remove,
        source,
        monitoring,
        category,
        regions,
        webhooks = [],
      } = JSON.parse(Buffer.concat(bytes).toString());
      if (!identifier(id)) return send(400, "Invalid device");
      if (remove === true) {
        feeds.delete(id);
        return send(200, true);
      }
      if (
        typeof name !== "string" ||
        !name.trim() ||
        name.length > 50 ||
        typeof category !== "string" ||
        category.length > 40 ||
        typeof monitoring !== "boolean" ||
        (source !== null && !schema.properties.source.enum.includes(source)) ||
        !Array.isArray(regions) ||
        regions.length > 8 ||
        !regions.every(metadata) ||
        !Array.isArray(webhooks) ||
        !Array.isArray(events) ||
        events.length > 120 ||
        events.some((e) => !validEvent(e, id))
      )
        return send(400, "Invalid batch");
      if (!feeds.has(id) && feeds.size >= 32) return send(429, "Too many devices");
      const feed: Feed = {
        id,
        name,
        source,
        category,
        monitoring,
        regions,
        updated: Date.now(),
        events: feeds.get(id)?.events ?? [],
      };
      feeds.set(id, feed);
      const tasks: Promise<boolean>[] = [];
      for (const e of events as Observation[]) {
        if (feed.events.some((old) => old.id === e.id)) continue;
        feed.events.unshift(e);
        if (feed.events.length > 2000) feed.events.pop();
        for (const c of clients) {
          if (
            (c.device && c.device !== id) ||
            (c.type && c.type !== e.event_type) ||
            (c.region && c.region !== e.region_id)
          )
            continue;
          if (!c.res.write("data: " + JSON.stringify(e) + "\n\n")) c.res.end();
        }
        if (e.event_type === "rule.fired" && webhooks.includes(e.id)) {
          if (!endpoint || deliveries >= 8) {
            tasks.push(Promise.resolve(false));
            continue;
          }
          deliveries++;
          tasks.push(
            deliver(endpoint, signingKey, e)
              .catch(() => false)
              .finally(() => {
                deliveries--;
              }),
          );
        }
      }
      const results = await Promise.all(tasks);
      return send(200, { failed: results.filter((ok) => !ok).length });
    }
    if (req.method !== "GET" && req.method !== "HEAD") return send(405, "GET only");
    if (path === "/capabilities") return send(200, { webhook: !!endpoint });
    if (path.startsWith("/devices") || path === "/stream") {
      if (!authorized(req.headers.authorization)) return send(401, "Bearer token required");
      const region = q.get("region"),
        type = q.get("type"),
        device = q.get("device");
      if (path === "/stream") {
        if (clients.size >= 32) return send(429, "Subscriber limit");
        res.writeHead(200, { "Content-Type": "text/event-stream", Connection: "keep-alive" });
        const client = { res, device, type, region };
        res.write(": connected\n\n");
        clients.add(client);
        res.on("close", () => clients.delete(client));
        return;
      }
      if (path === "/devices") return send(200, [...feeds.values()].map(summary));
      const route = path.match(/^\/devices\/([^/]+)\/(events|state|schema|signals|readings|twin)$/);
      const feed = route && feeds.get(route[1]);
      if (!route || !feed) return send(404, "Device unavailable");
      const op = route[2];
      if (op === "schema")
        return send(200, {
          ...schema,
          properties: { ...schema.properties, device_id: { const: feed.id } },
        });
      const limit = Number(q.get("limit") ?? 2000),
        since = q.has("since") ? Date.parse(q.get("since")!) : 0;
      if (!Number.isInteger(limit) || limit < 1 || limit > 2000 || !Number.isFinite(since))
        return send(400, "Invalid limit or since");
      const events = feed.events.filter(
        (e) => (!region || e.region_id === region) && Date.parse(e.timestamp) >= since,
      );
      if (op === "twin")
        return send(200, {
          ...summary(feed),
          regions: feed.regions
            .filter((a) => !region || a.id === region)
            .map((a) => ({
              ...a,
              last_observation:
                events.find((e) => e.region_id === a.id && e.event_type === "signal.observed") ?? null,
              last_transition:
                events.find((e) => e.region_id === a.id && e.event_type === "state.changed") ?? null,
            })),
        });
      if (op === "state")
        return send(200, {
          last_observation: events.find((e) => e.event_type === "signal.observed") ?? null,
          last_transition: events.find((e) => e.event_type === "state.changed") ?? null,
        });
      return send(
        200,
        events
          .filter((e) =>
            op === "readings"
              ? e.event_type === "signal.observed" && e.reading !== null
              : op === "signals"
                ? e.event_type === "signal.observed"
                : !type || type === e.event_type,
          )
          .slice(0, limit),
      );
    }
    const file = path === "/" ? "/index.html" : path;
    const base = /^\/(src|personal)\/[a-z]+\.js$/.test(file)
      ? "dist"
      : /^\/[a-z]+\.(html|css|svg|png)$/.test(file)
        ? "public"
        : null;
    if (!base) return send(404, "Missing");
    const data = await readFile(base + file);
    res.writeHead(200, { "Content-Type": mime[file.split(".").pop() ?? ""] });
    res.end(data);
  } catch {
    send(req.method === "POST" ? 400 : 404, "Request failed");
  }
});
server.listen(port, "127.0.0.1", () => {
  console.log("StateLens http://127.0.0.1:" + port);
  if (!process.env.STATELENS_TOKEN) console.log("Private local API bearer token:", token);
});
