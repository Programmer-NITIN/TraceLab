import type { LabCurriculum, LabPreset, TypedLabDefinition } from "@/types/lab";
import { runRecursionDpSimulation } from "./engine";
import {
  RECURSION_DP_DEFAULTS,
  RECURSION_DP_PARAMETER_SPECS,
  recursionDpParamsSchema,
  type RecursionDpParams,
} from "./schema";

export const RECURSION_DP_PRESETS: LabPreset[] = [
  {
    id: "fib-naive-explosion",
    label: "Naive Fibonacci Tree (n=6)",
    description: "Watch 25 redundant recursive calls recompute F(2), F(3), and F(4) repeatedly.",
    params: { ...RECURSION_DP_DEFAULTS, strategy: "naive-recursion", problem: "fibonacci", n: 6 },
  },
  {
    id: "fib-top-down-memo",
    label: "Memoized Fibonacci (n=6)",
    description: "Caching cuts Fibonacci(6) calls from 25 down to 11 with visible MEMO HITs.",
    params: { ...RECURSION_DP_DEFAULTS, strategy: "top-down-memo", problem: "fibonacci", n: 6 },
  },
  {
    id: "grid-bottom-up",
    label: "Bottom-Up 2D Lattice DP",
    description:
      "Iterative tabulation fills subproblems in topological order with stack depth = 1.",
    params: { ...RECURSION_DP_DEFAULTS, strategy: "bottom-up-tab", problem: "grid-paths", n: 6 },
  },
];

