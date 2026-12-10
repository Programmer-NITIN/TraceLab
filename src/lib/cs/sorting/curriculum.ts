import type { LabCurriculum, LabPreset, TypedLabDefinition } from "@/types/lab";
import { runSortingSimulation } from "./engine";
import {
  SORTING_DEFAULTS,
  SORTING_PARAMETER_SPECS,
  sortingParamsSchema,
  type SortingParams,
} from "./schema";

export const SORTING_PRESETS: LabPreset[] = [
  {
    id: "insertion-nearly-sorted",
    label: "Adaptive Insertion (Nearly Sorted)",
    description: "Watch O(n²) Insertion Sort run almost linearly in O(n) on nearly sorted data.",
    params: { ...SORTING_DEFAULTS, algorithm: "insertion", size: 12, pattern: "nearly-sorted" },
  },
  {
    id: "quick-worst-case",
    label: "Quick Sort Pivot Trap (Reversed)",
    description: "Last-element Lomuto pivot on reverse-sorted data degrades Quick Sort to O(n²).",
    params: {
      ...SORTING_DEFAULTS,
      algorithm: "quick",
      size: 12,
      pattern: "reversed",
      pivotRule: "last",
    },
  },
  {
    id: "quick-median3-fix",
    label: "Quick Sort Fixed (Median-of-3)",
    description: "Same reversed input, saved from quadratic collapse by Median-of-Three pivoting.",
    params: {
      ...SORTING_DEFAULTS,
      algorithm: "quick",
      size: 12,
      pattern: "reversed",
      pivotRule: "median-of-three",
    },
  },
];

