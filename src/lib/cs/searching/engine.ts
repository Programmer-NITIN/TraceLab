import {
  atOr,
  makeChartSeries,
  parseBoundedIntListWithStatus,
  pushBoundedFrame,
} from "@/lib/cs/shared";
import type { SearchingFrameState, SimulationStepFrame, SimulationTrace } from "@/types/lab";
import { SEARCHING_BOUNDS, searchingParamsSchema, type SearchingParams } from "./schema";

export function buildSearchArrayWithStatus(params: SearchingParams): {
  values: number[];
  warning?: string;
} {
  if (params.distribution === "custom") {
    const parsed = parseBoundedIntListWithStatus(params.customArray, {
      minLen: SEARCHING_BOUNDS.customArray.minLen,
      maxLen: SEARCHING_BOUNDS.customArray.maxLen,
      minVal: SEARCHING_BOUNDS.customArray.minVal,
      maxVal: SEARCHING_BOUNDS.customArray.maxVal,
      fallback: [5, 12, 18, 24, 31, 42, 56, 73, 88, 95],
    });
    const sorted = [...parsed.values].sort((a, b) => a - b);
    const wasUnsorted = parsed.values.some((v, idx) => v !== sorted[idx]);
    const warning =
      parsed.warning ??
      (wasUnsorted
        ? "Custom array was automatically sorted ascending so binary/interpolation invariants hold."
        : undefined);
    return { values: sorted, warning };
  }

  const n = params.size;
  if (params.distribution === "uniform") {
    return { values: Array.from({ length: n }, (_, i) => (i + 1) * 6) };
  }
  if (params.distribution === "skewed") {
    return {
      values: Array.from({ length: n }, (_, i) =>
        i === n - 1 ? 4500 : Math.min(4400, Math.round(2 + Math.pow(1.42, i))),
      ),
    };
  }
  return { values: Array.from({ length: n }, (_, i) => Math.floor(i / 3) * 15 + 10) };
}

export function buildSearchArray(params: SearchingParams): number[] {
  return buildSearchArrayWithStatus(params).values;
}

export function resolveSearchTarget(arr: number[], params: SearchingParams): number {
  if (params.targetMode === "custom") {
    return params.customTarget;
  }
  if (params.targetMode === "middle") {
    return atOr(arr, Math.floor(arr.length / 2), 10);
  }
  if (params.targetMode === "boundary-high") {
    return atOr(arr, Math.max(0, arr.length - 2), 10);
  }
  const midVal = atOr(arr, Math.floor(arr.length / 2), 20);
  let candidate = midVal + 1;
  const present = new Set(arr);
  while (present.has(candidate)) {
    candidate += 1;
  }
  return candidate;
}

function makeSearchFrame(
  phaseLabel: string,
  narration: string,
  state: Omit<SearchingFrameState, "kind">,
  formulaBadge?: string,
): Omit<SimulationStepFrame, "stepIndex"> {
  return {
    phaseLabel,
    narration,
    formulaBadge,
    metrics: {
      probes: state.probes,
      windowSize: Math.max(0, state.high - state.low + 1),
    },
    visualState: {
      kind: "searching",
      ...state,
    },
  };
}