export const RECURSION_DP_CURRICULUM: LabCurriculum = {
  goal: "Visualize how overlapping subproblems cause naive recursion to blow up exponentially — and how memoization and tabulation collapse the call tree into linear work.",
  misconceptions: [
    "Students think Dynamic Programming is a magical formula instead of simply caching answers to identical recursive subproblems.",
    "Students forget that top-down memoization still uses O(n) call stack frames, whereas bottom-up tabulation keeps stack depth O(1).",
  ],
  invariants: [
    "Overlapping subproblems: the same state F(k) or P(r,c) is requested along multiple ancestor branches.",
    "Optimal substructure: F(n) can be computed strictly from already-solved smaller states.",
    "Bottom-up topological order ensures dependencies exist in the DP table before they are read.",
  ],
  realWorldApplication:
    "Sequence alignment in bioinformatics, diff utilities, compiler instruction scheduling, and shortest-path Bellman-Ford DP rely on memoized/tabulated overlapping subproblems.",
  guidedSteps: [
    {
      id: "dp-step-1",
      title: "Count Duplicate Subtrees in Naive Recursion",
      instruction: "Select Naive Recursion, Fibonacci, n = 6 and step through the call tree.",
      observationPrompt: "Notice F(3) and F(2) get computed from scratch multiple times!",
    },
    {
      id: "dp-step-2",
      title: "Prune the Tree with Top-Down Memoization",
      instruction: "Switch Execution Strategy to Top-Down Memoization keeping n = 6.",
      observationPrompt: "Observe how MEMO HIT badges prune duplicate branches immediately.",
    },
    {
      id: "dp-step-3",
      title: "Eliminate Recursion Depth via Tabulation",
      instruction: "Switch to Bottom-Up Tabulation and check Peak Stack Depth vs. Evaluations.",
      observationPrompt: "Peak stack depth drops to 1 while computing the exact same answer.",
    },
  ],
  explorationQuestions: [
    {
      id: "dp-q-1",
      question:
        "Why does Staircase Ways (1, 2, or 3 steps) blow up even faster than Fibonacci under naive recursion?",
      hint: "Compare how many recursive child branches each call spawns.",
      modelAnswer:
        "Staircase (1,2,3) branches 3 ways per node (~O(3ⁿ) naive calls) compared to Fibonacci's 2-way branching (~O(2ⁿ)), yet both collapse to O(n) unique states once memoized.",
    },
    {
      id: "dp-q-2",
      question:
        "When might Top-Down Memoization actually visit FEWER states than Bottom-Up Tabulation?",
      hint: "Think about sparse problems where not every subproblem in 0..n is reachable from the root.",
      modelAnswer:
        "When the state space is sparse (many states unreachable from the target), top-down memoization computes only reachable subproblems lazily, whereas bottom-up fills the whole table.",
    },
  ],
  prediction: {
    prompt: "For your selected problem and n, how many total evaluations/calls will occur?",
    options: [
      { id: "linear", label: "15 or fewer evaluations (O(n) memoized/tabulated)" },
      { id: "moderate", label: "16 to 35 evaluations (small tree or high n)" },
      { id: "exponential", label: "More than 35 evaluations (exponential call tree blowup)" },
    ],
    evaluateActual: (trace) => {
      const calls = Number(trace.summaryMetrics.find((m) => m.key === "totalCalls")?.value ?? 0);
      const bucket = calls <= 15 ? "linear" : calls <= 35 ? "moderate" : "exponential";
      return {
        correctOptionId: bucket,
        explanation: `Executed ${calls} total evaluations (${trace.finalOutcomeSummary}).`,
      };
    },
  },
  quiz: [
    {
      id: "dp-quiz-1",
      question:
        "What fundamental property turns exponential recursion into polynomial Dynamic Programming?",
      options: [
        "Using floating-point arithmetic",
        "Overlapping subproblems + optimal substructure",
        "Sorting the input before recursing",
        "Always using 3 recursive branches",
      ],
      correctIndex: 1,
      hints: [
        "Why did F(3) repeat inside F(6)?",
        "Caching only helps if subproblems repeat (overlap) and build the parent answer cleanly.",
        "Those two properties are Overlapping Subproblems and Optimal Substructure.",
      ],
      explanation:
        "DP eliminates redundant work when subproblems overlap repeatedly and combine via optimal substructure.",
    },
    {
      id: "dp-quiz-2",
      question:
        "What advantage does Bottom-Up Tabulation hold over Top-Down Memoization for large n?",
      options: [
        "It eliminates recursion call-stack overhead (O(1) call stack depth)",
        "It computes a different mathematical answer",
        "It works without knowing base cases",
        "It turns O(n) into O(1) time",
      ],
      correctIndex: 0,
      hints: [
        "Compare the Peak Stack Depth metric between Top-Down Memoization and Bottom-Up Tabulation.",
        "Deep recursion can cause Stack Overflow when n = 100,000.",
        "Iterative loops compute dp[0..n] with zero recursion stack frames!",
      ],
      explanation:
        "Bottom-Up Tabulation fills states iteratively, avoiding recursion call-stack overflow and often allowing O(1) rolling space optimization.",
    },
    {
      id: "dp-quiz-3",
      question:
        "In Top-Down Memoization for Fibonacci(7), how many unique non-cached recursive evaluations happen?",
      options: ["1", "8 (states F(0) through F(7))", "41", "128"],
      correctIndex: 1,
      hints: [
        "Every integer key from 0 to 7 is computed from scratch at most once.",
        "Subsequent visits hit the memo table immediately in O(1).",
        "0, 1, 2, 3, 4, 5, 6, 7 = 8 unique subproblems!",
      ],
      explanation:
        "Memoization computes each unique state F(0)..F(7) only once, turning O(2ⁿ) into O(n).",
    },
  ],
  challenge: {
    id: "dp-challenge-1",
    title: "Tame the 3-Way Staircase Blowup",
    goal: "Compute Staircase Ways for n = 7 using 10 or fewer evaluations and zero recursion stack growth (Peak Stack Depth = 1).",
    hints: [
      "Naive recursion on Staircase(7) takes dozens of exponential calls.",
      "Top-Down Memoization still builds a call stack depth > 1.",
      "Select Bottom-Up Tabulation with Staircase Ways and n = 7 (8 loop evaluations, stack depth 1).",
    ],
    evaluate: (trace) => {
      const prob = String(trace.params.problem ?? "");
      const n = Number(trace.params.n ?? 0);
      const calls = Number(trace.summaryMetrics.find((m) => m.key === "totalCalls")?.value ?? 999);
      const depth = Number(trace.summaryMetrics.find((m) => m.key === "maxDepth")?.value ?? 999);
      const passed = prob === "staircase-3step" && n >= 7 && calls <= 10 && depth === 1;
      return {
        passed,
        metricObserved: `${calls} evaluations, peak depth ${depth}`,
        feedback: passed
          ? `Challenge solved! Bottom-Up Tabulation computed Staircase(${n}) in ${calls} evaluations with stack depth 1.`
          : `Need Staircase Ways (n ≥ 7) with ≤ 10 evaluations and Peak Stack Depth = 1 (currently ${prob}, n=${n}, calls=${calls}, depth=${depth}).`,
      };
    },
  },
};

export const RECURSION_DP_LAB: TypedLabDefinition<RecursionDpParams> = {
  slug: "recursion-dp",
  title: "Recursion Trees & Dynamic Programming",
  shortTitle: "Recursion & DP",
  subtitle: "Watch exponential recursion collapse into linear memoized & tabulated DAGs.",
  topic: "Graphs & Dynamic Programming",
  subjectArea: "Theory & DP",
  difficulty: "Advanced",
  estimatedMinutes: 12,
  keyFormulaOrInvariant: "Naive O(2ⁿ) → Memoized / Tabulated O(n)",
  tags: ["Recursion", "Memoization", "Tabulation", "Call Stack"],
  schema: recursionDpParamsSchema,
  parameters: RECURSION_DP_PARAMETER_SPECS,
  defaultParams: RECURSION_DP_DEFAULTS,
  presets: RECURSION_DP_PRESETS,
  runSimulation: (p) => runRecursionDpSimulation(p),
  curriculum: RECURSION_DP_CURRICULUM,
};
