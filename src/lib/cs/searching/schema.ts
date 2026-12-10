import { z } from "zod";
import type { ParameterSpec } from "@/types/lab";

export const SEARCHING_BOUNDS = {
  size: { min: 7, max: 31, step: 2, defaultValue: 15 },
  customTarget: { min: 0, max: 5000, step: 1, defaultValue: 42 },
  customArray: {
    minLen: 5,
    maxLen: 25,
    minVal: 0,
    maxVal: 5000,
    defaultValue: "5, 12, 18, 24, 31, 42, 56, 73, 88, 95",
  },
} as const;

export const SEARCH_ALGORITHMS = ["linear", "binary", "interpolation"] as const;
export const SEARCH_DISTRIBUTIONS = ["uniform", "skewed", "duplicates", "custom"] as const;
export const SEARCH_TARGET_MODES = ["middle", "boundary-high", "missing-mid", "custom"] as const;

export const searchingParamsSchema = z
  .object({
    algorithm: z.enum(SEARCH_ALGORITHMS).default("binary"),
    size: z
      .number()
      .int()
      .min(SEARCHING_BOUNDS.size.min)
      .max(SEARCHING_BOUNDS.size.max)
      .default(SEARCHING_BOUNDS.size.defaultValue),
    distribution: z.enum(SEARCH_DISTRIBUTIONS).default("uniform"),
    targetMode: z.enum(SEARCH_TARGET_MODES).default("boundary-high"),
    customTarget: z
      .number()
      .int()
      .min(SEARCHING_BOUNDS.customTarget.min)
      .max(SEARCHING_BOUNDS.customTarget.max)
      .default(SEARCHING_BOUNDS.customTarget.defaultValue),
    customArray: z
      .string()
      .trim()
      .max(160)
      .regex(
        /^[0-9,\s;]*$/,
        "Only non-negative integers separated by commas or spaces are allowed.",
      )
      .default(SEARCHING_BOUNDS.customArray.defaultValue),
  })
  .strict();

export type SearchingParams = z.infer<typeof searchingParamsSchema>;

export const SEARCHING_DEFAULTS: SearchingParams = searchingParamsSchema.parse({});

export const SEARCHING_PARAMETER_SPECS: ParameterSpec[] = [
  {
    kind: "select",
    key: "algorithm",
    label: "Search Strategy",
    description: "Compare sequential scanning vs halving vs value-interpolated probing.",
    defaultValue: SEARCHING_DEFAULTS.algorithm,
    options: [
      { value: "linear", label: "Linear Search", hint: "O(n) — works on any order" },
      { value: "binary", label: "Binary Search", hint: "O(log n) — halves sorted window" },
      {
        value: "interpolation",
        label: "Interpolation Search",
        hint: "O(log log n) on uniform, O(n) on skewed!",
      },
    ],
  },
  {
    kind: "range",
    key: "size",
    label: "Array Length (n)",
    description: "Number of sorted elements in the search tape.",
    min: SEARCHING_BOUNDS.size.min,
    max: SEARCHING_BOUNDS.size.max,
    step: SEARCHING_BOUNDS.size.step,
    defaultValue: SEARCHING_DEFAULTS.size,
    unit: "items",
    visibleWhen: { key: "distribution", notEquals: "custom" },
  },
  {
    kind: "select",
    key: "distribution",
    label: "Value Distribution",
    description: "Spacing between consecutive sorted values.",
    defaultValue: SEARCHING_DEFAULTS.distribution,
    options: [
      { value: "uniform", label: "Uniform Spacing (Linear Steps)" },
      { value: "skewed", label: "Exponentially Skewed (Dense Left, Huge Tail)" },
      { value: "duplicates", label: "Clustered Duplicates" },
      { value: "custom", label: "Custom Sorted Array" },
    ],
  },
  {
    kind: "text",
    key: "customArray",
    label: "Custom Values (5–25 ints, auto-sorted)",
    description: "Enter integers separated by commas; values are automatically sorted for search.",
    defaultValue: SEARCHING_BOUNDS.customArray.defaultValue,
    placeholder: "e.g. 5, 12, 18, 24, 31, 42, 56",
    maxLength: 160,
    visibleWhen: { key: "distribution", equals: "custom" },
  },
  {
    kind: "select",
    key: "targetMode",
    label: "Target Key Preset",
    description: "Select where the target lies relative to the array.",
    defaultValue: SEARCHING_DEFAULTS.targetMode,
    options: [
      { value: "middle", label: "Near Middle Element" },
      { value: "boundary-high", label: "Near Right Boundary (High Index)" },
      { value: "missing-mid", label: "Missing Key (Not Present)" },
      { value: "custom", label: "Custom Target Integer" },
    ],
  },
  {
    kind: "number",
    key: "customTarget",
    label: "Custom Target Value (0–5000)",
    description: "Exact integer to search for when Target Key Preset is Custom.",
    min: SEARCHING_BOUNDS.customTarget.min,
    max: SEARCHING_BOUNDS.customTarget.max,
    step: SEARCHING_BOUNDS.customTarget.step,
    defaultValue: SEARCHING_DEFAULTS.customTarget,
    visibleWhen: { key: "targetMode", equals: "custom" },
  },
];
