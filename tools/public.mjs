// Produce one portable HTML document. Build from reviewed local files only.
// TS rewrites the project's relative imports into static module functions.
// No eval, remote scripts, credentials, storage or participant implementation.
import { readFile, mkdir, readdir, writeFile, lstat } from "node:fs/promises";
import { createHash } from "node:crypto";
import ts from "typescript";
import { evidence } from "../dist/backend/evidence.js";

const modules = [
  "app",
  "environment",
  "anomaly",
  "automation",
  "capture",
  "digits",
  "insight",
  "judge",
  "lab",
  "model",
  "optics",
  "profiles",
  "simulation",
  "ui",
  "views",
  "vision",
];
const asset = async (file, type) =>
  "data:" + type + ";base64," + (await readFile("public/" + file)).toString("base64");
const logo = await asset("logo.svg", "image/svg+xml");
const image = await asset("instrument.png", "image/png");
const entries = [];
for (const name of modules) {
  const source = await readFile("src/" + name + ".ts", "utf8");
  const js = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      removeComments: true,
    },
  }).outputText;
  entries.push(
    JSON.stringify("./" + name + ".js") +
      ":function(exports,require){\n" +
      js.replace('"/instrument.png"', JSON.stringify(image)) +
      "\n}",
  );
}
// Inaccessible studio-only entry points have no backend in this build.
// Both personal hooks always abstain here, even after a participant edits them.
const script = `(()=>{
"use strict";
const modules={
${entries.join(",\n")},
"../personal/temporal.js":e=>{e.temporalEnabled=false;e.extractTemporal=()=>null},
"../personal/transitions.js":e=>{e.createMachine=()=>null},
"./field.js":e=>{e.field=()=>({active:false,stop(){},refresh(){}})},
"./tutorial.js":e=>{e.tutorial=()=>{}},
"./storage.js":()=>{},
"./publisher.js":()=>{}
};
const cache=Object.create(null);
function load(name){
 if(!Object.hasOwn(modules,name))throw Error("Unknown browser module");
 if(!cache[name]){cache[name]={};modules[name](cache[name],load);}
 return cache[name];
}
load("./app.js");
})();`.replace(/<\/script/gi, "<\\/script");
const hash = createHash("sha256").update(script).digest("base64");
const policy =
  "default-src 'none'; script-src 'sha256-" +
  hash +
  "'; style-src 'unsafe-inline'; img-src data:; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'; worker-src 'none'";
const headers = `/*
  Content-Security-Policy: ${policy}; frame-ancestors 'none'
  Permissions-Policy: camera=(), microphone=(), geolocation=()
  X-Content-Type-Options: nosniff
  X-Frame-Options: DENY
  Referrer-Policy: no-referrer
  Cache-Control: no-cache
`;
const styles = await Promise.all(
  ["style", "judge", "workbench"].map((name) => readFile("public/" + name + ".css", "utf8")),
);
const saved = JSON.stringify(await evidence()).replaceAll("<", "\\u003c");
const html = (await readFile("public/index.html", "utf8"))
  .replace('<html lang="en">', '<html lang="en" data-standalone>')
  .replace(
    '<meta charset="utf-8">',
    '<meta charset="utf-8">\n<meta http-equiv="Content-Security-Policy" content="' +
      policy +
      '">\n<meta name="referrer" content="no-referrer">',
  )
  .replace("Optical monitoring studio", "Interactive Judge Mode")
  .replace(/<link rel="stylesheet"[^>]*>/g, "")
  .replace(
    '<script type="module" src="/src/app.js"></script>',
    () =>
      "<style>" +
      styles.join("\n") +
      "\nhtml[data-standalone] #home {display:none!important}html[data-standalone] body.judging header .bar:after{content:'Browser demo / No camera'}</style>",
  )
  .replaceAll('"/favicon.svg"', () => JSON.stringify(logo))
  .replaceAll('"/logo.svg"', () => JSON.stringify(logo))
  .replace('src="/instrument.png"', 'src="' + logo + '"')
  .replace('href="/evidence"', 'href="#judge"')
  .replace(/Exit to studio <i[^>]*><\/i>/, "Restart tour")
  .replace("Local API response", "Browser API response")
  .replace("Local workspace", "Browser demo")
  .replace(
    "</body>",
    () =>
      '<noscript>Enable JavaScript to run the optical demo.</noscript><script id="savedEvidence" type="application/json">' +
      saved +
      "</script><script>" +
      script +
      "</script></body>",
  );
if (/(?:href|src)="\//.test(html) || !html.includes("data-standalone>"))
  throw Error("Review unresolved static paths");
for (const dir of ["site", "release"]) {
  await mkdir(dir, { recursive: true });
  if (!(await lstat(dir)).isDirectory()) throw Error("Unexpected build directory");
}
const files = await readdir("site", { withFileTypes: true });
if (files.some((f) => !f.isFile() || !["index.html", "_headers"].includes(f.name)))
  throw Error("Unexpected content in site/. Inspect it before rebuilding.");
await writeFile("site/index.html", html);
await writeFile("site/_headers", headers);
await writeFile("release/PhoticAPI-Judge.html", html);
console.log(
  "Built site/index.html with policy headers and release/PhoticAPI-Judge.html",
  Buffer.byteLength(html),
  "bytes",
);
