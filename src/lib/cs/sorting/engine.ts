import {
  createSeededRng,
  makeChartSeries,
  parseBoundedIntListWithStatus,
  pushBoundedFrame,
  shuffleArray,
  swapIndices,
} from "@/lib/cs/shared";
import type { SimulationStepFrame, SimulationTrace } from "@/types/lab";
import {
  makeSortingFrame,
  runBubbleSort,
  runInsertionSort,
  runMergeSort,
  runQuickSort,
  runSelectionSort,
  type SortCounters,
} from "./algorithms";
import { SORTING_BOUNDS, sortingParamsSchema, type SortingParams } from "./schema";

export function buildSortingInputWithStatus(params: SortingParams): {
  values: number[];
  warning?: string;
} {
  if (params.pattern === "custom") {
    const parsed = parseBoundedIntListWithStatus(params.customArray, {
      minLen: SORTING_BOUNDS.customArray.minLen,
      maxLen: SORTING_BOUNDS.customArray.maxLen,
      minVal: SORTING_BOUNDS.customArray.minVal,
      maxVal: SORTING_BOUNDS.customArray.maxVal,
      fallback: [42, 18, 73, 9, 55, 27, 84, 14, 61, 33],
    });
    return { values: parsed.values, warning: parsed.warning };
  }

  const n = params.size;
  const step = Math.max(3, Math.floor(85 / n));
  const sorted = Array.from({ length: n }, (_, idx) => 8 + idx * step);

  if (params.pattern === "reversed") {
    return { values: [...sorted].reverse() };
  }

  if (params.pattern === "nearly-sorted") {
    const arr = [...sorted];
    if (n >= 4) swapIndices(arr, 1, 2);
    if (n >= 7) swapIndices(arr, n - 3, n - 2);
    return { values: arr };
  }

  if (params.pattern === "duplicates") {
    const pool = [14, 28, 45, 67, 85];
    const rng = createSeededRng(n * 97 + 13);
    return { values: Array.from({ length: n }, () => pool[Math.floor(rng() * pool.length)] ?? 28) };
  }

  return { values: shuffleArray(sorted, n * 131 + 7) };
}

export function buildSortingInput(params: SortingParams): number[] {
  return buildSortingInputWithStatus(params).values;
}

const COMPLEXITY_META: Record<
  SortingParams["algorithm"],
  { label: string; best: string; avg: string; worst: string; space: string }
> = {
  bubble: { label: "Adaptive O(n²)", best: "O(n)", avg: "O(n²)", worst: "O(n²)", space: "O(1)" },
  insertion: { label: "Adaptive O(n²)", best: "O(n)", avg: "O(n²)", worst: "O(n²)", space: "O(1)" },
  selection: {
    label: "Quadratic O(n²)",
    best: "O(n²)",
    avg: "O(n²)",
    worst: "O(n²)",
    space: "O(1)",
  },
  merge: {
    label: "Divide & Conquer O(n log n)",
    best: "O(n log n)",
    avg: "O(n log n)",
    worst: "O(n log n)",
    space: "O(n)",
  },
  quick: {
    label: "Partition O(n log n) avg / O(n²) worst",
    best: "O(n log n)",
    avg: "O(n log n)",
    worst: "O(n²)",
    space: "O(log n)",
  },
};

const SORTING_ALGO_LABELS: Record<SortingParams["algorithm"], string> = {
  bubble: "Bubble Sort",
  insertion: "Insertion Sort",
  selection: "Selection Sort",
  merge: "Merge Sort",
  quick: "Quick Sort",
};

/**
 * Runs a completely deterministic sorting trace and emits bounded step frames + complexity telemetry.
 */
