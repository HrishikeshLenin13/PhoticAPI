import { checkpointRoutes } from "./backend/checkpoint.js";
import { evidence } from "./backend/evidence.js";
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
const dispatchToken = endpoint ? randomBytes(20).toString("hex") : null;
const signingKey = process.env.STATELENS_SIGNING_KEY ?? "";
if (token.length < 32 || (endpoint && signingKey.length < 32))
  throw Error("Use at least 32 random characters per secret");
type Metadata = Pick<Region, "id" | "name" | "x" | "y" | "w" | "h" | "mode" | "unit"> & {
  labels: string[];
};
type Feed = {
  owner: string;
  preview: boolean;
  seen: Set<string>;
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
// Prevent a canceled in-flight request from resurrecting a revoked feed.
const retired = new Map<string, number>();
function retire(key: string) {
  if (retired.size >= 1024) retired.delete(retired.keys().next().value!);
  retired.set(key, Date.now() + 90000);
}
type Client = { res: ServerResponse; device: string | null; type: string | null; region: string | null };
const clients = new Set<Client>();
const identifier = (id: unknown) => typeof id === "string" && /^[-a-z0-9]{1,64}$/i.test(id);
function metadata(a: Metadata) {
  return (
    a &&
    identifier(a.id) &&
    typeof a.name === "string" &&
    a.name.trim() &&
    a.name.length <= 36 &&
    a.w >= 0.012 &&
    a.h >= 0.012 &&
    typeof a.unit === "string" &&
    a.unit.length <= 8 &&
    ["color", "digits", "gauge"].includes(a.mode) &&
    [a.x, a.y, a.w, a.h].every((v) => Number.isFinite(v) && v >= 0 && v <= 1) &&
    a.x + a.w <= 1.00001 &&
    a.y + a.h <= 1.00001 &&
    Array.isArray(a.labels) &&
    a.labels.length <= 50 &&
    new Set(a.labels).size === a.labels.length &&
    a.labels.every((x) => typeof x === "string" && x.trim() && x.length <= 40)
  );
}
function authorized(value: string | undefined, credential = "Bearer " + token) {
  const expected = Buffer.from(credential),
    actual = Buffer.from(value ?? "");
  return actual.length === expected.length && timingSafeEqual(expected, actual);
}
const mime: Record<string, string> = {
  html: "text/html",
  css: "text/css",
  js: "text/javascript",
  png: "image/png",
  webp: "image/webp",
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
  for (const [k, t] of retired) if (Date.now() > t) retired.delete(k);
  for (const [id, f] of feeds) if (Date.now() - f.updated > 90000) feeds.delete(id);
  for (const c of clients)
    if (!c.res.write(": heartbeat\n\n")) {
      clients.delete(c);
      c.res.end();
    }
}, 15000).unref();
const checkpoint = checkpointRoutes();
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
    if (url.origin !== "http://" + host) return send(403, "Invalid host");
    if (path === "/adaptive/status" || path === "/adaptive/verify") {
      await checkpoint(path, req, send);
      return;
    }
    const owner = req.headers["x-statelens-feed"];
    const validOwner = typeof owner === "string" && /^[0-9a-f-]{36}$/.test(owner) && !retired.has(owner);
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
        preview = false,
      } = JSON.parse(Buffer.concat(bytes).toString());
      if (!identifier(id)) return send(400, "Invalid device");
      const old = feeds.get(id);
      if (remove === true) {
        if (!validOwner || (old && old.owner !== owner)) return send(403, "Feed key required");
        retire(owner);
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
        new Set(regions.map((x) => x.id)).size !== regions.length ||
        typeof preview !== "boolean" ||
        (remove !== undefined && remove !== false) ||
        (monitoring && (!source || !regions.length)) ||
        !Array.isArray(webhooks) ||
        !Array.isArray(events) ||
        events.length > 120 ||
        (preview && (source !== "synthetic" || webhooks.length)) ||
        new Set(events.map((e) => e?.id)).size !== events.length ||
        events.some(
          (e) =>
            !validEvent(e, id) ||
            e.source !== source ||
            !regions.some((r) => r.id === e.region_id && r.name === e.region),
        ) ||
        webhooks.length > events.length ||
        webhooks.some((key) => !events.some((e) => e.event_type === "rule.fired" && e.id === key))
      )
        return send(400, "Invalid batch");
      if (!validOwner || (old && (old.owner !== owner || old.preview !== preview)))
        return send(403, "Feed key required");
      if (webhooks.length) {
        const supplied = req.headers["x-statelens-dispatch"];
        if (!dispatchToken || typeof supplied !== "string" || !authorized(supplied, dispatchToken))
          return send(403, "Webhook authorization required");
      }
      if (!feeds.has(id) && feeds.size >= 32) return send(429, "Too many devices");
      const feed: Feed = {
        owner,
        preview,
        seen: old?.seen ?? new Set(),
        id,
        name,
        source,
        category,
        monitoring,
        // Never retain an accidentally submitted profile, example or private note.
        regions: regions.map(({ id, name, x, y, w, h, mode, unit, labels }: Metadata) => ({
          id,
          name,
          x,
          y,
          w,
          h,
          mode,
          unit,
          labels,
        })),
        updated: Date.now(),
        events: old?.events ?? [],
      };
      feeds.set(id, feed);
      const tasks: Promise<boolean>[] = [];
      for (const e of events as Observation[]) {
        if (feed.seen.has(e.id)) continue;
        feed.seen.add(e.id);
        feed.events.unshift(e);
        if (feed.events.length > 2000) feed.seen.delete(feed.events.pop()!.id);
        let message: string | undefined;
        for (const c of clients) {
          if (
            (c.device && c.device !== id) ||
            (c.type && c.type !== e.event_type) ||
            (c.region && c.region !== e.region_id)
          )
            continue;
          message ??= "data: " + JSON.stringify(e) + "\n\n";
          if (!c.res.write(message)) {
            clients.delete(c);
            c.res.end();
          }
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
    if (path === "/evidence") return send(200, await evidence());
    if (path === "/capabilities") return send(200, { webhook: !!endpoint });
    if (path.startsWith("/devices") || path === "/stream") {
      const previewId = path.match(/^\/devices\/([-a-z0-9]+)\/events$/i)?.[1];
      const preview = previewId ? feeds.get(previewId) : undefined;
      if (
        !(validOwner && preview?.preview && preview.owner === owner) &&
        !authorized(req.headers.authorization)
      )
        return send(401, "Bearer token required");
      const region = q.get("region"),
        type = q.get("type"),
        device = q.get("device");
      if (
        (region !== null && !identifier(region)) ||
        (device !== null && !identifier(device)) ||
        (type !== null && !schema.properties.event_type.enum.some((t) => t === type)) ||
        Array.from(q.keys()).some(
          (k) =>
            q.getAll(k).length !== 1 ||
            !(
              path === "/stream" ? ["type", "device", "region"] : ["region", "type", "limit", "since"]
            ).includes(k),
        )
      )
        return send(400, "Invalid filters");
      if (path === "/stream") {
        if (req.method !== "GET") return send(405, "GET required");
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
      if (
        (q.has("since") &&
          !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/.test(
            q.get("since")!,
          )) ||
        (q.has("limit") && !/^\d+$/.test(q.get("limit")!)) ||
        !Number.isInteger(limit) ||
        limit < 1 ||
        limit > 2000 ||
        !Number.isFinite(since)
      )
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
      : file === "/studio.webp" || /^\/[a-z]+\.(html|css|svg|png)$/.test(file)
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
server.requestTimeout = 15000;
server.headersTimeout = 10000;
server.listen(port, "127.0.0.1", () => {
  console.log("PhoticAPI http://127.0.0.1:" + port);
  if (dispatchToken) console.log("Private webhook dispatch token:", dispatchToken);
  if (!process.env.STATELENS_TOKEN) console.log("Private local API bearer token:", token);
});
