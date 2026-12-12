import { lookup } from "node:dns/promises";
import { request } from "node:https";
import { isIPv4 } from "node:net";
import { createHmac } from "node:crypto";
import type { Observation } from "../src/types.js";
export function routable(ip: string) {
  if (!isIPv4(ip)) return false;
  const [a, b, c] = ip.split(".").map(Number);
  if ([0, 10, 127].includes(a) || a >= 224) return false;
  if (
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31)
  )
    return false;
  if (
    a === 192 &&
    (b === 168 ||
      b === 0 ||
      (b === 88 && c === 99) ||
      (b === 31 && c === 196) ||
      (b === 52 && c === 193) ||
      (b === 175 && c === 48))
  )
    return false;
  return !(
    (a === 198 && ([18, 19].includes(b) || (b === 51 && c === 100))) ||
    (a === 203 && b === 0 && c === 113)
  );
}
export function destination(endpoint: string) {
  const url = new URL(endpoint);
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.port ||
    url.hash ||
    !/^([a-z0-9-]+\.)+[a-z]{2,}$/i.test(url.hostname)
  )
    throw Error("Webhook requires a fixed DNS hostname on HTTPS port 443");
  return url;
}
export function signed(event: Observation, key: string) {
  const body = JSON.stringify(event);
  return { body, signature: "sha256=" + createHmac("sha256", key).update(body).digest("hex") };
}
export async function deliver(url: URL, key: string, event: Observation) {
  const resolved = await lookup(url.hostname, { family: 4, all: true });
  if (!resolved.length || resolved.some((x) => !routable(x.address)))
    throw Error("Invalid webhook destination");
  const { body, signature } = signed(event, key);
  // Use exactly the validated address. Preserve the public hostname for SNI, certificate and Host.
  return new Promise<boolean>((resolve, reject) => {
    const req = request(
      {
        method: "POST",
        hostname: resolved[0].address,
        servername: url.hostname,
        port: 443,
        path: url.pathname + url.search,
        agent: false,
        headers: {
          Host: url.hostname,
          "Content-Type": "application/json",
          "X-StateLens-Signature": signature,
          "Content-Length": Buffer.byteLength(body),
        },
        signal: AbortSignal.timeout(5000),
      },
      (res) => {
        const ok = !!res.statusCode && res.statusCode >= 200 && res.statusCode < 300;
        res.destroy();
        resolve(ok);
      },
    );
    req.on("error", reject);
    req.end(body);
  });
}