export function runSortingSimulation(rawParams: unknown): SimulationTrace {
  const params = sortingParamsSchema.parse(rawParams ?? {});
  const built = buildSortingInputWithStatus(params);
  const working = [...built.values];
  const counters: SortCounters = { comparisons: 0, writes: 0, accesses: 0 };
  const frames: SimulationStepFrame[] = [];

  pushBoundedFrame(
    frames,
    makeSortingFrame(
      "Initial State",
      `Loaded ${working.length} values (${params.pattern}) for ${SORTING_ALGO_LABELS[params.algorithm]}: [${working.join(", ")}].`,
      working,
      counters,
      {},
      `n = ${working.length}`,
    ),
  );

  if (params.algorithm === "bubble") {
    runBubbleSort(working, frames, counters);
  } else if (params.algorithm === "insertion") {
    runInsertionSort(working, frames, counters);
  } else if (params.algorithm === "selection") {
    runSelectionSort(working, frames, counters);
  } else if (params.algorithm === "merge") {
    runMergeSort(working, frames, counters);
  } else {
    runQuickSort(working, params.pivotRule, frames, counters);
  }

  const allSorted = Array.from({ length: working.length }, (_, idx) => idx);
  pushBoundedFrame(
    frames,
    makeSortingFrame(
      "Completed",
      `Sorted ${working.length} items in ${counters.comparisons} comparisons and ${counters.writes} writes.`,
      working,
      counters,
      { sortedIndices: allSorted },
      `comparisons=${counters.comparisons}, writes=${counters.writes}`,
    ),
  );

  const n = working.length;
  const meta = COMPLEXITY_META[params.algorithm];
  const nSquared = Math.round((n * (n - 1)) / 2);
  const nLogN = Math.max(1, Math.round(n * Math.log2(n)));

  const insights: string[] = [];
  if (
    (params.algorithm === "insertion" || params.algorithm === "bubble") &&
    params.pattern === "nearly-sorted"
  ) {
    insights.push(
      `Adaptive speedup: ${params.algorithm} finished in only ${counters.comparisons} comparisons on a nearly-sorted input (far below n²/2 = ${nSquared}).`,
    );
  }
  if (
    params.algorithm === "quick" &&
    params.pivotRule !== "median-of-three" &&
    params.pattern === "reversed"
  ) {
    insights.push(
      `Pivot degradation detected: ${params.pivotRule} pivot on reverse-sorted input forced unbalanced partitions (${counters.comparisons} comparisons vs ~${nLogN} for n log₂ n). Try Median-of-Three!`,
    );
  }
  if (params.algorithm === "selection") {
    insights.push(
      `Selection Sort always performs ${counters.comparisons} comparisons regardless of order, yet only ${counters.writes} array writes — useful when memory writes are expensive.`,
    );
  }
  if (insights.length === 0) {
    insights.push(
      `Executed ${counters.comparisons} comparisons and ${counters.writes} writes on n=${n} items (n log₂ n ≈ ${nLogN}, n(n-1)/2 = ${nSquared}).`,
    );
  }

  const comparisonCurve = frames.map((frame) => ({
    x: frame.stepIndex,
    y: Number(frame.metrics.comparisons ?? 0),
  }));
  const writesCurve = frames.map((frame) => ({
    x: frame.stepIndex,
    y: Number(frame.metrics.writes ?? 0),
  }));

  return {
    slug: "sorting",
    title: "Sorting Algorithms & Complexity",
    params,
    inputWarning: built.warning,
    frames,
    summaryMetrics: [
      {
        key: "comparisons",
        label: "Comparisons",
        value: counters.comparisons,
        tone: "primary",
        description: "Pairwise value comparisons performed",
      },
      {
        key: "writes",
        label: "Array Writes",
        value: counters.writes,
        tone: "warning",
        description: "Element assignments/swaps written into the array",
      },
      {
        key: "accesses",
        label: "Memory Accesses",
        value: counters.accesses,
        tone: "default",
        description: "Total reads + writes across array indices",
      },
      {
        key: "n",
        label: "Input Size (n)",
        value: n,
        unit: "items",
        tone: "success",
        description: "Number of elements sorted",
      },
    ],
    complexitySummary: {
      actualOps: counters.comparisons,
      primaryMetricLabel: "Comparisons",
      theoreticalLabel: meta.label,
      bestCase: meta.best,
      averageCase: meta.avg,
      worstCase: meta.worst,
      spaceComplexity: meta.space,
    },
    chartTitle: "Cumulative Operations Across Execution Steps",
    chartXLabel: "Step",
    chartYLabel: "Operations",
    chartSeries: [
      makeChartSeries("comparisons", "Comparisons", "#1d4ed8", comparisonCurve),
      makeChartSeries("writes", "Array Writes", "#b45309", writesCurve, "5 4"),
    ],
    finalOutcomeSummary: `${params.algorithm.toUpperCase()} sorted ${n} elements (${params.pattern}) using ${counters.comparisons} comparisons and ${counters.writes} writes.`,
    insights,
    tableColumns: ["Step", "Phase", "Comparisons", "Writes", "Narration"],
    tableRows: frames.map((f) => [
      f.stepIndex,
      f.phaseLabel,
      Number(f.metrics.comparisons ?? 0),
      Number(f.metrics.writes ?? 0),
      f.narration,
    ]),
  };
}
