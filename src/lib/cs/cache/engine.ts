import {
  atOr,
  makeChartSeries,
  parseBoundedIntListWithStatus,
  pushLazyBoundedFrame,
} from "@/lib/cs/shared";
import type {
  CacheFrameState,
  CacheSlotItem,
  CacheTimelineStep,
  SimulationStepFrame,
  SimulationTrace,
} from "@/types/lab";
import { CACHE_BOUNDS, cacheParamsSchema, type CacheParams } from "./schema";

export function buildCacheStreamWithStatus(params: CacheParams): {
  values: number[];
  warning?: string;
} {
  if (params.workload === "custom") {
    const parsed = parseBoundedIntListWithStatus(params.customStream, {
      minLen: CACHE_BOUNDS.customStream.minLen,
      maxLen: CACHE_BOUNDS.customStream.maxLen,
      minVal: CACHE_BOUNDS.customStream.minVal,
      maxVal: CACHE_BOUNDS.customStream.maxVal,
      fallback: [1, 2, 3, 4, 1, 2, 5, 1, 2, 3, 4, 5],
    });
    return { values: parsed.values, warning: parsed.warning };
  }
  if (params.workload === "belady-anomaly") {
    return { values: [1, 2, 3, 4, 1, 2, 5, 1, 2, 3, 4, 5] };
  }
  if (params.workload === "locality-loop") {
    return { values: [1, 2, 3, 1, 2, 3, 4, 1, 2, 3, 4, 5, 1, 2, 3] };
  }
  if (params.workload === "sequential-scan") {
    return { values: [1, 2, 3, 4, 5, 6, 1, 2, 3, 4, 5, 6] };
  }
  return { values: [1, 1, 1, 2, 3, 4, 1, 5, 6, 1, 2, 7] };
}

export function buildCacheStream(params: CacheParams): number[] {
  return buildCacheStreamWithStatus(params).values;
}

/**
 * Precomputes per-page reference indices once in O(m) time/space for fast Optimal lookahead.
 */
function buildNextUseIndex(stream: readonly number[]): Map<number, number[]> {
  const positions = new Map<number, number[]>();
  for (let i = 0; i < stream.length; i++) {
    const page = atOr(stream, i, 1);
    const list = positions.get(page);
    if (list) {
      list.push(i);
    } else {
      positions.set(page, [i]);
    }
  }
  return positions;
}

function lookupNextUse(
  positions: Map<number, number[]>,
  page: number,
  afterStep: number,
): number | null {
  const list = positions.get(page);
  if (!list) return null;
  let lo = 0;
  let hi = list.length - 1;
  let ans: number | null = null;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const val = list[mid];
    if (val !== undefined && val > afterStep) {
      ans = val;
      hi = mid - 1;
    } else {
      lo = mid + 1;
    }
  }
  return ans;
}

