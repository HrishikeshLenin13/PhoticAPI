import type { Sample, Temporal } from "../src/types.js";
/** Human-owned. See docs/BUILD_YOUR_CORE.md. Return null to abstain during warmup. */
export const temporalEnabled: boolean = true;

const median = (values: number[]): number => {
  if (!values.length) return 0;
  const ordered = [...values].sort((a, b) => a - b);
  const middle = ordered.length >> 1;
  return ordered.length % 2 ? ordered[middle] : (ordered[middle - 1] + ordered[middle]) / 2;
};

const medianFilter = (values: number[]): number[] =>
  values.map((_, i) =>
    median([values[Math.max(0, i - 1)], values[i], values[Math.min(values.length - 1, i + 1)]]),
  );

const deviationFromMedian = (values: number[], center: number): number => {
  if (!values.length) return 0;
  return median(values.map((value) => Math.abs(value - center)));
};

const otsuThreshold = (values: number[]): number => {
  const bins = new Array<number>(256).fill(0);
  for (const value of values) {
    const index = Math.max(0, Math.min(255, Math.round(value)));
    bins[index]++;
  }
  const total = values.length;
  let totalMean = 0;
  for (let i = 0; i < 256; i++) totalMean += i * bins[i];

  let lowCount = 0,
    lowMean = 0,
    bestVariance = -1,
    threshold = 128;
  for (let i = 0; i < 256; i++) {
    lowCount += bins[i];
    if (!lowCount || lowCount === total) continue;
    lowMean += i * bins[i];
    const highCount = total - lowCount;
    const highMean = (totalMean - lowMean) / highCount;
    const low = lowMean / lowCount;
    const variance = lowCount * highCount * (low - highMean) ** 2;
    if (variance > bestVariance) {
      bestVariance = variance;
      threshold = i;
    }
  }
  return threshold;
};