export function runSearchingSimulation(rawParams: unknown): SimulationTrace {
  const params = searchingParamsSchema.parse(rawParams ?? {});
  const built = buildSearchArrayWithStatus(params);
  const arr = built.values;
  const target = resolveSearchTarget(arr, params);
  const frames: SimulationStepFrame[] = [];
  const n = arr.length;

  let low = 0;
  let high = n - 1;
  let probes = 0;
  let foundIndex: number | null = null;
  const eliminated = new Set<number>();

  pushBoundedFrame(
    frames,
    makeSearchFrame(
      "Initialize",
      `Searching for target ${target} across ${n} sorted values (${params.distribution}) using ${params.algorithm} search.`,
      {
        array: arr,
        target,
        low,
        high,
        probe: null,
        eliminated: [],
        foundIndex: null,
        probes: 0,
        isSorted: true,
      },
      `window = [0..${n - 1}]`,
    ),
  );

  if (params.algorithm === "linear") {
    for (let i = 0; i < n; i++) {
      probes += 1;
      const val = atOr(arr, i, 0);
      pushBoundedFrame(
        frames,
        makeSearchFrame(
          "Probe",
          `Probe #${probes}: inspect index ${i} (${val}) against target ${target}.`,
          {
            array: arr,
            target,
            low: i,
            high: n - 1,
            probe: i,
            eliminated: [...eliminated],
            foundIndex: val === target ? i : null,
            probes,
            isSorted: true,
          },
          `arr[${i}] (${val}) === ${target} ?`,
        ),
      );
      if (val === target) {
        foundIndex = i;
        break;
      }
      eliminated.add(i);
    }
  } else {
    while (low <= high) {
      let probeIdx: number;
      let formula: string;
      if (params.algorithm === "binary") {
        probeIdx = Math.floor((low + high) / 2);
        formula = `mid = ⌊(${low} + ${high}) / 2⌋ = ${probeIdx}`;
      } else {
        const lowVal = atOr(arr, low, 0);
        const highVal = atOr(arr, high, 0);
        if (target < lowVal || target > highVal) {
          pushBoundedFrame(
            frames,
            makeSearchFrame(
              "Out of Bounds",
              `Target ${target} is outside [${lowVal}..${highVal}] — Interpolation Search exits immediately.`,
              {
                array: arr,
                target,
                low,
                high,
                probe: null,
                eliminated: Array.from({ length: n }, (_, k) => k),
                foundIndex: null,
                probes,
                isSorted: true,
              },
              `${target} ∉ [${lowVal}..${highVal}]`,
            ),
          );
          break;
        }
        if (highVal === lowVal) {
          probeIdx = low;
          formula = `arr[low] === arr[high] → pos = ${low}`;
        } else {
          const ratio = (target - lowVal) / (highVal - lowVal);
          probeIdx = Math.max(low, Math.min(high, low + Math.floor(ratio * (high - low))));
          formula = `ratio = (${target}-${lowVal})/(${highVal}-${lowVal}) = ${ratio.toFixed(2)} → pos = ${probeIdx}`;
        }
      }

      probes += 1;
      const probeVal = atOr(arr, probeIdx, 0);
      pushBoundedFrame(
        frames,
        makeSearchFrame(
          params.algorithm === "binary" ? "Midpoint Probe" : "Interpolated Probe",
          `Probe #${probes}: window [${low}..${high}] (${high - low + 1} items) → checking index ${probeIdx} (value ${probeVal}).`,
          {
            array: arr,
            target,
            low,
            high,
            probe: probeIdx,
            eliminated: [...eliminated],
            foundIndex: probeVal === target ? probeIdx : null,
            probes,
            isSorted: true,
          },
          formula,
        ),
      );

      if (probeVal === target) {
        foundIndex = probeIdx;
        break;
      }

      if (probeVal < target) {
        for (let k = low; k <= probeIdx; k++) eliminated.add(k);
        low = probeIdx + 1;
      } else {
        for (let k = probeIdx; k <= high; k++) eliminated.add(k);
        high = probeIdx - 1;
      }
    }
  }

  pushBoundedFrame(
    frames,
    makeSearchFrame(
      foundIndex !== null ? "Target Found" : "Not Found",
      foundIndex !== null
        ? `Found ${target} at index ${foundIndex} after ${probes} probe${probes === 1 ? "" : "s"}.`
        : `Exhausted search space after ${probes} probe${probes === 1 ? "" : "s"} — ${target} is absent.`,
      {
        array: arr,
        target,
        low,
        high,
        probe: foundIndex,
        eliminated: foundIndex !== null ? [...eliminated] : Array.from({ length: n }, (_, k) => k),
        foundIndex,
        probes,
        isSorted: true,
      },
      foundIndex !== null ? `found @ index ${foundIndex}` : `low (${low}) > high (${high})`,
    ),
  );

  const binaryTheoretical = Math.ceil(Math.log2(n + 1));
  const insights: string[] = [];
  if (params.algorithm === "interpolation" && params.distribution === "skewed") {
    insights.push(
      `Skewed distribution trap: Interpolation assumed uniform spacing, so the huge tail value caused ${probes} probes (Binary Search needs at most ${binaryTheoretical}!).`,
    );
  } else if (params.algorithm === "interpolation" && params.distribution === "uniform") {
    insights.push(
      `Uniform distribution win: Interpolation estimated the target's exact position in ${probes} probe(s) by leveraging linear value spacing.`,
    );
  } else if (params.algorithm === "binary") {
    insights.push(
      `Binary Search eliminated ~50% of candidates per probe, completing in ${probes} probes (theoretical max ⌈log₂(n+1)⌉ = ${binaryTheoretical}).`,
    );
  } else {
    insights.push(
      `Linear Search inspected ${probes}/${n} elements sequentially. Unlike Binary/Interpolation Search, it works even on unsorted arrays.`,
    );
  }

  const probeSeries = frames.map((f) => ({ x: f.stepIndex, y: Number(f.metrics.probes ?? 0) }));
  const windowSeries = frames.map((f) => ({
    x: f.stepIndex,
    y: Number(f.metrics.windowSize ?? 0),
  }));

  const algoMeta = {
    linear: { label: "Linear Scan O(n)", best: "O(1)", avg: "O(n)", worst: "O(n)", space: "O(1)" },
    binary: {
      label: "Logarithmic O(log n)",
      best: "O(1)",
      avg: "O(log n)",
      worst: "O(log n)",
      space: "O(1)",
    },
    interpolation: {
      label: "O(log log n) uniform / O(n) skewed",
      best: "O(1)",
      avg: "O(log log n)",
      worst: "O(n)",
      space: "O(1)",
    },
  }[params.algorithm];

  return {
    slug: "searching",
    title: "Search Strategies & Distribution Effects",
    params,
    inputWarning: built.warning,
    frames,
    summaryMetrics: [
      {
        key: "probes",
        label: "Probes Used",
        value: probes,
        tone: "primary",
        description: "Array elements inspected before terminating",
      },
      {
        key: "foundIndex",
        label: "Match Index",
        value: foundIndex !== null ? foundIndex : "Not Found",
        tone: foundIndex !== null ? "success" : "warning",
        description: "Index where target value matched",
      },
      {
        key: "theoreticalMax",
        label: "Binary Bound ⌈log₂(n+1)⌉",
        value: binaryTheoretical,
        tone: "default",
        description: "Worst-case probes for Binary Search on this size",
      },
      {
        key: "target",
        label: "Target Key",
        value: target,
        tone: "default",
        description: "Searched integer value",
      },
    ],
    complexitySummary: {
      actualOps: probes,
      primaryMetricLabel: "Probes",
      theoreticalLabel: algoMeta.label,
      bestCase: algoMeta.best,
      averageCase: algoMeta.avg,
      worstCase: algoMeta.worst,
      spaceComplexity: algoMeta.space,
    },
    chartTitle: "Remaining Search Window vs. Cumulative Probes",
    chartXLabel: "Step",
    chartYLabel: "Count",
    chartSeries: [
      makeChartSeries("window", "Remaining Window Size", "#1d4ed8", windowSeries),
      makeChartSeries("probes", "Cumulative Probes", "#0f766e", probeSeries, "5 4"),
    ],
    finalOutcomeSummary:
      foundIndex !== null
        ? `${params.algorithm.toUpperCase()} found ${target} at index ${foundIndex} in ${probes} probe(s).`
        : `${params.algorithm.toUpperCase()} proved ${target} is absent after ${probes} probe(s).`,
    insights,
    tableColumns: ["Step", "Phase", "Probes", "Remaining Window", "Narration"],
    tableRows: frames.map((f) => [
      f.stepIndex,
      f.phaseLabel,
      Number(f.metrics.probes ?? 0),
      Number(f.metrics.windowSize ?? 0),
      f.narration,
    ]),
  };
}
