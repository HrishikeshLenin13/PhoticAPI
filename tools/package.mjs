// Package only the compiled application, its built-in assets and the read-only agent bridge.
import { mkdtemp, writeFile, mkdir, copyFile, readFile, readdir } from "node:fs/promises";
import { join, dirname, resolve } from "node:path";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { createHash } from "node:crypto";
const staging = await mkdtemp(join(tmpdir(), "photicapi-release-"));
const files = [
  "dist/server.js",
  "public/index.html",
  "public/instrument.png",
  "public/studio.webp",
  "public/style.css",
  "public/adaptive.css",
  "public/judge.css",
  "public/workbench.css",
  "public/photic.css",
  "docs/STRESS.json",
  "docs/RECOVERY.json",
  "docs/LIGHT.json",
  "docs/PHOTIC-LIGHT.json",
  "docs/PHOTIC-REPLAY.json",
  "public/logo.svg",
  "public/favicon.svg",
  "tools/mcp.mjs",
  "AI_USAGE.md",
  "docs/API.md",
  "docs/DEPLOYMENT.md",
];
for (const dir of ["src", "personal", "backend"]) {
  for (const entry of await readdir(dir))
    if (/^[a-z]+\.ts$/.test(entry)) files.push("dist/" + dir + "/" + entry.replace(".ts", ".js"));
}
for (const path of files) {
  const out = join(staging, path);
  await mkdir(dirname(out), { recursive: true });
  await copyFile(path, out);
}
const { name, version, engines } = JSON.parse(await readFile("package.json", "utf8"));
await writeFile(
  join(staging, "package.json"),
  JSON.stringify({
    name,
    version,
    private: true,
    type: "module",
    engines,
    scripts: { start: "node dist/server.js", mcp: "node tools/mcp.mjs" },
  }),
);
await mkdir("release", { recursive: true });
const path = resolve("release", "photicapi-local.tgz");
execFileSync("tar", ["-czf", path, "-C", staging, "."], {
  env: { ...process.env, COPYFILE_DISABLE: "1" },
});
const hash = createHash("sha256")
  .update(await readFile(path))
  .digest("hex");
await writeFile(path + ".sha256", hash + "  photicapi-local.tgz\n");
console.log("Built local runtime", path, hash);
