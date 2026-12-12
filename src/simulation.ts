import { synthetic } from "./capture.js";
import { addNoise, pulse } from "./vision.js";
export type Scene = {
  light: number;
  noise: number;
  offset: number;
  hz: number;
  duty: number;
  occluded: boolean;
  angle: number;
};
export const defaults: Scene = {
  light: 100,
  noise: 0,
  offset: 0,
  hz: 2,
  duty: 50,
  occluded: false,
  angle: 0,
};
const buffer = document.createElement("canvas");
buffer.width = 800;
buffer.height = 480;
function dial(ctx: CanvasRenderingContext2D, deg: number) {
  ctx.fillStyle = "#10191f";
  ctx.fillRect(0, 0, 800, 480);
  ctx.save();
  ctx.translate(400, 240);
  ctx.beginPath();
  ctx.arc(0, 0, 196, 0, Math.PI * 2);
  ctx.fillStyle = "#e4eff0";
  ctx.fill();
  ctx.strokeStyle = "#536671";
  ctx.lineWidth = 8;
  ctx.stroke();
  ctx.fillStyle = "#20333d";
  ctx.font = "bold 18px monospace";
  ctx.textAlign = "center";
  for (let i = 0; i <= 50; i++) {
    const a = ((-135 + i * 5.4) * Math.PI) / 180;
    ctx.save();
    ctx.rotate(a);
    ctx.fillRect(-1.5, -181, 3, i % 5 === 0 ? 17 : 9);
    ctx.restore();
    if (i % 5 === 0) ctx.fillText(String(i * 2), 145 * Math.sin(a), 6 - 145 * Math.cos(a));
  }
  ctx.fillText("SYNTHETIC", 0, 90);
  ctx.rotate((deg * Math.PI) / 180);
  ctx.fillStyle = "#cd291a";
  ctx.fillRect(-5, -163, 10, 167);
  ctx.beginPath();
  ctx.arc(0, 0, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
export function renderFixture(feed: HTMLCanvasElement, index: number, scene: Scene, t: number) {
  const ctx = feed.getContext("2d", { willReadFrequently: true })!;
  if (index === 6) dial(buffer.getContext("2d")!, scene.angle);
  else synthetic(buffer, index === 5 ? (pulse(t, scene.hz, scene.duty / 100) ? 0 : 3) : index, t);
  ctx.fillStyle = "#10191f";
  ctx.fillRect(0, 0, 800, 480);
  ctx.filter = scene.light === 100 ? "none" : "brightness(" + scene.light + "%)";
  ctx.drawImage(buffer, scene.offset, 0);
  ctx.filter = "none";
  if (scene.occluded) {
    ctx.fillStyle = "#070808";
    ctx.fillRect(0, 0, 650, 480);
  }
  if (scene.noise) {
    const data = ctx.getImageData(0, 0, 800, 480);
    addNoise(data, Math.floor(t / 50), scene.noise);
    ctx.putImageData(data, 0, 0);
  }
}
