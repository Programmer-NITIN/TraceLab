import { z } from "zod";
import type { ParameterSpec } from "@/types/lab";

export const TREES_BOUNDS = {
  size: { min: 5, max: 15, step: 1, defaultValue: 9 },
  customSearch: { min: 1, max: 99, step: 1, defaultValue: 70 },
  customSequence: {
    minLen: 3,
    maxLen: 15,
    minVal: 1,
    maxVal: 99,
    defaultValue: "10, 20, 30, 40, 50, 60, 70, 80, 90",
  },
} as const;

export const TREE_MODES = ["unbalanced-bst", "avl-balanced"] as const;
export const TREE_WORKLOADS = [
  "ascending-sorted",
  "descending-sorted",
  "zigzag-rotations",
  "random",
  "custom",
] as const;
export const TREE_SEARCH_MODES = ["last-inserted", "missing", "none", "custom"] as const;

export const treesParamsSchema = z
  .object({
    mode: z.enum(TREE_MODES).default("unbalanced-bst"),
    workload: z.enum(TREE_WORKLOADS).default("ascending-sorted"),
    size: z
      .number()
      .int()
      .min(TREES_BOUNDS.size.min)
      .max(TREES_BOUNDS.size.max)
      .default(TREES_BOUNDS.size.defaultValue),
    searchMode: z.enum(TREE_SEARCH_MODES).default("last-inserted"),
    customSearch: z
      .number()
      .int()
      .min(TREES_BOUNDS.customSearch.min)
      .max(TREES_BOUNDS.customSearch.max)
      .default(TREES_BOUNDS.customSearch.defaultValue),
    customSequence: z
      .string()
      .trim()
      .max(120)
      .regex(/^[0-9,\s;]*$/, "Only integers separated by commas or spaces are allowed.")
      .default(TREES_BOUNDS.customSequence.defaultValue),
  })
  .strict();

export type TreesParams = z.infer<typeof treesParamsSchema>;

export const TREES_DEFAULTS: TreesParams = treesParamsSchema.parse({});

export const TREES_PARAMETER_SPECS: ParameterSpec[] = [
  {
    kind: "select",
    key: "mode",
    label: "Tree Balancing Mode",
    description: "Compare a plain Binary Search Tree against an AVL tree with automatic rotations.",
    defaultValue: TREES_DEFAULTS.mode,
    options: [
      {
        value: "unbalanced-bst",
        label: "Unbalanced BST",
        hint: "Degrades to O(n) on sorted inserts",
      },
      {
        value: "avl-balanced",
        label: "Self-Balancing AVL Tree",
        hint: "Enforces |bf| ≤ 1 via LL/RR/LR/RL rotations",
      },
    ],
  },
  {
    kind: "select",
    key: "workload",
    label: "Insertion Sequence",
    description: "Order in which integer keys are inserted into the tree.",
    defaultValue: TREES_DEFAULTS.workload,
    options: [
      { value: "ascending-sorted", label: "Ascending Sorted (10, 20, 30...)" },
      { value: "descending-sorted", label: "Descending Sorted (90, 80, 70...)" },
      { value: "zigzag-rotations", label: "Zig-Zag Double Rotations (LR / RL)" },
      { value: "random", label: "Balanced Random Permutation" },
      { value: "custom", label: "Custom Key Sequence" },
    ],
  },
  {
    kind: "range",
    key: "size",
    label: "Keys Count (n)",
    description: "Number of keys inserted for generated workloads.",
    min: TREES_BOUNDS.size.min,
    max: TREES_BOUNDS.size.max,
    step: TREES_BOUNDS.size.step,
    defaultValue: TREES_DEFAULTS.size,
    unit: "keys",
    visibleWhen: { key: "workload", notEquals: "custom" },
  },
  {
    kind: "text",
    key: "customSequence",
    label: "Custom Sequence (3–15 ints, 1–99)",
    description: "Comma-separated keys to insert sequentially.",
    defaultValue: TREES_BOUNDS.customSequence.defaultValue,
    placeholder: "e.g. 50, 20, 75, 10, 35, 25",
    maxLength: 120,
    visibleWhen: { key: "workload", equals: "custom" },
  },
  {
    kind: "select",
    key: "searchMode",
    label: "Post-Build Lookup",
    description: "Run a lookup query after insertion to observe search depth.",
    defaultValue: TREES_DEFAULTS.searchMode,
    options: [
      { value: "last-inserted", label: "Search Last Inserted Key" },
      { value: "missing", label: "Search Missing Key (Worst Path)" },
      { value: "none", label: "Insert Only (No Lookup)" },
      { value: "custom", label: "Search Custom Key" },
    ],
  },
  {
    kind: "number",
    key: "customSearch",
    label: "Custom Search Key (1–99)",
    description: "Integer key to search for when Post-Build Lookup is Custom.",
    min: TREES_BOUNDS.customSearch.min,
    max: TREES_BOUNDS.customSearch.max,
    step: TREES_BOUNDS.customSearch.step,
    defaultValue: TREES_DEFAULTS.customSearch,
    visibleWhen: { key: "searchMode", equals: "custom" },
  },
];