export function extractTemporal(window: readonly Sample[]): Temporal | null {
  if (!window.length) return null;

  const valid: Sample[] = [];
  for (const sample of window) {
    if (
      !Number.isFinite(sample.t) ||
      !Number.isFinite(sample.mean) ||
      !Number.isFinite(sample.median) ||
      !Number.isFinite(sample.deviation) ||
      !sample.rgb?.every(Number.isFinite)
    ) {
      return null;
    }
    valid.push(sample);
  }
  if (valid.length < 8) return null;

  const first = valid[0].t;
  for (let i = 1; i < valid.length; i++) {
    if (!Number.isFinite(valid[i].t - valid[i - 1].t) || valid[i].t <= valid[i - 1].t) return null;
  }
  const span = valid[valid.length - 1].t - first;
  if (!Number.isFinite(span) || span < 800) return null;

  const deltas = valid.slice(1).map((sample, i) => sample.t - valid[i].t);
  const typicalDelta = median(deltas);
  if (!Number.isFinite(typicalDelta) || typicalDelta <= 0) return null;
  const gapLimit = Math.max(200, Math.min(500, typicalDelta * 8));

  const segments: Sample[][] = [];
  let segment: Sample[] = [];
  for (let i = 0; i < valid.length; i++) {
    if (segment.length && valid[i].t - segment[segment.length - 1].t > gapLimit) {
      if (segment.length) segments.push(segment);
      segment = [];
    }
    segment.push(valid[i]);
  }
  if (segment.length) segments.push(segment);

  const pulseWidths: number[] = [];
  let totalRisingEdges = 0;
  let totalFallingEdges = 0;
  const intervals: number[] = [];

  for (const current of segments) {
    if (current.length < 8) continue;
    if (current[current.length - 1].t - current[0].t < 500) continue;

    const brightness = current.map((sample) => sample.mean);
    const filtered = medianFilter(brightness);
    const threshold = otsuThreshold(filtered);
    const low = median(filtered.filter((value) => value <= threshold));
    const high = median(filtered.filter((value) => value > threshold));
    if (!Number.isFinite(low) || !Number.isFinite(high) || high - low < 12) continue;

    const midpoint = (low + high) / 2;
    const separation = high - low;
    const lowThreshold = midpoint - separation * 0.15;
    const highThreshold = midpoint + separation * 0.15;

    let state: 0 | 1 = filtered[0] >= midpoint ? 1 : 0;
    let candidate: 0 | 1 = state;
    let candidateCount = 0;
    const localEdges: { state: 0 | 1; t: number }[] = [];

    for (let i = 0; i < filtered.length; i++) {
      const proposed: 0 | 1 = filtered[i] >= highThreshold ? 1 : filtered[i] <= lowThreshold ? 0 : candidate;
      if (proposed !== candidate) {
        candidate = proposed;
        candidateCount = 1;
      } else {
        candidateCount++;
      }
      if (candidateCount >= 2 && candidate !== state) {
        const nextState = candidate;
        const previousIndex = Math.max(0, i - 1);
        const from = filtered[previousIndex];
        const to = filtered[i];
        const crossing = nextState === 1 ? highThreshold : lowThreshold;
        const fraction =
          to !== from ? Math.max(0, Math.min(1, (crossing - from) / (to - from))) : 0.5;
        const edgeTime =
          i > 0
            ? current[previousIndex].t * (1 - fraction) + current[i].t * fraction
            : current[i].t;
        state = candidate;
        localEdges.push({ state: nextState, t: edgeTime });
        candidateCount = 0;
      }
    }

    const localRisingEdges: number[] = [];
    const localFallingEdges: number[] = [];
    let pendingRise: number | null = null;
    for (const edge of localEdges) {
      if (edge.state === 1) {
        localRisingEdges.push(edge.t);
        pendingRise = edge.t;
      } else if (pendingRise !== null) {
        const width = edge.t - pendingRise;
        if (width >= 20) pulseWidths.push(width);
        localFallingEdges.push(edge.t);
        pendingRise = null;
      }
    }
    totalRisingEdges += localRisingEdges.length;
    totalFallingEdges += localFallingEdges.length;
    for (let i = 1; i < localRisingEdges.length; i++) {
      const interval = localRisingEdges[i] - localRisingEdges[i - 1];
      if (interval >= 50 && interval <= 10000) intervals.push(interval);
    }
    for (let i = 1; i < localFallingEdges.length; i++) {
      const interval = localFallingEdges[i] - localFallingEdges[i - 1];
      if (interval >= 50 && interval <= 10000) intervals.push(interval);
    }
  }

  if (totalRisingEdges < 2 && totalFallingEdges < 2) return null;
  if (intervals.length < 1) return null;

  const period = median(intervals);
  const hz = 1000 / period;
  if (!Number.isFinite(hz) || hz < 0.1 || hz > 20) return null;

  const periodMedianDeviation = deviationFromMedian(intervals, period);
  const periodCv = period ? periodMedianDeviation / period : 1;
  const periodMaxDeviation = period
    ? Math.max(...intervals.map((interval) => Math.abs(interval - period))) / period
    : 1;
  if (periodCv > 0.25 || periodMaxDeviation > 0.35) return null;

  const segmentDeltas = segments
    .filter((items) => items.length >= 8)
    .flatMap((items) => items.slice(1).map((sample, i) => sample.t - items[i].t));
  const smallestReliableInterval = median(segmentDeltas);
  if (!Number.isFinite(smallestReliableInterval) || smallestReliableInterval <= 0) return null;
  if (smallestReliableInterval * 2 > period) return null;

  let duty: number | undefined;
  let pulseMs: number | undefined;
  if (pulseWidths.length >= 2) {
    const pulse = median(pulseWidths);
    if (pulse >= 20 && pulse <= period) {
      pulseMs = pulse;
      duty = pulse / period;
      const pulseCv = deviationFromMedian(pulseWidths, pulse) / Math.max(1, pulse);
      const pulseMaxDeviation =
        Math.max(...pulseWidths.map((width) => Math.abs(width - pulse))) / Math.max(1, pulse);
      if (pulseCv > 0.35 || pulseMaxDeviation > 0.35) return null;
    }
  }

  const means = valid.map((sample) => sample.mean).filter(Number.isFinite);
  const deviations = valid.map((sample) => sample.deviation).filter(Number.isFinite);
  const brights = valid.map((sample) => sample.bright).filter(Number.isFinite);
  const rgb = valid.reduce(
    (sum, sample) => [
      sum[0] + (Number.isFinite(sample.rgb[0]) ? sample.rgb[0] : 0),
      sum[1] + (Number.isFinite(sample.rgb[1]) ? sample.rgb[1] : 0),
      sum[2] + (Number.isFinite(sample.rgb[2]) ? sample.rgb[2] : 0),
    ],
    [0, 0, 0],
  );

  const averageMean = median(means) / 255;
  const averageDeviation = median(deviations) / 255;
  const averageBright = median(brights);
  const vector = [
    Math.max(0, Math.min(1, hz / 20)),
    duty ?? 0.5,
    pulseMs === undefined ? 0.5 : Math.max(0, Math.min(1, pulseMs / 2000)),
    Math.max(0, Math.min(1, periodCv)),
    Math.max(0, Math.min(1, averageMean)),
    Math.max(0, Math.min(1, averageDeviation)),
    Math.max(0, Math.min(1, averageBright)),
    Math.max(0, Math.min(1, rgb[0] / valid.length / 255)),
    Math.max(0, Math.min(1, rgb[1] / valid.length / 255)),
    Math.max(0, Math.min(1, rgb[2] / valid.length / 255)),
  ];
  if (!vector.length || !vector.every(Number.isFinite)) return null;

  return {
    vector,
    reliable: true,
    hz,
    duty,
    pulseMs,
  };
}
