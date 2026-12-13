// Offline audit of tracked content. Never print a matched value.
import { execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
const git = (...args) => execFileSync("git", args, { maxBuffer: 64 * 1024 * 1024 });
const approved = new Set([
  "public/instrument.png",
  "public/instrument.webp",
  "docs/brand/social.png",
  "docs/brand/devpost.png",
  ...["dark", "light", "mono"].flatMap((mode) =>
    ["wordmark", "icon"].map((shape) => "docs/brand/" + shape + "-" + mode + ".png"),
  ),
  "tests/fixtures/colors.webm",
  "docs/judge-demo.mp4",
  "docs/synthetic-demo.mp4",
  ...[
    "api",
    "calculator",
    "devices",
    "evidence",
    "graph",
    "field",
    "tutorial",
    "home",
    "judge-api",
    "judge-mobile",
    "judge",
    "lab",
    "mobile",
    "phone",
    "rules",
    "studio",
    "twin",
  ].map((x) => "docs/" + x + ".png"),
]);
const secrets = [
  /-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY/,
  /(?:gh[pousr]_|github_pat_|sk-)[\w-]{23,}|AKIA[A-Z0-9]{16}/,
  /[a-z]{3,}:\/\/[^/\s:]+:[^/\s]+@/i,
  /(?:ADAPTION_API_KEY|STATELENS_SIGNING_KEY|STATELENS_TOKEN)\s*=\s*[^\s$"']{12,}/,
  /\/(?:Users|home)\/[A-Za-z0-9_.-]+\//,
  /[\w.-]+@[\w.-]+\.[a-z]{2,}/i,
];
function review(file, body) {
  if (approved.has(file)) {
    assert.ok(body.length < 12 * 1024 * 1024, "Review media size in " + file);
    return;
  }
  assert(
    !/(^|\/)(?:node_modules|dist|site|datasets|release|recordings|exports|private|measurements|test-results|\.venv|\.env(?!\.example$)(?:\..*)?)(?:\/|$)/i.test(
      file,
    ),
    "Review excluded path " + file,
  );
  assert(
    !/\.(?:pem|key|p12|tgz|zip|mp4|mov|webm|wav|png|jpg|jpeg|csv|jsonl)$/i.test(file) &&
      !body.includes(0),
    "Review file type " + file,
  );
  // The webhook rejection test uses this exact reserved example URL.
  const content =
    file === "tests/phase2.test.mjs"
      ? body.toString().replace("https:" + "//a:b@" + "example.org", "")
      : body.toString();
  for (const [index, pattern] of secrets.entries())
    assert(!pattern.test(content), "Review sensitive pattern " + index + " in " + file);
}
const files = git("ls-files", "-z").toString().split("\0").filter(Boolean);
for (const file of files) review(file, await readFile(file));
let count = 0;
if (process.argv.includes("--history")) {
  const seen = new Set();
  for (const line of git("rev-list", "--objects", "--all").toString().trim().split("\n")) {
    const [oid, ...rest] = line.split(" ");
    const name = rest.join(" ");
    if (!name || seen.has(oid) || git("cat-file", "-t", oid).toString().trim() !== "blob") continue;
    seen.add(oid);
    review(name, git("cat-file", "blob", oid));
    count++;
  }
}
console.log(
  "Checked",
  files.length,
  "tracked files and",
  count,
  "historical blobs. Inspect approved fixture media and redactions separately.",
);
