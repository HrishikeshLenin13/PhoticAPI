import { segments } from "./digits.js";
import type { Region } from "./types.js";
export const instrument = new Image();
instrument.src = "/instrument.png";
export const colors = ["#42ffac", "#ff562b", "#3aa2ff", "#141b20"];
export function synthetic(c: HTMLCanvasElement, index: number, t = 0, transparent = false) {
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#10191f";
  if (transparent) ctx.clearRect(0, 0, c.width, c.height);
  else ctx.fillRect(0, 0, c.width, c.height);
  if (index === 4) {
    ctx.fillStyle = "#020907";
    ctx.fillRect(160, 160, 480, 160);
    const n = Math.floor(t / 2000) % 10;
    [1, 2, 4, n].forEach((v, i) => {
      for (const [j, [x, y]] of segments.entries()) {
        if (
          j === 7
            ? i !== 1
            : !["012345", "12", "01346", "01236", "1256", "02356", "023456", "012", "0123456", "012356"][
                v
              ].includes(String(j))
        )
          continue;
        const w = [0, 3, 6].includes(j) ? 65 : 16,
          h = w === 65 || j === 7 ? 16 : 48;
        ctx.fillStyle = "#8effdd";
        ctx.fillRect(160 + 120 * (x + i) - w / 2, 160 + 160 * y - h / 2, w, h);
      }
    });
    return;
  }
  if (instrument.naturalWidth) ctx.drawImage(instrument, 80, 1, 640, 478);
  const color = colors[index];
  ctx.fillStyle = color;
  ctx.shadowBlur = index === 3 ? 0 : 18;
  ctx.shadowColor = color;
  ctx.beginPath();
  ctx.arc(343, 332, 7.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
}
export function cropFrame(c: HTMLCanvasElement, r: Region, out: HTMLCanvasElement) {
  const w = c.width * r.w,
    h = c.height * r.h;
  const width = r.mode === "digits" ? r.digits * 36 : r.mode === "gauge" ? 120 : 32,
    height = r.mode === "digits" ? 60 : r.mode === "gauge" ? 120 : 32;
  if (out.width !== width || out.height !== height) {
    out.width = width;
    out.height = height;
  }
  const ctx = out.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(c, r.x * c.width, r.y * c.height, w, h, 0, 0, width, height);
  return ctx.getImageData(0, 0, width, height);
}
export class Capture {
  video = document.createElement("video");
  stream?: MediaStream;
  url = "";
  generation = 0;
  frameTime: number | null = null;
  private callback?: number;
  watch() {
    const generation = this.generation;
    if (!this.video.requestVideoFrameCallback) return;
    const update: VideoFrameRequestCallback = (_, meta) => {
      if (generation !== this.generation) return;
      this.frameTime = meta.mediaTime;
      this.callback = this.video.requestVideoFrameCallback(update);
    };
    this.callback = this.video.requestVideoFrameCallback(update);
  }
  constructor() {
    this.video.muted = true;
    this.video.playsInline = true;
  }
  close() {
    this.generation++;
    this.frameTime = null;
    if (this.callback !== undefined) this.video.cancelVideoFrameCallback?.(this.callback);
    this.callback = undefined;
    this.stream?.getTracks().forEach((t) => {
      t.onmute = t.onended = null;
      t.stop();
    });
    this.stream = undefined;
    this.video.pause();
    this.video.srcObject = null;
    this.video.removeAttribute("src");
    this.video.load();
    if (this.url) URL.revokeObjectURL(this.url);
    this.url = "";
  }
  async camera(id: string, width: number, lost: () => void) {
    const generation = this.generation;
    if (!navigator.mediaDevices) throw Error("Use localhost or HTTPS to access cameras.");
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { deviceId: id ? { exact: id } : undefined, width: { ideal: width } },
      audio: false,
    });
    if (this.generation !== generation) {
      stream.getTracks().forEach((t) => {
        t.stop();
      });
      return;
    }
    this.stream = stream;
    for (const track of stream.getVideoTracks()) {
      track.onended = lost;
      track.onmute = lost;
    }
    this.video.srcObject = stream;
    this.watch();
    await this.video.play();
  }
  async file(file: File) {
    this.url = URL.createObjectURL(file);
    this.video.src = this.url;
    this.watch();
    await this.video.play();
  }
  draw(c: HTMLCanvasElement) {
    const v = this.video;
    if (v.readyState < 2 || v.seeking || !v.videoWidth) return false;
    if (!v.videoHeight) return false;
    const scale = Math.min(1, 1280 / v.videoWidth, 1920 / v.videoHeight),
      width = Math.max(1, Math.round(v.videoWidth * scale)),
      height = Math.max(1, Math.round(v.videoHeight * scale));
    if (c.width !== width || c.height !== height) {
      c.width = width;
      c.height = height;
    }
    c.getContext("2d")!.drawImage(v, 0, 0, width, height);
    return true;
  }
}