export const SORTING_CURRICULUM: LabCurriculum = {
  goal: "Discover why Big-O worst-case labels alone mislead developers — input order, adaptiveness, and pivot choice radically alter comparisons and memory writes.",
  misconceptions: [
    "Students often think O(n log n) Quick Sort always beats O(n²) Insertion Sort — on small or nearly-sorted arrays, Insertion Sort does far less work.",
    "Students confuse comparisons with array writes: Selection Sort always makes n(n-1)/2 comparisons, yet performs at most n-1 swaps.",
  ],
  invariants: [
    "Insertion Sort maintains a sorted prefix [0..i-1] at every outer iteration.",
    "Merge Sort splits recursively in half and merges in Θ(n) extra writes regardless of input order.",
    "Quick Sort places each chosen pivot in its exact final sorted index after partitioning.",
  ],
  realWorldApplication:
    "Python's Timsort and Rust/C++ hybrid introsort combine Insertion Sort for small/nearly-sorted runs with Merge/Quick/Heap sort to avoid worst-case inputs.",
  guidedSteps: [
    {
      id: "sort-step-1",
      title: "Test Insertion Sort on Nearly Sorted Data",
      instruction:
        "Select Insertion Sort, Size = 12, and Input Distribution = Nearly Sorted, then run to completion.",
      observationPrompt: "Notice how few shifts occur once adjacent pairs are mostly in order.",
    },
    {
      id: "sort-step-2",
      title: "Trigger Quick Sort's O(n²) Pivot Collapse",
      instruction:
        "Switch to Quick Sort with Last Element pivot and Reverse Sorted distribution (n = 12).",
      observationPrompt:
        "Watch every pivot land at an extreme boundary instead of splitting in half.",
    },
    {
      id: "sort-step-3",
      title: "Rescue Quick Sort with Median-of-Three",
      instruction: "Keep Quick Sort + Reverse Sorted, then change Pivot Rule to Median of Three.",
      observationPrompt:
        "Inspect the Why Result Changed panel to see how much comparisons dropped.",
    },
  ],
  explorationQuestions: [
    {
      id: "sort-q-1",
      question:
        "Why does Bubble Sort (Early Exit) outperform Selection Sort on an already-sorted or nearly-sorted array?",
      hint: "Think about what Selection Sort checks even when the array is already sorted.",
      modelAnswer:
        "Early-exit Bubble Sort stops after one swap-free pass (O(n)), whereas Selection Sort blindly scans the entire unsorted suffix every pass, forcing n(n-1)/2 comparisons every time.",
    },
    {
      id: "sort-q-2",
      question: "When would Selection Sort be preferred over Merge Sort despite worse Big-O time?",
      hint: "Compare the Array Writes counter between Selection Sort and Merge Sort.",
      modelAnswer:
        "On flash/EEPROM memory where writes wear hardware or cost far more than reads, Selection Sort makes at most n-1 swaps while Merge Sort writes every element on every merge level.",
    },
  ],
  prediction: {
    prompt:
      "For your currently selected configuration, how many total comparisons will the simulation require?",
    options: [
      { id: "low", label: "25 or fewer comparisons (near-linear / small input)" },
      { id: "medium", label: "26 to 60 comparisons (typical O(n log n) / mid range)" },
      { id: "high", label: "More than 60 comparisons (quadratic growth / large array)" },
    ],
    evaluateActual: (trace) => {
      const comps = Number(trace.summaryMetrics.find((m) => m.key === "comparisons")?.value ?? 0);
      const bucket = comps <= 25 ? "low" : comps <= 60 ? "medium" : "high";
      return {
        correctOptionId: bucket,
        explanation: `This run executed ${comps} comparisons (${trace.finalOutcomeSummary}).`,
      };
    },
  },
  quiz: [
    {
      id: "sort-quiz-1",
      question:
        "Which sorting algorithm adapts naturally to run in O(n) comparisons on a nearly-sorted array?",
      options: ["Selection Sort", "Insertion Sort", "Merge Sort", "Unmodified Lomuto Quick Sort"],
      correctIndex: 1,
      hints: [
        "Recall which algorithm stops its inner loop as soon as it sees an element smaller than or equal to the key.",
        "Merge Sort and Selection Sort always scan fixed partitions regardless of order.",
        "Insertion Sort breaks immediately when arr[j] <= key, requiring ~1 comparison per item on sorted data.",
      ],
      explanation:
        "Insertion Sort checks each new item backward against the sorted prefix and stops immediately once in order, giving O(n) best-case performance.",
    },
    {
      id: "sort-quiz-2",
      question:
        "Why can Quick Sort with a fixed last-element pivot degrade to O(n²) on sorted or reversed inputs?",
      options: [
        "It allocates O(n²) auxiliary arrays",
        "Every partition splits into size 0 and size n-1 instead of two halves",
        "It repeats comparisons on already-sorted indices twice",
        "Recursion cannot terminate on equal numbers",
      ],
      correctIndex: 1,
      hints: [
        "Think about the size of the left and right subarrays when the pivot is always the minimum or maximum.",
        "When a pivot splits n elements into (n-1) and 0, recursion depth becomes n instead of log₂ n.",
        "Each of the n partition levels still scans O(n) items, producing n(n-1)/2 comparisons.",
      ],
      explanation:
        "Picking an extreme value as pivot creates maximally skewed partitions of size n-1 and 0, causing O(n) recursion depth and O(n²) total work.",
    },
    {
      id: "sort-quiz-3",
      question:
        "Which algorithm guarantees O(n log n) worst-case comparisons across ALL input orders?",
      options: ["Bubble Sort", "Insertion Sort", "Merge Sort", "Quick Sort (first pivot)"],
      correctIndex: 2,
      hints: [
        "Look for a divide-and-conquer algorithm whose split point depends only on array indices, not element values.",
        "Quick Sort's split depends on pivot values, so bad pivots skew it.",
        "Merge Sort always splits cleanly at mid = (left + right) / 2, guaranteeing log₂ n levels.",
      ],
      explanation:
        "Merge Sort always divides arrays at the exact midpoint index regardless of values, guaranteeing Θ(n log n) worst-case time.",
    },
  ],
  challenge: {
    id: "sort-challenge-1",
    title: "Beat the Quadratic Ceiling on Reversed Data",
    goal: "Sort a Reverse Sorted array of at least 14 items using 55 or fewer comparisons.",
    hints: [
      "Insertion Sort and Selection Sort hit worst-case O(n²) on reverse-sorted arrays (~91+ comparisons for n=14).",
      "Try an O(n log n) algorithm or fix Quick Sort's pivot choice.",
      "Select Merge Sort (or Quick Sort with Median-of-Three pivot) with size >= 14 and Reverse Sorted pattern.",
    ],
    evaluate: (trace) => {
      const n = Number(trace.params.size ?? 0);
      const pattern = String(trace.params.pattern ?? "");
      const comps = Number(trace.summaryMetrics.find((m) => m.key === "comparisons")?.value ?? 999);
      const passed = pattern === "reversed" && n >= 14 && comps <= 55;
      return {
        passed,
        metricObserved: `${comps} comparisons (n=${n}, ${pattern})`,
        feedback: passed
          ? `Challenge solved! You sorted ${n} reversed elements in ${comps} comparisons (≤ 55) by avoiding quadratic worst-case behavior.`
          : `Need Reverse Sorted input with n ≥ 14 and ≤ 55 comparisons (currently: ${pattern}, n=${n}, ${comps} comparisons).`,
      };
    },
  },
};

export const SORTING_LAB: TypedLabDefinition<SortingParams> = {
  slug: "sorting",
  title: "Sorting Algorithms & Complexity",
  shortTitle: "Sorting",
  subtitle: "Watch how input order, adaptiveness, and pivot rules reshape comparisons and writes.",
  topic: "Algorithms & Complexity",
  subjectArea: "Algorithms",
  difficulty: "Beginner",
  estimatedMinutes: 10,
  keyFormulaOrInvariant: "Best O(n) vs. Average O(n log n) vs. Worst O(n²)",
  tags: ["Sorting", "Big-O", "Pivot", "Adaptive"],
  schema: sortingParamsSchema,
  parameters: SORTING_PARAMETER_SPECS,
  defaultParams: SORTING_DEFAULTS,
  presets: SORTING_PRESETS,
  runSimulation: (p) => runSortingSimulation(p),
  curriculum: SORTING_CURRICULUM,
};
