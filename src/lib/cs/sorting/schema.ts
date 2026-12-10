import { z } from "zod";
import type { ParameterSpec } from "@/types/lab";

export const SORTING_BOUNDS = {
  size: { min: 5, max: 20, step: 1, defaultValue: 10 },
  customArray: {
    minLen: 5,
    maxLen: 20,
    minVal: 1,
    maxVal: 99,
    defaultValue: "42, 18, 73, 9, 55, 27, 84, 14, 61, 33",
  },
} as const;

export const SORTING_ALGORITHMS = ["bubble", "insertion", "selection", "merge", "quick"] as const;
export const SORTING_PATTERNS = [
  "random",
  "nearly-sorted",
  "reversed",
  "duplicates",
  "custom",
] as const;
export const SORTING_PIVOTS = ["last", "first", "median-of-three"] as const;

export const sortingParamsSchema = z
  .object({
    algorithm: z.enum(SORTING_ALGORITHMS).default("insertion"),
    size: z
      .number()
      .int()
      .min(SORTING_BOUNDS.size.min)
      .max(SORTING_BOUNDS.size.max)
      .default(SORTING_BOUNDS.size.defaultValue),
    pattern: z.enum(SORTING_PATTERNS).default("random"),
    pivotRule: z.enum(SORTING_PIVOTS).default("last"),
    customArray: z
      .string()
      .trim()
      .max(120)
      .regex(/^[0-9,\s;]*$/, "Only integers separated by commas or spaces are allowed.")
      .default(SORTING_BOUNDS.customArray.defaultValue),
  })
  .strict();

export type SortingParams = z.infer<typeof sortingParamsSchema>;

export const SORTING_DEFAULTS: SortingParams = sortingParamsSchema.parse({});

export const SORTING_PARAMETER_SPECS: ParameterSpec[] = [
  {
    kind: "select",
    key: "algorithm",
    label: "Sorting Algorithm",
    description: "Choose which comparison-based sorting strategy runs on the input array.",
    defaultValue: SORTING_DEFAULTS.algorithm,
    options: [
      { value: "insertion", label: "Insertion Sort", hint: "Adaptive O(n) on nearly sorted" },
      {
        value: "bubble",
        label: "Bubble Sort (Early Exit)",
        hint: "Stops early when no swaps occur",
      },
      {
        value: "selection",
        label: "Selection Sort",
        hint: "Always O(n²) comparisons, minimal writes",
      },
      { value: "merge", label: "Merge Sort", hint: "Guaranteed O(n log n), uses auxiliary memory" },
      {
        value: "quick",
        label: "Quick Sort",
        hint: "Fast average O(n log n); pivot choice matters!",
      },
    ],
  },
  {
    kind: "range",
    key: "size",
    label: "Array Size (n)",
    description: "Number of elements to sort when using generated input patterns.",
    min: SORTING_BOUNDS.size.min,
    max: SORTING_BOUNDS.size.max,
    step: SORTING_BOUNDS.size.step,
    defaultValue: SORTING_DEFAULTS.size,
    unit: "items",
    visibleWhen: { key: "pattern", notEquals: "custom" },
  },
  {
    kind: "select",
    key: "pattern",
    label: "Input Distribution",
    description: "Pre-order of the input array strongly impacts adaptive & pivot algorithms.",
    defaultValue: SORTING_DEFAULTS.pattern,
    options: [
      { value: "random", label: "Random Permutation" },
      { value: "nearly-sorted", label: "Nearly Sorted" },
      { value: "reversed", label: "Reverse Sorted (Worst Case)" },
      { value: "duplicates", label: "Heavy Duplicates" },
      { value: "custom", label: "Custom Array" },
    ],
  },
  {
    kind: "select",
    key: "pivotRule",
    label: "Quick Sort Pivot Rule",
    description: "Determines pivot selection when Quick Sort is selected.",
    defaultValue: SORTING_DEFAULTS.pivotRule,
    visibleWhen: { key: "algorithm", equals: "quick" },
    options: [
      { value: "last", label: "Last Element (Lomuto)" },
      { value: "first", label: "First Element" },
      { value: "median-of-three", label: "Median of Three" },
    ],
  },
  {
    kind: "text",
    key: "customArray",
    label: "Custom Numbers (5–20 integers, 1–99)",
    description: "Comma-separated integers used when Input Distribution is Custom Array.",
    defaultValue: SORTING_BOUNDS.customArray.defaultValue,
    placeholder: "e.g. 42, 18, 73, 9, 55, 27",
    maxLength: 120,
    visibleWhen: { key: "pattern", equals: "custom" },
  },
];
