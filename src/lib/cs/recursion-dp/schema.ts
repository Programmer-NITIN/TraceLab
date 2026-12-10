import { z } from "zod";
import type { ParameterSpec } from "@/types/lab";

export const RECURSION_DP_BOUNDS = {
  n: { min: 2, max: 7, step: 1, defaultValue: 6 },
} as const;

export const DP_STRATEGIES = ["naive-recursion", "top-down-memo", "bottom-up-tab"] as const;
export const DP_PROBLEMS = ["fibonacci", "staircase-3step", "grid-paths"] as const;

export const recursionDpParamsSchema = z
  .object({
    strategy: z.enum(DP_STRATEGIES).default("naive-recursion"),
    problem: z.enum(DP_PROBLEMS).default("fibonacci"),
    n: z
      .number()
      .int()
      .min(RECURSION_DP_BOUNDS.n.min)
      .max(RECURSION_DP_BOUNDS.n.max)
      .default(RECURSION_DP_BOUNDS.n.defaultValue),
  })
  .strict();

export type RecursionDpParams = z.infer<typeof recursionDpParamsSchema>;

export const RECURSION_DP_DEFAULTS: RecursionDpParams = recursionDpParamsSchema.parse({});

export const RECURSION_DP_PARAMETER_SPECS: ParameterSpec[] = [
  {
    kind: "select",
    key: "strategy",
    label: "Execution Strategy",
    description:
      "Compare redundant call-tree recursion vs memoized caching vs bottom-up tabulation.",
    defaultValue: RECURSION_DP_DEFAULTS.strategy,
    options: [
      {
        value: "naive-recursion",
        label: "Naive Recursion (No Cache)",
        hint: "Exponential O(2ⁿ) / O(3ⁿ) calls",
      },
      {
        value: "top-down-memo",
        label: "Top-Down Memoization",
        hint: "O(n) unique subproblems cached",
      },
      {
        value: "bottom-up-tab",
        label: "Bottom-Up Tabulation",
        hint: "Iterative O(n) space-local DP",
      },
    ],
  },
  {
    kind: "select",
    key: "problem",
    label: "Overlapping Subproblem Problem",
    description: "Select which recurrence relation to trace.",
    defaultValue: RECURSION_DP_DEFAULTS.problem,
    options: [
      { value: "fibonacci", label: "Fibonacci F(n) = F(n-1) + F(n-2)" },
      { value: "staircase-3step", label: "Staircase Ways (1, 2, or 3 steps)" },
      { value: "grid-paths", label: "2D Lattice Paths (0..r × 0..c)" },
    ],
  },
  {
    kind: "range",
    key: "n",
    label: "Problem Size (n)",
    description:
      "Target index or staircase height (kept ≤ 7 so every recursive call node stays legible).",
    min: RECURSION_DP_BOUNDS.n.min,
    max: RECURSION_DP_BOUNDS.n.max,
    step: RECURSION_DP_BOUNDS.n.step,
    defaultValue: RECURSION_DP_DEFAULTS.n,
  },
];
