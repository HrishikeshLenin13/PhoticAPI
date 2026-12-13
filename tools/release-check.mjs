// Offline audit of tracked content. Never print a matched value.
import { execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
const git = (...args) => execFileSync("git", args, { maxBuffer: 64 * 1024 * 1024 });
const approved = new Set([
  "public/instrument.png",
  "public/instrument.webp",
  "public/studio.webp",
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
    "teaching",
    "inspector",
    "signal",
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
  /(?:vercel|vcp|vca)_[A-Za-z0-9_-]{24,}/,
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
  // Avoid two child processes per object. Read binary data by byte length,
  // so an embedded newline or delimiter cannot suppress another check.
  const paths = new Map();
  for (const line of git("rev-list", "--objects", "--all").toString().trim().split("\n")) {
    const [oid, ...rest] = line.split(" ");
    if (rest.length && rest.join(" ")) paths.set(oid, rest.join(" "));
  }
  const ids = Array.from(paths.keys());
  const batch = (mode, objects) =>
    execFileSync("git", ["cat-file", mode], {
      input: objects.join("\n") + "\n",
      maxBuffer: 64 * 1024 * 1024,
    });
  const blobs = batch("--batch-check", ids)
    .toString()
    .trim()
    .split("\n")
    .flatMap((row, index) => {
      const [oid, type, length] = row.split(" ");
      assert.equal(oid, ids[index]);
      assert.ok(["tree", "blob"].includes(type));
      if (type !== "blob") return [];
      assert.ok(Number(length) < 12 * 1024 * 1024, "Review size in " + paths.get(oid));
      return [oid];
    });
  for (let start = 0; start < blobs.length; start += 5) {
    const subset = blobs.slice(start, start + 5);
    const bytes = batch("--batch", subset);
    let offset = 0;
    for (const oid of subset) {
      const newline = bytes.indexOf(10, offset);
      assert.ok(newline >= offset);
      const [hash, type, length] = bytes.toString("ascii", offset, newline).split(" ");
      assert.equal(hash, oid);
      assert.equal(type, "blob");
      offset = newline + 1;
      const end = offset + Number(length);
      assert.equal(bytes[end], 10);
      review(paths.get(oid), bytes.subarray(offset, end));
      offset = end + 1;
      count++;
    }
    assert.equal(offset, bytes.length);
  }
  assert.equal(count, blobs.length);
}
console.log(
  "Checked",
  files.length,
  "tracked files and",
  count,
  "historical blobs. Inspect approved fixture media and redactions separately.",
);
