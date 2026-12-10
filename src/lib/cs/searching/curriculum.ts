import type { LabCurriculum, LabPreset, TypedLabDefinition } from "@/types/lab";
import { runSearchingSimulation } from "./engine";
import {
  SEARCHING_DEFAULTS,
  SEARCHING_PARAMETER_SPECS,
  searchingParamsSchema,
  type SearchingParams,
} from "./schema";

export const SEARCHING_PRESETS: LabPreset[] = [
  {
    id: "binary-boundary",
    label: "Binary Search (Right Boundary)",
    description: "Halves a 15-item array in at most 4 probes even near the far end.",
    params: {
      ...SEARCHING_DEFAULTS,
      algorithm: "binary",
      size: 15,
      distribution: "uniform",
      targetMode: "boundary-high",
    },
  },
  {
    id: "interp-uniform-win",
    label: "Interpolation on Uniform Data",
    description: "Value interpolation lands near the target in 1–2 probes when spacing is linear.",
    params: {
      ...SEARCHING_DEFAULTS,
      algorithm: "interpolation",
      size: 25,
      distribution: "uniform",
      targetMode: "boundary-high",
    },
  },
  {
    id: "interp-skewed-trap",
    label: "Interpolation Skewed Trap",
    description:
      "Exponentially skewed tail tricks Interpolation Search into many sequential-like probes.",
    params: {
      ...SEARCHING_DEFAULTS,
      algorithm: "interpolation",
      size: 25,
      distribution: "skewed",
      targetMode: "middle",
    },
  },
];

