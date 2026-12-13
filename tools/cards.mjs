// Publication layout for the original instrument fixture and optical mark.
import { chromium } from "@playwright/test";
import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage();
  await p.goto(pathToFileURL("release/PhoticAPI-Judge.html").href + "#home");
  await p.waitForFunction(() => document.querySelector("#heroState").textContent === "Ready");
  const { photo, event } = await p.evaluate(() => ({
    photo: document.querySelector("#heroFeed").toDataURL(),
    event: JSON.parse(document.querySelector("#heroJson").textContent),
  }));
  assert.equal(event.source, "synthetic");
  const mark = await readFile("public/logo.svg", "utf8");
  for (const [file, width, height] of [
    ["social", 1280, 640],
    ["devpost", 1500, 1000],
  ]) {
    const tall = height === 1000;
    await p.setViewportSize({ width, height });
    await p.setContent(`<!doctype html><style>
 *{box-sizing:border-box}body{background:#090d16;color:#f4f7ff;margin:0;font:700 4.6vw/1 "Helvetica Neue",Arial,sans-serif;letter-spacing:-.04em}
 body:before{content:"";position:absolute;inset:0;background:linear-gradient(90deg,#849fff16 1px,transparent 1px) center/4vw 4vw,linear-gradient(#849fff16 1px,transparent 1px) center/4vw 4vw,radial-gradient(ellipse at 73% 42%,#204674 0%,#192b54 30%,transparent 69%);mask-image:linear-gradient(100deg,transparent 12%,black 69%)}
 .brand{display:flex;gap:1.2vw;align-items:center;position:absolute;left:6%;top:${tall ? 12 : 11}%}
 .brand svg{width:5.9vw;height:auto}h1{font-size:7vw;line-height:.99;letter-spacing:-.062em;margin:0;position:absolute;left:6%;top:${tall ? 32 : 31}%;z-index:1}
 em{color:#8994ff;font-style:normal}img{width:59vw;position:absolute;right:-5.7%;top:${tall ? 15 : 4}%;filter:drop-shadow(0 20px 27px #0007)}
 .data{position:absolute;bottom:${tall ? 11 : 9}%;right:5.7%;font:500 2vw/1.1 Menlo,monospace;letter-spacing:-.04em;border:2px solid #42618c;border-radius:1.3vw;background:#0c1524;padding:1.6vw 2vw;display:flex;align-items:center;gap:1.1vw}
 b{color:#61f0c1} .beam{position:absolute;inset:0;width:100%;height:100%;stroke:#69e5ff;fill:none;stroke-width:.18}
 .label{position:absolute;left:6.2%;bottom:13%;font:500 1.35vw Menlo,monospace;text-transform:uppercase;letter-spacing:.075em;color:#6ee6ff}
 </style><div class="brand">${mark}PhoticAPI</div>
 <h1>Give the<br>physical world<br>an <em>API.</em></h1>
 <img src="${photo}" alt="">
 <svg class="beam" viewBox="0 0 100 ${(100 * height) / width}"><g transform="translate(72 ${tall ? 34.5 : 26.5})"><path d="M-1.65 -.6v-1h1m1.3 0h1v1m0 1.2v1h-1m-1.3 0h-1v-1" stroke-width=".32"/><path d="M0 1.6v4l-4 4v${tall ? 10 : 5}" stroke-dasharray=".4 .36"/></g></svg>
 <div class="data">${event.event_type} <span style="color:#68dfff">→</span> <b>${event.match.label}</b></div>
 ${tall ? '<div class="label">Observe. Decode. Connect.</div>' : ""}`);
    await p.evaluate(async () => {
      await Promise.all(Array.from(document.images, (img) => img.decode()));
    });
    const png = await p.screenshot({ path: "docs/brand/" + file + ".png" });
    console.log(file, png.length);
    assert.ok(png.length < 1000000);
  }
} finally {
  await browser.close();
}
