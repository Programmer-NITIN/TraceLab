import type { LabCurriculum, LabPreset, TypedLabDefinition } from "@/types/lab";
import { runCacheSimulation } from "./engine";
import {
  CACHE_DEFAULTS,
  CACHE_PARAMETER_SPECS,
  cacheParamsSchema,
  type CacheParams,
} from "./schema";

export const CACHE_PRESETS: LabPreset[] = [
  {
    id: "fifo-3-frames",
    label: "FIFO (3 Frames — 9 Faults)",
    description: "Baseline FIFO behavior on Belady's classic sequence with 3 cache frames.",
    params: { ...CACHE_DEFAULTS, policy: "fifo", capacity: 3, workload: "belady-anomaly" },
  },
  {
    id: "fifo-belady-4-frames",
    label: "Belady's Anomaly (FIFO 4 Frames = 10 Faults!)",
    description: "Adding a 4th frame paradoxically INCREASES FIFO page faults from 9 to 10!",
    params: { ...CACHE_DEFAULTS, policy: "fifo", capacity: 4, workload: "belady-anomaly" },
  },
  {
    id: "lru-locality",
    label: "LRU Exploits Locality (4 Frames)",
    description: "LRU is a stack algorithm — immune to Belady's anomaly and strong on hot loops.",
    params: { ...CACHE_DEFAULTS, policy: "lru", capacity: 4, workload: "belady-anomaly" },
  },
];

