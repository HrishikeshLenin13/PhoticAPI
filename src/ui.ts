const paths: Record<string, string> = {
  diagonal: "M5 19 19 5M6 5h13v13",
  arrow: "M4 12h16m-7-7 7 7-7 7",
  play: "M8 6v12l10-6z M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0",
  lock: "M6 10h12q2 0 2 2v8H4v-8q0-2 2-2M8 10V7a4 4 0 0 1 8 0v3m-4 4v2",
  pulse: "M1 12h6l3-8 4 16 3-8h6",
  camera: "M3 6h10q2 0 2 2v8q0 2-2 2H3q-1 0-1-2V8q0-2 1-2M15 10l7-4v12l-7-4",
  focus: "M8 3H3v5M16 3h5v5M3 16v5h5m13-5v5h-5M16 12a4 4 0 1 0-8 0 4 4 0 1 0 8 0",
  layers: "M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5",
  code: "M7 7l-5 5 5 5m10-10 5 5-5 5M14 3l-4 18",
  plus: "M12 4v16M4 12h16",
  trash: "M4 6h16M6 6l1 15h10l1-15M9 6V3h6v3M10 10v7m4-7v7",
  upload: "M12 16V3m-5 5 5-5 5 5M4 15v5h16v-5",
  settings:
    "M3 7h5m4 0h9M3 17h10m4 0h4M12 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0M17 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0",
};
for (const i of document.querySelectorAll<HTMLElement>("[data-icon]"))
  i.innerHTML =
    '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"><path d="' +
    paths[i.dataset.icon ?? ""] +
    '"/></svg>';
export const el = (id: string) => document.getElementById(id) as HTMLElement;
export const input = (id: string) => el(id) as HTMLInputElement;
export const select = (id: string) => el(id) as HTMLSelectElement;
export const canvas = (id: string) => el(id) as HTMLCanvasElement;
export const show = (id: string, visible = true) => {
  el(id).hidden = !visible;
};
export const put = (id: string, value: string) => {
  const node = el(id);
  if (node.textContent !== value) node.textContent = value;
};
export const esc = (s: string) =>
  s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
export const click = (id: string, fn: () => void) => {
  el(id).onclick = fn;
};
let timeout = 0;
export function toast(message: string) {
  put("toast", message);
  show("toast");
  clearTimeout(timeout);
  timeout = window.setTimeout(() => show("toast", false), 4600);
}
export function download(file: string, content: unknown) {
  const isText = typeof content === "string";
  const url = URL.createObjectURL(
    new Blob([isText ? content : JSON.stringify(content, null, 2)], {
      type: isText ? "text/csv" : "application/json",
    }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = file;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
export function plot(values: (number | null)[], numeric: boolean) {
  const c = canvas("wave"),
    ctx = c.getContext("2d")!,
    valid = values.filter((v) => v !== null);
  ctx.clearRect(0, 0, c.width, c.height);
  ctx.strokeStyle = "#24343b";
  ctx.lineWidth = 1;
  for (let i = 0; i <= 960; i += 60) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 150);
    ctx.stroke();
  }
  for (let i = 0; i <= 150; i += 30) {
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(960, i);
    ctx.stroke();
  }
  if (!valid.length) {
    put("summary", "No readable samples in this window.");
    return;
  }
  const lo = Math.min(...valid),
    hi = Math.max(...valid),
    base = numeric ? lo - 0.1 : 0,
    span = numeric ? hi - lo + 0.2 : 255;
  ctx.beginPath();
  ctx.strokeStyle = "#58e5ce";
  ctx.lineWidth = 3;
  let start = true;
  values.forEach((v, i) => {
    if (v === null) {
      start = true;
      return;
    }
    const x = (960 * i) / Math.max(1, values.length - 1),
      y = 145 - (140 * (v - base)) / span;
    if (start) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
    start = false;
  });
  ctx.stroke();
  put(
    "summary",
    "Min " +
      lo.toFixed(2) +
      "   ·   Max " +
      hi.toFixed(2) +
      "   ·   " +
      valid.length +
      " readable samples",
  );
}
