import type { ChartSeries, SimulationStepFrame } from "@/types/lab";

/** Maximum discrete step frames emitted by any simulation to keep playback and memory bounded. */
export const MAX_TRACE_FRAMES = 500;

/**
 * Deterministic 32-bit PRNG (Mulberry32) so simulations are 100% reproducible across server and client.
 */
export function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Safe element lookup returning `fallback` instead of relying on unsafe non-null assertions.
 */
export function atOr<T>(arr: readonly T[], index: number, fallback: T): T {
  const value = arr[index];
  return value === undefined ? fallback : value;
}

/**
 * Safe two-element array swap without non-null assertions.
 */
export function swapIndices(arr: number[], i: number, j: number): void {
  if (i === j) return;
  const a = arr[i];
  const b = arr[j];
  if (a === undefined || b === undefined) return;
  arr[i] = b;
  arr[j] = a;
}

/**
 * Deterministic Fisher-Yates shuffle shared across sorting and tree workloads.
 */
export function shuffleArray(values: readonly number[], seed: number): number[] {
  const result = [...values];
  const rng = createSeededRng(seed);
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    swapIndices(result, i, j);
  }
  return result;
}

export interface ParsedIntListResult {
  values: number[];
  usedFallback: boolean;
  warning?: string;
}

/**
 * Parses a comma-separated integer list string cleanly with explicit validation feedback.
 */
export function parseBoundedIntListWithStatus(
  raw: string,
  options: { minLen: number; maxLen: number; minVal: number; maxVal: number; fallback: number[] },
): ParsedIntListResult {
  const tokens = raw
    .split(/[\s,;]+/)
    .map((part) => part.trim())
    .filter((part) => part.length > 0);

  const valid: number[] = [];
  let rejectedCount = 0;

  for (const token of tokens) {
    const num = Number(token);
    if (Number.isInteger(num) && num >= options.minVal && num <= options.maxVal) {
      valid.push(num);
    } else {
      rejectedCount += 1;
    }
  }

  if (valid.length < options.minLen) {
    return {
      values: [...options.fallback],
      usedFallback: true,
      warning: `Enter at least ${options.minLen} integers between ${options.minVal} and ${options.maxVal} (using fallback list).`,
    };
  }

  if (valid.length > options.maxLen || rejectedCount > 0) {
    return {
      values: valid.slice(0, options.maxLen),
      usedFallback: false,
      warning: `Ignored out-of-range tokens or trimmed list to ${options.maxLen} items (${options.minVal}–${options.maxVal}).`,
    };
  }

  return { values: valid, usedFallback: false };
}

/**
 * Convenience wrapper returning the parsed integer list directly.
 */
export function parseBoundedIntList(
  raw: string,
  options: { minLen: number; maxLen: number; minVal: number; maxVal: number; fallback: number[] },
): number[] {
  return parseBoundedIntListWithStatus(raw, options).values;
}

/**
 * Clamps frame emission cleanly so worst-case inputs cannot exhaust memory.
 */
export function pushBoundedFrame(
  frames: SimulationStepFrame[],
  frame: Omit<SimulationStepFrame, "stepIndex">,
): void {
  if (frames.length >= MAX_TRACE_FRAMES) {
    return;
  }
  frames.push({
    ...frame,
    stepIndex: frames.length,
  });
}

/**
 * Skips constructing heavy frame snapshots once MAX_TRACE_FRAMES has been reached.
 */
export function pushLazyBoundedFrame(
  frames: SimulationStepFrame[],
  buildFrame: () => Omit<SimulationStepFrame, "stepIndex">,
): void {
  if (frames.length >= MAX_TRACE_FRAMES) {
    return;
  }
  frames.push({
    ...buildFrame(),
    stepIndex: frames.length,
  });
}

/**
 * Downsamples chart points uniformly while always preserving first and last steps.
 */
export function downsampleSeriesPoints(
  points: Array<{ x: number; y: number }>,
  maxPoints = 120,
): Array<{ x: number; y: number }> {
  if (points.length <= maxPoints) {
    return points;
  }
  const sampled: Array<{ x: number; y: number }> = [];
  const step = (points.length - 1) / (maxPoints - 1);
  for (let i = 0; i < maxPoints; i++) {
    const idx = Math.min(points.length - 1, Math.round(i * step));
    const pt = points[idx];
    if (pt) {
      sampled.push(pt);
    }
  }
  return sampled;
}

/**
 * Helper to create a properly typed ChartSeries with uniform downsampling.
 */
export function makeChartSeries(
  id: string,
  label: string,
  color: string,
  points: Array<{ x: number; y: number }>,
  strokeDasharray?: string,
): ChartSeries {
  return {
    id,
    label,
    color,
    strokeDasharray,
    points: downsampleSeriesPoints(points),
  };
}
