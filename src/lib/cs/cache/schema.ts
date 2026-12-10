import { z } from "zod";
import type { ParameterSpec } from "@/types/lab";

export const CACHE_BOUNDS = {
  capacity: { min: 2, max: 6, step: 1, defaultValue: 3 },
  customStream: {
    minLen: 4,
    maxLen: 24,
    minVal: 1,
    maxVal: 12,
    defaultValue: "1, 2, 3, 4, 1, 2, 5, 1, 2, 3, 4, 5",
  },
} as const;

export const CACHE_POLICIES = ["fifo", "lru", "lfu", "optimal"] as const;
export const CACHE_WORKLOADS = [
  "belady-anomaly",
  "locality-loop",
  "sequential-scan",
  "frequency-skew",
  "custom",
] as const;

export const cacheParamsSchema = z
  .object({
    policy: z.enum(CACHE_POLICIES).default("fifo"),
    capacity: z
      .number()
      .int()
      .min(CACHE_BOUNDS.capacity.min)
      .max(CACHE_BOUNDS.capacity.max)
      .default(CACHE_BOUNDS.capacity.defaultValue),
    workload: z.enum(CACHE_WORKLOADS).default("belady-anomaly"),
    customStream: z
      .string()
      .trim()
      .max(140)
      .regex(/^[0-9,\s;]*$/, "Only integers separated by commas or spaces are allowed.")
      .default(CACHE_BOUNDS.customStream.defaultValue),
  })
  .strict();

export type CacheParams = z.infer<typeof cacheParamsSchema>;

export const CACHE_DEFAULTS: CacheParams = cacheParamsSchema.parse({});

export const CACHE_PARAMETER_SPECS: ParameterSpec[] = [
  {
    kind: "select",
    key: "policy",
    label: "Eviction Policy",
    description: "Algorithm deciding which cached page to evict on a miss when frames are full.",
    defaultValue: CACHE_DEFAULTS.policy,
    options: [
      {
        value: "fifo",
        label: "FIFO (First-In, First-Out)",
        hint: "Simple queue; prone to Belady's Anomaly",
      },
      {
        value: "lru",
        label: "LRU (Least Recently Used)",
        hint: "Exploits temporal locality; stack-safe",
      },
      {
        value: "lfu",
        label: "LFU (Least Frequently Used)",
        hint: "Retains high-frequency hot pages",
      },
      {
        value: "optimal",
        label: "Optimal (Belady MIN)",
        hint: "Theoretical ceiling using future knowledge",
      },
    ],
  },
  {
    kind: "range",
    key: "capacity",
    label: "Cache Capacity (Frames)",
    description: "Number of resident slots in fast cache memory.",
    min: CACHE_BOUNDS.capacity.min,
    max: CACHE_BOUNDS.capacity.max,
    step: CACHE_BOUNDS.capacity.step,
    defaultValue: CACHE_DEFAULTS.capacity,
    unit: "frames",
  },
  {
    kind: "select",
    key: "workload",
    label: "Memory Access Workload",
    description: "Sequence of page IDs requested by the CPU.",
    defaultValue: CACHE_DEFAULTS.workload,
    options: [
      { value: "belady-anomaly", label: "Belady Anomaly Sequence (1,2,3,4,1,2,5,1,2,3,4,5)" },
      { value: "locality-loop", label: "Temporal Locality Hot Loop" },
      { value: "sequential-scan", label: "Sequential Streaming Scan (Thrashing)" },
      { value: "frequency-skew", label: "Hot Key Frequency Skew" },
      { value: "custom", label: "Custom Reference Stream" },
    ],
  },
  {
    kind: "text",
    key: "customStream",
    label: "Custom Page Stream (4–24 ints, 1–12)",
    description: "Comma-separated page numbers accessed in order.",
    defaultValue: CACHE_BOUNDS.customStream.defaultValue,
    placeholder: "e.g. 1, 2, 3, 4, 1, 2, 5, 1, 2",
    maxLength: 140,
    visibleWhen: { key: "workload", equals: "custom" },
  },
];
