// Original scalable optical mark. A beam crosses a cut prism and resolves into three bits.
import { chromium } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
await mkdir("docs/brand", { recursive: true });
function draw(variant, word) {
  const light = variant === "light",
    mono = variant === "mono",
    ink = light ? "#1d1d1f" : mono ? "#1d1d1f" : "#ffffff";
  const beam = mono ? ink : light ? "#0071e3" : "#64b2ff";
  const glass = mono ? ink : light ? "#1d1d1f" : "#ffffff";
  return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="PhoticAPI" width="${word ? 298 : 64}" height="64" viewBox="0 0 ${word ? 298 : 64} 64">
<path fill="${glass}" d="M9 56 29 6h9l9 22H36l-3-8-14 36Z"/>
<path fill="${beam}" d="M0 31h15l-3 8H0zm25 8 3-8h18v8z"/>
<path fill="${glass}" d="M26 43h20l-5 9H23z"/>
<path fill="${beam}" d="M51 19h8v8h-8zm4 12h8v8h-8zm-4 12h8v8h-8z"/>
${word ? `<text x="78" y="49" font-family="Helvetica Neue,Arial,sans-serif" font-size="48" font-weight="700" letter-spacing="-2.3" fill="${ink}">PhoticAPI</text>` : ""}
</svg>`;
}
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage({ deviceScaleFactor: 1 });
  for (const variant of ["dark", "light", "mono"]) {
    for (const word of [false, true]) {
      const svg = draw(variant, word);
      const base = "docs/brand/" + (word ? "wordmark" : "icon") + "-" + variant;
      await writeFile(base + ".svg", svg);
      if (!word && variant === "light") {
        await writeFile("public/logo.svg", svg);
        await writeFile(
          "public/favicon.svg",
          svg
            .replace(
              ">\n",
              '>\n<rect width="64" height="64" rx="12" fill="#f5f5f7"/><g transform="translate(4 4) scale(.875)">',
            )
            .replace("</svg>", "</g></svg>"),
        );
      }
      const scale = word ? 4 : 8;
      await p.setViewportSize({ width: (word ? 298 : 64) * scale, height: 64 * scale });
      await p.setContent("<style>body{margin:0}svg{width:100%;height:100%;display:block}</style>" + svg);
      await p.screenshot({ omitBackground: true, path: base + ".png" });
    }
  }
} finally {
  await browser.close();
}