export const SEARCHING_CURRICULUM: LabCurriculum = {
  goal: "Understand how Binary Search achieves logarithmic O(log n) bounds and why Interpolation Search depends heavily on uniform value distribution.",
  misconceptions: [
    "Students memorize 'Interpolation is O(log log n), better than Binary Search' without checking the uniform-distribution assumption.",
    "Students forget that Binary Search cannot inspect unsorted data without paying an upfront O(n log n) sort cost.",
  ],
  invariants: [
    "Binary Search preserves the invariant that if target exists, it must lie inside [low .. high].",
    "Every failed Binary Search probe removes at least half of [low .. high].",
    "Linear Search makes no order assumptions, making it safe for unsorted streams.",
  ],
  realWorldApplication:
    "Database B-Tree index lookups use binary search across sorted page keys; compressed inverted indexes sometimes apply interpolation only when posting gaps are uniform.",
  guidedSteps: [
    {
      id: "search-step-1",
      title: "Compare Linear vs. Binary on Boundary High",
      instruction:
        "Set n = 25, Uniform, Target = Near Right Boundary. Run Linear Search, then switch to Binary Search.",
      observationPrompt:
        "Observe how Linear checks ~24 slots while Binary skips straight over half the tape each step.",
    },
    {
      id: "search-step-2",
      title: "Test Interpolation on Uniform Spacing",
      instruction:
        "Keep n = 25, Uniform, Target = Near Right Boundary, and switch Strategy to Interpolation Search.",
      observationPrompt: "Notice Interpolation estimates the exact proportional index immediately.",
    },
    {
      id: "search-step-3",
      title: "Break Interpolation with Skewed Distribution",
      instruction:
        "Switch Value Distribution to Exponentially Skewed while keeping Interpolation Search (Middle target).",
      observationPrompt:
        "See how a single huge outlier at the tail compresses every formula estimate leftward!",
    },
  ],
  explorationQuestions: [
    {
      id: "search-q-1",
      question:
        "Why does Binary Search take the SAME number of maximum probes (⌈log₂(n+1)⌉) even on wildly skewed sorted numbers?",
      hint: "Look at how Binary Search computes mid: does it use arr[low] or arr[high]?",
      modelAnswer:
        "Binary Search calculates mid = floor((low + high) / 2) using indices only, ignoring numeric magnitudes, so skewness cannot fool it.",
    },
    {
      id: "search-q-2",
      question: "What happens if target is NOT present in the array?",
      hint: "Try Target Key Preset = Missing Key and inspect the final step.",
      modelAnswer:
        "The search window shrinks until low > high, proving absence in O(log n) probes for Binary Search without scanning the whole array.",
    },
  ],
  prediction: {
    prompt:
      "How many probes will your current search setup need before finding (or ruling out) the target?",
    options: [
      { id: "fast", label: "1 to 3 probes" },
      { id: "log", label: "4 to 6 probes" },
      { id: "many", label: "7 or more probes" },
    ],
    evaluateActual: (trace) => {
      const probes = Number(trace.summaryMetrics.find((m) => m.key === "probes")?.value ?? 0);
      const bucket = probes <= 3 ? "fast" : probes <= 6 ? "log" : "many";
      return {
        correctOptionId: bucket,
        explanation: `The search terminated after ${probes} probe(s) (${trace.finalOutcomeSummary}).`,
      };
    },
  },
  quiz: [
    {
      id: "search-quiz-1",
      question:
        "For n = 31 sorted items, what is the maximum number of probes Binary Search can ever take?",
      options: ["31", "16", "5", "2"],
      correctIndex: 2,
      hints: [
        "Binary Search halves the search space each probe.",
        "Calculate ⌈log₂(31 + 1)⌉ = log₂(32).",
        "2⁵ = 32, so at most 5 probes are needed.",
      ],
      explanation:
        "With 31 items, log₂(32) = 5 probes suffice in the worst case (even when the target is missing).",
    },
    {
      id: "search-quiz-2",
      question: "Why did Interpolation Search degrade on the Exponentially Skewed array?",
      options: [
        "It forgot to sort the array",
        "An extreme tail value skewed the linear value ratio (target - low)/(high - low) close to 0",
        "It always checks from right to left",
        "Duplicate keys prevent division",
      ],
      correctIndex: 1,
      hints: [
        "Look at the numerator and denominator of the interpolation fraction when arr[high] = 4500.",
        "Because 4500 is huge compared to earlier numbers, almost every target has a tiny ratio near 0.",
        "That forces pos ≈ low repeatedly, stepping almost one index at a time like Linear Search!",
      ],
      explanation:
        "Interpolation assumes values grow linearly with index. A massive outlier at arr[high] makes (target - arr[low])/(arr[high] - arr[low]) tiny, causing O(n) steps.",
    },
    {
      id: "search-quiz-3",
      question: "When must you choose Linear Search over Binary Search?",
      options: [
        "When the array is sorted and huge",
        "When the input arrives unsorted and is searched only once",
        "When searching near the middle index",
        "When all elements are positive integers",
      ],
      correctIndex: 1,
      hints: [
        "Think about the prerequisite of Binary Search and the cost of sorting first.",
        "Sorting takes O(n log n), which exceeds a single O(n) linear pass!",
        "For a one-off search on unsorted data, Linear Search wins.",
      ],
      explanation:
        "Sorting costs O(n log n), so a single lookup on unsorted data is faster with O(n) Linear Search.",
    },
  ],
  challenge: {
    id: "search-challenge-1",
    title: "Logarithmic Guarantee Under Extreme Skew",
    goal: "Find the Near Middle Element key in a 29-item Exponentially Skewed array in at most 5 probes.",
    hints: [
      "Interpolation Search gets fooled by the skewed 4500 tail, taking > 10 probes.",
      "Linear Search takes 15 probes to reach the middle element.",
      "Select Binary Search with Array Length = 29, Distribution = Exponentially Skewed, Target = Near Middle Element.",
    ],
    evaluate: (trace) => {
      const size = Number(trace.params.size ?? 0);
      const dist = String(trace.params.distribution ?? "");
      const mode = String(trace.params.targetMode ?? "");
      const probes = Number(trace.summaryMetrics.find((m) => m.key === "probes")?.value ?? 99);
      const passed = size >= 29 && dist === "skewed" && mode === "middle" && probes <= 5;
      return {
        passed,
        metricObserved: `${probes} probes (n=${size}, ${dist})`,
        feedback: passed
          ? `Solved! Binary Search ignored value skew and located the middle key in ${probes} probes (≤ 5).`
          : `Need n ≥ 29, Exponentially Skewed, Near Middle Element, and ≤ 5 probes (currently ${probes} probes, n=${size}, ${dist}, ${mode}).`,
      };
    },
  },
};

export const SEARCHING_LAB: TypedLabDefinition<SearchingParams> = {
  slug: "searching",
  title: "Search Strategies & Distribution Effects",
  shortTitle: "Search",
  subtitle: "Contrast Linear, Binary, and Interpolation Search across uniform and skewed data.",
  topic: "Algorithms & Complexity",
  subjectArea: "Algorithms",
  difficulty: "Beginner",
  estimatedMinutes: 8,
  keyFormulaOrInvariant: "Binary O(log n) vs. Interpolation O(log log n) / O(n)",
  tags: ["Binary Search", "Interpolation", "Skewness"],
  schema: searchingParamsSchema,
  parameters: SEARCHING_PARAMETER_SPECS,
  defaultParams: SEARCHING_DEFAULTS,
  presets: SEARCHING_PRESETS,
  runSimulation: (p) => runSearchingSimulation(p),
  curriculum: SEARCHING_CURRICULUM,
};
