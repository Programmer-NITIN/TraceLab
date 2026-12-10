import { LAB_REGISTRY } from "@/lib/labs/registry";
import type { DifferentialExplanation, MetricDelta, SimulationTrace } from "@/types/lab";

const HIGHER_IS_BETTER_METRICS = new Set(["hits", "hitRatePct"]);
const NEUTRAL_METRICS = new Set(["n", "idealHeight", "theoreticalMax", "target"]);

export function formatMetricDeltaBadge(m: MetricDelta): {
  text: string;
  tone: "positive" | "negative" | "neutral";
  colorClass: string;
} {
  const pctSuffix =
    m.percentChange !== null ? ` (${m.percentChange > 0 ? "+" : ""}${m.percentChange}%)` : "";
  const text = `${m.delta > 0 ? `+${m.delta}` : m.delta}${pctSuffix}`;

  if (m.delta === 0 || m.higherIsBetter === null) {
    return { text, tone: "neutral", colorClass: "text-slate-300" };
  }
  const higherIsGood = m.higherIsBetter ?? false;
  const improved = higherIsGood ? m.delta > 0 : m.delta < 0;
  return improved
    ? { text, tone: "positive", colorClass: "text-emerald-300" }
    : { text, tone: "negative", colorClass: "text-amber-300" };
}

function formatParamValue(val: unknown): string {
  if (typeof val === "boolean") {
    return val ? "Enabled" : "Disabled";
  }
  return String(val ?? "");
}

function buildCausalMechanismNotes(
  before: SimulationTrace,
  after: SimulationTrace,
  changedKeys: Set<string>,
): string[] {
  const notes: string[] = [];
  const slug = after.slug;

  if (slug === "sorting") {
    if (changedKeys.has("algorithm")) {
      notes.push(
        `Algorithm changed from ${String(before.params.algorithm)} to ${String(after.params.algorithm)}, altering how partitions, shifts, or merges inspect the array.`,
      );
    }
    if (changedKeys.has("pattern")) {
      notes.push(
        `Input distribution changed (${String(before.params.pattern)} → ${String(after.params.pattern)}): adaptive algorithms speed up on nearly-sorted data, while unrandomized pivots suffer on ordered data.`,
      );
    }
    if (changedKeys.has("pivotRule")) {
      notes.push(
        `Pivot selection changed (${String(before.params.pivotRule)} → ${String(after.params.pivotRule)}), directly shifting partition balance and recursion depth.`,
      );
    }
    if (changedKeys.has("size")) {
      notes.push(
        `Array size n changed (${String(before.params.size)} → ${String(after.params.size)}), scaling total work along the algorithm's O(n), O(n log n), or O(n²) curve.`,
      );
    }
  } else if (slug === "searching") {
    if (changedKeys.has("algorithm")) {
      notes.push(
        `Search strategy switched (${String(before.params.algorithm)} → ${String(after.params.algorithm)}), changing how much of the sorted window is eliminated per probe.`,
      );
    }
    if (changedKeys.has("distribution")) {
      notes.push(
        `Value distribution changed (${String(before.params.distribution)} → ${String(after.params.distribution)}): index-based Binary Search ignores value skew, while Interpolation Search relies on linear spacing.`,
      );
    }
  } else if (slug === "pathfinding") {
    if (changedKeys.has("algorithm")) {
      notes.push(
        `Search rule changed (${String(before.params.algorithm)} → ${String(after.params.algorithm)}): switching between hop-only BFS, LIFO DFS, weighted Dijkstra, and heuristic A* changes both nodes expanded and path optimality.`,
      );
    }
    if (changedKeys.has("heuristicWeight") || changedKeys.has("allowDiagonal")) {
      notes.push(
        `Movement geometry or heuristic weight w changed, adjusting frontier ordering f(n) = g(n) + w·h(n).`,
      );
    }
  } else if (slug === "recursion-dp") {
    if (changedKeys.has("strategy")) {
      notes.push(
        `Execution strategy switched (${String(before.params.strategy)} → ${String(after.params.strategy)}), turning duplicate recursive subtrees into O(1) cache hits or iterative table lookups.`,
      );
    }
    if (changedKeys.has("n") || changedKeys.has("problem")) {
      notes.push(
        `Problem or size n changed: naive trees grow exponentially with n, whereas memoized/tabulated runs scale linearly with unique states.`,
      );
    }
  } else if (slug === "trees") {
    if (changedKeys.has("mode")) {
      notes.push(
        `Tree balancing mode switched (${String(before.params.mode)} → ${String(after.params.mode)}), enabling/disabling AVL rotations whenever |balance factor| exceeds 1.`,
      );
    }
    if (changedKeys.has("workload") || changedKeys.has("size")) {
      notes.push(
        `Key sequence changed: sorted insertions create linear skew in plain BSTs unless self-balancing rotations re-center the root.`,
      );
    }
  } else if (slug === "cache") {
    if (changedKeys.has("policy")) {
      notes.push(
        `Eviction policy switched (${String(before.params.policy)} → ${String(after.params.policy)}), changing whether arrival age, recency, frequency, or future distance decides the victim frame.`,
      );
    }
    if (changedKeys.has("capacity")) {
      notes.push(
        `Cache frame capacity changed (${String(before.params.capacity)} → ${String(after.params.capacity)}). Under stack policies (LRU/Optimal) faults never increase with capacity; under FIFO, Belady's Anomaly can occur!`,
      );
    }
  }

  if (notes.length === 0) {
    notes.push(
      "Modified input configuration updated the execution trace and summary metrics deterministically.",
    );
  }
  return notes;
}