function executeCachePolicy(
  policy: CacheParams["policy"],
  capacity: number,
  stream: readonly number[],
  positions: Map<number, number[]>,
  collectSnapshots = true,
): {
  snapshots: Array<{
    page: number | null;
    index: number;
    outcome: "init" | "hit" | "miss";
    evictedPage: number | null;
    slots: CacheSlotItem[];
    timeline: CacheTimelineStep[];
    hits: number;
    misses: number;
    narration: string;
  }>;
  hits: number;
  misses: number;
} {
  const slots: CacheSlotItem[] = [];
  const timeline: CacheTimelineStep[] = [];
  let hits = 0;
  let misses = 0;

  const snapshots: ReturnType<typeof executeCachePolicy>["snapshots"] = collectSnapshots
    ? [
        {
          page: null,
          index: -1,
          outcome: "init",
          evictedPage: null,
          slots: [],
          timeline: [],
          hits: 0,
          misses: 0,
          narration: `Initialized ${policy.toUpperCase()} cache with ${capacity} empty frame(s) for ${stream.length} page requests.`,
        },
      ]
    : [];

  for (let i = 0; i < stream.length; i++) {
    const page = atOr(stream, i, 1);
    const existing = slots.find((s) => s.page === page);
    let evictedPage: number | null = null;
    let outcome: "hit" | "miss";
    let narration = "";

    if (existing) {
      hits += 1;
      outcome = "hit";
      existing.lastUsedAt = i;
      existing.frequency += 1;
      if (collectSnapshots) {
        narration = `Request #${i + 1} (Page ${page}): CACHE HIT! Updated recency/frequency metadata without eviction.`;
      }
    } else {
      misses += 1;
      outcome = "miss";
      if (slots.length < capacity) {
        slots.push({
          page,
          insertedAt: i,
          lastUsedAt: i,
          frequency: 1,
          nextUse: collectSnapshots ? lookupNextUse(positions, page, i) : null,
        });
        if (collectSnapshots) {
          narration = `Request #${i + 1} (Page ${page}): CACHE MISS — loaded into free frame (${slots.length}/${capacity} used).`;
        }
      } else {
        let victimIdx = 0;
        if (policy === "fifo") {
          for (let k = 1; k < slots.length; k++) {
            const cand = slots[k];
            const curr = slots[victimIdx];
            if (cand && curr && cand.insertedAt < curr.insertedAt) victimIdx = k;
          }
        } else if (policy === "lru") {
          for (let k = 1; k < slots.length; k++) {
            const cand = slots[k];
            const curr = slots[victimIdx];
            if (cand && curr && cand.lastUsedAt < curr.lastUsedAt) victimIdx = k;
          }
        } else if (policy === "lfu") {
          for (let k = 1; k < slots.length; k++) {
            const cand = slots[k];
            const curr = slots[victimIdx];
            if (
              cand &&
              curr &&
              (cand.frequency < curr.frequency ||
                (cand.frequency === curr.frequency && cand.lastUsedAt < curr.lastUsedAt))
            ) {
              victimIdx = k;
            }
          }
        } else {
          let farthest = -1;
          for (let k = 0; k < slots.length; k++) {
            const slot = slots[k];
            if (!slot) continue;
            const nu = lookupNextUse(positions, slot.page, i);
            if (nu === null) {
              victimIdx = k;
              break;
            }
            if (nu > farthest) {
              farthest = nu;
              victimIdx = k;
            }
          }
        }
        evictedPage = slots[victimIdx]?.page ?? null;
        slots[victimIdx] = {
          page,
          insertedAt: i,
          lastUsedAt: i,
          frequency: 1,
          nextUse: collectSnapshots ? lookupNextUse(positions, page, i) : null,
        };
        if (collectSnapshots) {
          narration = `Request #${i + 1} (Page ${page}): CACHE MISS — ${policy.toUpperCase()} evicted Page ${evictedPage} and loaded Page ${page}.`;
        }
      }
    }

    if (collectSnapshots) {
      const clonedSlots = slots.map((s) => ({
        ...s,
        nextUse: lookupNextUse(positions, s.page, i),
      }));

      const framesAfter = Array.from(
        { length: capacity },
        (_, idx) => clonedSlots[idx]?.page ?? null,
      );
      timeline.push({
        requestIndex: i,
        page,
        outcome,
        evictedPage,
        framesAfter,
      });

      snapshots.push({
        page,
        index: i,
        outcome,
        evictedPage,
        slots: clonedSlots,
        timeline: timeline.map((t) => ({ ...t })),
        hits,
        misses,
        narration,
      });
    }
  }

  return { snapshots, hits, misses };
}

function makeCacheFrame(
  phaseLabel: string,
  narration: string,
  state: Omit<CacheFrameState, "kind">,
  formulaBadge?: string,
): Omit<SimulationStepFrame, "stepIndex"> {
  return {
    phaseLabel,
    narration,
    formulaBadge,
    metrics: {
      hits: state.hits,
      misses: state.misses,
      hitRatePct: state.hitRatePct,
    },
    visualState: {
      kind: "cache",
      ...state,
    },
  };
}

