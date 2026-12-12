// Tight, equal-width cells. The decimal lives in the right gutter of a cell.
const masks = [
  "1111110",
  "0110000",
  "1101101",
  "1111001",
  "0110011",
  "1011011",
  "1011111",
  "1110000",
  "1111111",
  "1111011",
  "0000001",
];
export const segments = [
  [0.44, 0.09],
  [0.77, 0.28],
  [0.77, 0.72],
  [0.44, 0.91],
  [0.11, 0.72],
  [0.11, 0.28],
  [0.44, 0.5],
  [0.94, 0.91],
];
export function readDigits(
  frame: Pick<ImageData, "width" | "height" | "data">,
  count: number,
  inverted: boolean,
  cutoff: number,
) {
  const { width, height, data } = frame;
  if (!Number.isInteger(count) || count < 1 || count > 8 || width < count * 16 || height < 24)
    return null;
  if (!Number.isFinite(cutoff) || cutoff < 0 || cutoff > 255 || data.length !== width * height * 4)
    return null;
  if (cutoff === 0) {
    const hist = new Uint32Array(256);
    for (let p = 0; p < data.length; p += 4)
      hist[Math.round((data[p] + data[p + 1] + data[p + 2]) / 3)]++;
    let lo = 0,
      hi = 255,
      low = 0,
      high = 0;
    while (lo < 255 && low + hist[lo] < width * height * 0.03) low += hist[lo++];
    while (hi > 0 && high + hist[hi] < width * height * 0.03) high += hist[hi--];
    if (hi - lo < 45) return null;
    cutoff = (lo + hi) / 2;
  }
  let value = "";
  for (let i = 0; i < count; i++) {
    let bits = "";
    for (const [x, y] of segments) {
      // A decimal may be smaller than its segment gutter. Seek a coherent
      // 3×3 dot within a one pixel radius. Stay inside the current cell.
      const decimal = x === segments[7][0],
        radius = decimal && width / count >= 30 && height >= 40 ? 1 : 0;
      let sum = inverted ? Infinity : -Infinity;
      for (let dy = -radius; dy <= radius; dy++)
        for (let dx = -radius; dx <= radius; dx++) {
          const patch: number[] = [];
          for (let j = -1; j <= 1; j++)
            for (let k = -1; k <= 1; k++) {
              const p =
                4 *
                ((Math.floor(y * height) + dy + j) * width +
                  Math.min(
                    Math.floor(((i + 1) * width) / count) - 1,
                    Math.floor(((i + x) * width) / count) + dx + k,
                  ));
              patch.push((data[p] + data[p + 1] + data[p + 2]) / 3);
            }
          patch.sort((a, b) => a - b);
          const tone = decimal ? patch.slice(1, -1).reduce((a, b) => a + b, 0) / 7 : patch[4];
          sum = inverted ? Math.min(sum, tone) : Math.max(sum, tone);
        }
      if (!Number.isFinite(sum) || Math.abs(sum - cutoff) < 12) return null;
      bits += (inverted ? sum < cutoff : sum > cutoff) ? "1" : "0";
    }
    const digit = masks.indexOf(bits.slice(0, 7));
    if (digit < 0 || (digit === 10 && (i !== 0 || bits[7] === "1"))) return null;
    value += digit === 10 ? "-" : String(digit);
    if (bits[7] === "1") value += ".";
  }
  return /^-?\d+(\.\d+)?$/.test(value) ? Number(value) : null;
}