/**
 * Computes a deterministic differential causal explanation between a prior run and the current run.
 */
export function explainSimulationDelta(
  before: SimulationTrace | null,
  after: SimulationTrace,
): DifferentialExplanation {
  if (!before || before.slug !== after.slug) {
    return {
      hasComparison: false,
      changedInputs: [],
      metricDeltas: [],
      headline: "Baseline Run Recorded",
      causalExplanation:
        "Adjust any variable (algorithm, input distribution, capacity, or tree balancing) to see a step-by-step causal explanation of why the outcome changed.",
      mechanisms: after.insights,
    };
  }

  const lab = LAB_REGISTRY[after.slug];
  const labelMap = new Map(lab.parameters.map((spec) => [spec.key, spec.label]));

  const changedInputs: DifferentialExplanation["changedInputs"] = [];
  const changedKeys = new Set<string>();
  const allKeys = new Set([...Object.keys(before.params), ...Object.keys(after.params)]);
  for (const key of allKeys) {
    const prevVal = formatParamValue(before.params[key]);
    const nextVal = formatParamValue(after.params[key]);
    if (prevVal !== nextVal) {
      changedKeys.add(key);
      changedInputs.push({
        key,
        label: labelMap.get(key) ?? key,
        before: prevVal,
        after: nextVal,
      });
    }
  }

  const metricDeltas: MetricDelta[] = [];
  for (const afterMetric of after.summaryMetrics) {
    const beforeMetric = before.summaryMetrics.find((m) => m.key === afterMetric.key);
    if (
      beforeMetric &&
      typeof beforeMetric.value === "number" &&
      typeof afterMetric.value === "number"
    ) {
      const delta = Number((afterMetric.value - beforeMetric.value).toFixed(2));
      const percentChange =
        beforeMetric.value === 0
          ? null
          : Math.round(
              ((afterMetric.value - beforeMetric.value) / Math.abs(beforeMetric.value)) * 100,
            );
      metricDeltas.push({
        key: afterMetric.key,
        label: afterMetric.label,
        before: beforeMetric.value,
        after: afterMetric.value,
        delta,
        percentChange,
        higherIsBetter: NEUTRAL_METRICS.has(afterMetric.key)
          ? null
          : HIGHER_IS_BETTER_METRICS.has(afterMetric.key),
      });
    }
  }

  if (changedInputs.length === 0) {
    return {
      hasComparison: false,
      changedInputs: [],
      metricDeltas,
      headline: "Identical Configuration",
      causalExplanation:
        "Both runs use the exact same deterministic inputs, producing identical metrics and execution steps.",
      mechanisms: after.insights,
    };
  }

  const primaryDelta = metricDeltas[0];
  const changeList = changedInputs.map((c) => `${c.label} (${c.before} → ${c.after})`).join(", ");
  const deltaSnippet = primaryDelta
    ? `${primaryDelta.label} shifted from ${primaryDelta.before} to ${primaryDelta.after} (${primaryDelta.delta > 0 ? `+${primaryDelta.delta}` : primaryDelta.delta}${primaryDelta.percentChange !== null ? `, ${primaryDelta.percentChange > 0 ? "+" : ""}${primaryDelta.percentChange}%` : ""}).`
    : after.finalOutcomeSummary;

  const mechanisms = buildCausalMechanismNotes(before, after, changedKeys);

  return {
    hasComparison: true,
    changedInputs,
    metricDeltas,
    headline: `Changed ${changedInputs.map((c) => c.label).join(" & ")}`,
    causalExplanation: `Changing ${changeList} caused: ${deltaSnippet}`,
    mechanisms,
  };
}