export function runCacheSimulation(rawParams: unknown): SimulationTrace {
  const params = cacheParamsSchema.parse(rawParams ?? {});
  const built = buildCacheStreamWithStatus(params);
  const stream = built.values;
  const positions = buildNextUseIndex(stream);
  const { snapshots, hits, misses } = executeCachePolicy(
    params.policy,
    params.capacity,
    stream,
    positions,
    true,
  );

  let beladyWarning: string | null = null;
  if (params.policy === "fifo" && params.capacity > CACHE_BOUNDS.capacity.min) {
    const prevRun = executeCachePolicy("fifo", params.capacity - 1, stream, positions, false);
    if (misses > prevRun.misses) {
      beladyWarning = `Belady's Anomaly triggered! FIFO with ${params.capacity} frames caused ${misses} faults, MORE than ${prevRun.misses} faults at ${params.capacity - 1} frames!`;
    }
  }

  const frames: SimulationStepFrame[] = [];
  for (const snap of snapshots) {
    const totalSeen = snap.hits + snap.misses;
    const hitRatePct = totalSeen === 0 ? 0 : Math.round((snap.hits / totalSeen) * 100);
    const phaseLabel =
      snap.outcome === "init"
        ? "Initialize"
        : snap.outcome === "hit"
          ? "Cache Hit"
          : snap.evictedPage !== null
            ? `Miss (Evict ${snap.evictedPage})`
            : "Cache Miss";

    pushLazyBoundedFrame(frames, () =>
      makeCacheFrame(
        phaseLabel,
        snap.narration,
        {
          policy: params.policy,
          capacity: params.capacity,
          stream,
          currentIndex: snap.index,
          currentPage: snap.page,
          outcome: snap.outcome,
          evictedPage: snap.evictedPage,
          slots: snap.slots,
          timeline: snap.timeline,
          hits: snap.hits,
          misses: snap.misses,
          hitRatePct,
          beladyWarning: snap.outcome === "init" ? null : beladyWarning,
        },
        totalSeen === 0
          ? `capacity = ${params.capacity} frames`
          : `hitRate = ${snap.hits}/${totalSeen} = ${hitRatePct}%`,
      ),
    );
  }

  const totalRequests = stream.length;
  const finalHitRate = Math.round((hits / totalRequests) * 100);
  const optimalRun =
    params.policy === "optimal"
      ? { misses }
      : executeCachePolicy("optimal", params.capacity, stream, positions, false);

  const insights: string[] = [];
  if (beladyWarning) {
    insights.push(beladyWarning);
  }
  insights.push(
    `${params.policy.toUpperCase()} achieved ${hits}/${totalRequests} hits (${finalHitRate}% hit rate) and ${misses} page faults. Theoretical Optimal (${params.capacity} frames) gets ${optimalRun.misses} fault(s).`,
  );
  if (params.policy === "fifo" && !beladyWarning && params.workload === "belady-anomaly") {
    insights.push(
      `Tip: Try comparing FIFO at 3 frames (9 faults) vs 4 frames (10 faults) on this workload to witness Belady's Anomaly firsthand!`,
    );
  }

  const hitsSeries = frames.map((f) => ({ x: f.stepIndex, y: Number(f.metrics.hits ?? 0) }));
  const missesSeries = frames.map((f) => ({ x: f.stepIndex, y: Number(f.metrics.misses ?? 0) }));

  const meta = {
    fifo: {
      label: "O(1) Queue Eviction",
      best: "O(1) lookup",
      avg: "O(1)",
      worst: "Belady anomaly possible",
      space: "O(k) frames",
    },
    lru: {
      label: "O(1) Hash+DLL Stack Policy",
      best: "O(1)",
      avg: "O(1)",
      worst: "Stack-safe (no anomaly)",
      space: "O(k) frames",
    },
    lfu: {
      label: "Frequency Heap / Bucket",
      best: "O(1)–O(log k)",
      avg: "O(log k)",
      worst: "Cache pollution on old hot items",
      space: "O(k) frames",
    },
    optimal: {
      label: "Offline Oracle (Belady MIN)",
      best: "Upper bound",
      avg: "Requires future trace",
      worst: "Non-causal offline bound",
      space: "O(k) frames",
    },
  }[params.policy];

  return {
    slug: "cache",
    title: "CPU Cache & Page Replacement",
    params,
    inputWarning: built.warning,
    frames,
    summaryMetrics: [
      {
        key: "hits",
        label: "Cache Hits",
        value: hits,
        tone: "success",
        description: "Memory references served directly from cache",
      },
      {
        key: "misses",
        label: "Page Faults (Misses)",
        value: misses,
        tone: beladyWarning ? "danger" : "warning",
        description: "References requiring memory load / eviction",
      },
      {
        key: "hitRatePct",
        label: "Hit Rate",
        value: finalHitRate,
        unit: "%",
        tone: "primary",
        description: "Percentage of requests satisfied in cache",
      },
      {
        key: "optimalMisses",
        label: "Optimal Floor",
        value: optimalRun.misses,
        unit: "faults",
        tone: "default",
        description: "Minimum possible misses at this capacity",
      },
    ],
    complexitySummary: {
      actualOps: misses,
      primaryMetricLabel: "Page Faults",
      theoreticalLabel: meta.label,
      bestCase: meta.best,
      averageCase: meta.avg,
      worstCase: meta.worst,
      spaceComplexity: meta.space,
    },
    chartTitle: "Cumulative Cache Hits vs. Page Faults",
    chartXLabel: "Request Step",
    chartYLabel: "Count",
    chartSeries: [
      makeChartSeries("hits", "Cache Hits", "#0f766e", hitsSeries),
      makeChartSeries("misses", "Page Faults (Misses)", "#dc2626", missesSeries, "5 4"),
    ],
    finalOutcomeSummary: `${params.policy.toUpperCase()} (${params.capacity} frames) finished with ${hits} hits and ${misses} page faults (${finalHitRate}% hit rate).`,
    insights,
    tableColumns: ["Step", "Phase", "Hits", "Faults", "Narration"],
    tableRows: frames.map((f) => [
      f.stepIndex,
      f.phaseLabel,
      Number(f.metrics.hits ?? 0),
      Number(f.metrics.misses ?? 0),
      f.narration,
    ]),
  };
}
