import { request, type IncomingMessage } from "node:http";
import { colors, instruction, validEvidence, type Color, type Evidence } from "../src/adaptive.js";

// Only an operator-reviewed, locally served checkpoint. An advertised model ID
// is checked on every request. It cannot attest to the operator-supplied run ID.
export type Checkpoint = { port: number; model: string; run: string };
export function configured(env: NodeJS.ProcessEnv = process.env, base = false): Checkpoint | null {
  const port = base ? env.PHOTIC_BASE_PORT : env.PHOTIC_CHECKPOINT_PORT;
  const model = base ? env.PHOTIC_BASE_MODEL : env.PHOTIC_CHECKPOINT_MODEL;
  const run = base ? "base" : env.PHOTIC_CHECKPOINT_RUN;
  if (
    env.PHOTIC_CHECKPOINT_REVIEWED !== "local-only" ||
    !port ||
    !/^[1-9]\d{3,4}$/.test(port) ||
    +port < 1024 ||
    +port > 65535 ||
    !model ||
    !/^[a-z0-9][a-z0-9._:/-]{0,127}$/i.test(model) ||
    !run ||
    !/^[a-z0-9][a-z0-9._-]{0,95}$/i.test(run)
  )
    return null;
  return { port: +port, model, run };
}

function local({ port }: Checkpoint, body?: string): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const fail = () => reject(Error("Local checkpoint unavailable or invalid reply"));
    const req = request(
      {
        agent: false,
        host: "127.0.0.1",
        port,
        method: body ? "POST" : "GET",
        path: body ? "/v1/chat/completions" : "/v1/models",
        headers: body
          ? { "Content-Type": "application/json", "Content-Length": Buffer.byteLength(body) }
          : {},
        signal: AbortSignal.timeout(body ? 12000 : 2000),
      },
      (res) => {
        res.on("error", fail);
        if (res.statusCode !== 200) {
          res.destroy();
          fail();
          return;
        }
        const chunks: Buffer[] = [];
        let size = 0;
        res.on("data", (part: Buffer) => {
          size += part.length;
          if (size > (body ? 16384 : 65536)) {
            res.destroy();
            fail();
            return;
          }
          chunks.push(part);
        });
        res.on("end", () => {
          try {
            resolve(JSON.parse(Buffer.concat(chunks).toString()));
          } catch {
            fail();
          }
        });
      },
    );
    req.on("error", fail);
    req.end(body);
  });
}

export async function available(model: Checkpoint) {
  try {
    const result = (await local(model)) as { data: { id: string }[] };
    return Array.isArray(result?.data) && result.data.some((x) => x?.id === model.model);
  } catch {
    return false;
  }
}

export async function verify(model: Checkpoint, x: Evidence) {
  const message = instruction(x);
  const start = performance.now();
  if (!(await available(model))) throw Error("Expected local model is unavailable");
  const response = (await local(
    model,
    JSON.stringify({
      model: model.model,
      messages: [{ role: "user", content: message }],
      temperature: 0,
      max_tokens: 48,
      stream: false,
    }),
  )) as { model: string; choices: { message: { content: string }; finish_reason: string }[] };
  const choice = response?.choices?.[0],
    content = choice?.message?.content;
  // Exact JSON grammar also rejects duplicate keys, partial replies and prose.
  if (
    response?.model !== model.model ||
    response.choices?.length !== 1 ||
    choice?.finish_reason !== "stop" ||
    typeof content !== "string" ||
    !/^\s*\{\s*"state"\s*:\s*(?:"[a-z]+"|null)\s*\}\s*$/.test(content)
  )
    throw Error("Unverified local response");
  const state: Color = JSON.parse(content).state;
  if (state !== null && !colors.includes(state)) throw Error("Invalid state");
  return { state, model: model.model, run: model.run, ms: performance.now() - start };
}

type Send = (code: number, data: unknown) => void;
export function checkpointRoutes(config = configured()) {
  let busy = false,
    remaining = 20;
  return async (path: string, req: IncomingMessage, send: Send) => {
    if (path === "/adaptive/status" && req.method === "GET") {
      const connected = !!config && (await available(config));
      return send(200, {
        connected,
        model: connected ? config?.model : null,
        run: connected ? config?.run : null,
      });
    }
    if (path !== "/adaptive/verify" || req.method !== "POST")
      return send(405, "Unsupported checkpoint request");
    if (
      req.headers.origin !== "http://" + req.headers.host ||
      req.headers["content-type"] !== "application/json"
    )
      return send(403, "Same origin only");
    const chunks: Buffer[] = [];
    let size = 0;
    for await (const part of req) {
      size += part.length;
      if (size > 512) return send(413, "One measurement only");
      chunks.push(part);
    }
    const payload = JSON.parse(Buffer.concat(chunks).toString());
    if (payload?.consent !== true) return send(403, "Consent required for this observation");
    if (Object.keys(payload).length !== 2 || !validEvidence(payload.evidence))
      return send(400, "Invalid crop measurements");
    if (!config) return send(503, "No approved local checkpoint");
    if (busy || !remaining) return send(429, "Local review limit reached");
    busy = true;
    remaining--;
    try {
      return send(200, await verify(config, payload.evidence));
    } catch {
      return send(503, "Checkpoint unavailable. Keep the original reading.");
    } finally {
      busy = false;
    }
  };
}