export const CACHE_CURRICULUM: LabCurriculum = {
  goal: "Experiment with CPU cache & virtual memory replacement policies to see how temporal locality affects hit rate — and prove why adding RAM frames can actually hurt FIFO!",
  misconceptions: [
    "Students assume adding more cache frames ALWAYS reduces page faults under every policy (false for FIFO — Belady's Anomaly!).",
    "Students think Optimal (MIN) can be built directly in an OS kernel — it requires knowing future requests, serving as an offline benchmark.",
  ],
  invariants: [
    "Stack property (LRU & Optimal): pages resident in k frames are always a subset of pages in k+1 frames, preventing Belady's Anomaly.",
    "FIFO evicts purely by arrival timestamp, ignoring whether a resident page was recently reused.",
  ],
  realWorldApplication:
    "OS page replacement (Clock/LRU approximations), CPU L1/L2 set-associative caches, and Redis/CDN eviction strategies rely on LRU/LFU variants.",
  guidedSteps: [
    {
      id: "cache-step-1",
      title: "Run Baseline FIFO at 3 Frames",
      instruction: "Select FIFO, Capacity = 3 frames, and Belady Anomaly Sequence.",
      observationPrompt: "Record the Page Faults (Misses) counter at the end (9 faults).",
    },
    {
      id: "cache-step-2",
      title: "Trigger Belady's Anomaly at 4 Frames",
      instruction:
        "Increase Cache Capacity from 3 to 4 frames while keeping FIFO and Belady Anomaly Sequence.",
      observationPrompt:
        "Watch Page Faults climb from 9 to 10 and trigger the Belady's Anomaly alert!",
    },
    {
      id: "cache-step-3",
      title: "Compare LRU & Optimal at 4 Frames",
      instruction: "Switch Eviction Policy to LRU (then Optimal) at 4 frames.",
      observationPrompt: "Notice LRU drops faults down to 8, avoiding the anomaly completely.",
    },
  ],
  explorationQuestions: [
    {
      id: "cache-q-1",
      question: "Why does FIFO suffer Belady's Anomaly while LRU does not?",
      hint: "Think about whether every page inside a 3-frame LRU cache is guaranteed to also be in a 4-frame LRU cache at step t.",
      modelAnswer:
        "LRU satisfies the Stack Inclusion Property: the top k most recently used pages are always contained within the top k+1 most recently used pages. FIFO lacks this property because older pages hit again are NOT promoted.",
    },
    {
      id: "cache-q-2",
      question:
        "What happens in Sequential Streaming Scan when working set size (6 pages) exceeds capacity (4 frames)?",
      hint: "Run Sequential Streaming Scan with FIFO or LRU at 4 frames.",
      modelAnswer:
        "Every single page gets evicted just before its next cycle arrival — 0% hit rate (cache thrashing), regardless of FIFO vs LRU!",
    },
  ],
  prediction: {
    prompt: "Will your configured policy achieve at least a 30% Hit Rate on the current workload?",
    options: [
      { id: "high-hit", label: "Yes — Hit Rate ≥ 30%" },
      { id: "low-hit", label: "No — Hit Rate < 30% (heavy misses / thrashing)" },
    ],
    evaluateActual: (trace) => {
      const hits = Number(trace.summaryMetrics.find((m) => m.key === "hits")?.value ?? 0);
      const misses = Number(trace.summaryMetrics.find((m) => m.key === "misses")?.value ?? 0);
      const total = Math.max(1, hits + misses);
      const rate = Math.round((hits / total) * 100);
      return {
        correctOptionId: rate >= 30 ? "high-hit" : "low-hit",
        explanation: `Achieved ${hits}/${total} hits (${rate}% hit rate, ${misses} faults).`,
      };
    },
  },
  quiz: [
    {
      id: "cache-quiz-1",
      question: "What is Belady's Anomaly in page replacement?",
      options: [
        "When optimal replacement uses infinite memory",
        "When increasing the number of cache frames causes MORE page faults under FIFO",
        "When LRU has 100% miss rate on repeated loops",
        "When cache hits take longer than misses",
      ],
      correctIndex: 1,
      hints: [
        "Compare FIFO at 3 frames vs FIFO at 4 frames on 1,2,3,4,1,2,5,1,2,3,4,5.",
        "Intuitively more frames should mean fewer faults, yet FIFO goes 9 → 10 faults!",
        "Belady's Anomaly specifically refers to faults increasing as frame capacity increases.",
      ],
      explanation:
        "FIFO violates the stack property, so adding frames can alter eviction order and increase page faults.",
    },
    {
      id: "cache-quiz-2",
      question:
        "Why can't an operating system directly run Belady's Optimal (MIN) replacement policy?",
      options: [
        "It uses too much disk bandwidth",
        "It requires knowing future memory accesses ahead of time",
        "It fails on integer page IDs",
        "It triggers Belady's Anomaly",
      ],
      correctIndex: 1,
      hints: [
        "Look at how Optimal chooses which resident page to evict.",
        "Optimal evicts the page whose next request lies farthest in the FUTURE.",
        "Real CPUs/OSes cannot see future memory requests, so Optimal acts as a theoretical benchmark.",
      ],
      explanation:
        "Optimal looks forward into future accesses, making it offline/non-causal — ideal for benchmarking LRU/LFU.",
    },
    {
      id: "cache-quiz-3",
      question:
        "On a Hot Key Frequency Skew stream where Page 1 repeats often with occasional cold scans, which policy best resists cold pages pushing Page 1 out?",
      options: ["FIFO", "Random", "LFU (Least Frequently Used)", "0-frame bypass"],
      correctIndex: 2,
      hints: [
        "Which policy tracks total access frequency rather than just insertion time?",
        "A one-off scan page has frequency = 1, while hot Page 1 accumulates high frequency.",
        "LFU evicts low-frequency scan pages before high-frequency hot keys.",
      ],
      explanation:
        "LFU counts access frequency so frequently reused hot pages survive occasional streaming scans.",
    },
  ],
  challenge: {
    id: "cache-challenge-1",
    title: "Prove Belady's Anomaly Live",
    goal: "Configure FIFO on the Belady Anomaly Sequence so the simulator detects Belady's Anomaly (more faults than k-1 frames).",
    hints: [
      "Keep Workload = Belady Anomaly Sequence and Eviction Policy = FIFO.",
      "Compare 3 frames (9 faults) vs 4 frames (10 faults).",
      "Set Policy = FIFO, Workload = Belady Anomaly Sequence, and Capacity = 4 frames.",
    ],
    evaluate: (trace) => {
      const lastFrame = trace.frames[trace.frames.length - 1];
      const hasAnomaly =
        lastFrame?.visualState.kind === "cache" && lastFrame.visualState.beladyWarning !== null;
      const misses = Number(trace.summaryMetrics.find((m) => m.key === "misses")?.value ?? 0);
      return {
        passed: hasAnomaly,
        metricObserved: `${misses} faults (cap=${trace.params.capacity}, ${trace.params.policy})`,
        feedback: hasAnomaly
          ? `Challenge solved! You triggered Belady's Anomaly with FIFO at ${trace.params.capacity} frames (${misses} faults).`
          : `Belady's Anomaly not triggered yet. Try FIFO at 4 frames on the Belady Anomaly Sequence (currently ${trace.params.policy}, ${trace.params.capacity} frames, ${misses} faults).`,
      };
    },
  },
};

export const CACHE_LAB: TypedLabDefinition<CacheParams> = {
  slug: "cache",
  title: "CPU Cache & Page Replacement",
  shortTitle: "Cache & Paging",
  subtitle: "Experiment with FIFO, LRU, LFU, and Optimal policies — and witness Belady's Anomaly.",
  topic: "Data Structures & Systems",
  subjectArea: "Computer Systems",
  difficulty: "Advanced",
  estimatedMinutes: 10,
  keyFormulaOrInvariant:
    "Hit Rate = Hits / Total References (Stack policies prevent Belady's Anomaly)",
  tags: ["Cache", "LRU", "FIFO", "Belady's Anomaly", "OS"],
  schema: cacheParamsSchema,
  parameters: CACHE_PARAMETER_SPECS,
  defaultParams: CACHE_DEFAULTS,
  presets: CACHE_PRESETS,
  runSimulation: (p) => runCacheSimulation(p),
  curriculum: CACHE_CURRICULUM,
};
