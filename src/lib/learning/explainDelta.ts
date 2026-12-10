import { LAB_REGISTRY } from "@/lib/labs/registry";
import type {
  DifferentialExplanation,
  LabDefinition,
  MetricDelta,
  SimulationTrace,
} from "@/types/lab";

const HIGHER_IS_BETTER_METRICS = new Set(["hits", "hitRatePct"]);
const NEUTRAL_METRICS = new Set([
  "n",
  "idealHeight",
  "theoreticalMax",
  "target",
  "finalValue",
  "foundIndex",
  "pathLength",
]);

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

function formatParamValue(lab: LabDefinition | undefined, key: string, val: unknown): string {
  if (typeof val === "boolean") {
    return val ? "Enabled" : "Disabled";
  }
  const raw = String(val ?? "");
  const spec = lab?.parameters.find((p) => p.key === key);
  if (spec && spec.kind === "select") {
    const matched = spec.options.find((opt) => opt.value === raw);
    if (matched) return matched.label;
  }
  return raw;
}

function buildSortingMechanismNotes(
  lab: LabDefinition,
  before: SimulationTrace,
  after: SimulationTrace,
  changedKeys: Set<string>,
): string[] {
  const notes: string[] = [];
  if (changedKeys.has("algorithm")) {
    notes.push(
      `Algorithm changed from ${formatParamValue(lab, "algorithm", before.params.algorithm)} to ${formatParamValue(lab, "algorithm", after.params.algorithm)}, altering how partitions, shifts, or merges inspect the array.`,
    );
  }
  if (changedKeys.has("pattern") || changedKeys.has("customArray")) {
    notes.push(
      `Input sequence or distribution changed (${formatParamValue(lab, "pattern", before.params.pattern)} → ${formatParamValue(lab, "pattern", after.params.pattern)}): adaptive passes speed up on nearly-sorted data while fixed pivots risk O(n²) skew on sorted/reversed orderings.`,
    );
  }
  if (changedKeys.has("pivotRule")) {
    notes.push(
      `Pivot selection changed (${formatParamValue(lab, "pivotRule", before.params.pivotRule)} → ${formatParamValue(lab, "pivotRule", after.params.pivotRule)}), directly rebalancing Quick Sort partition splits and recursion depth.`,
    );
  }
  if (changedKeys.has("size")) {
    notes.push(
      `Array size n changed (${String(before.params.size)} → ${String(after.params.size)}), scaling total work along the algorithm's O(n), O(n log n), or O(n²) growth curve.`,
    );
  }
  return notes;
}

function buildSearchingMechanismNotes(
  lab: LabDefinition,
  before: SimulationTrace,
  after: SimulationTrace,
  changedKeys: Set<string>,
): string[] {
  const notes: string[] = [];
  if (changedKeys.has("algorithm")) {
    notes.push(
      `Search strategy switched (${formatParamValue(lab, "algorithm", before.params.algorithm)} → ${formatParamValue(lab, "algorithm", after.params.algorithm)}), changing how much of the sorted window is eliminated per probe.`,
    );
  }
  if (changedKeys.has("distribution") || changedKeys.has("customArray")) {
    notes.push(
      `Array distribution updated (${formatParamValue(lab, "distribution", before.params.distribution)} → ${formatParamValue(lab, "distribution", after.params.distribution)}): Binary Search keeps O(log n) bounds regardless of skew, while Interpolation Search degrades under dense value clusters.`,
    );
  }
  if (changedKeys.has("size")) {
    notes.push(
      `Dataset length n changed (${String(before.params.size)} → ${String(after.params.size)}), shifting probe bounds proportionally to log₂(n) vs. linear scan length.`,
    );
  }
  if (changedKeys.has("targetMode") || changedKeys.has("customTarget")) {
    notes.push(
      `Search target changed (${formatParamValue(lab, "targetMode", before.params.targetMode)} → ${formatParamValue(lab, "targetMode", after.params.targetMode)}): missing targets or edge keys force worst-case search convergence before terminating.`,
    );
  }
  return notes;
}

function buildPathfindingMechanismNotes(
  lab: LabDefinition,
  before: SimulationTrace,
  after: SimulationTrace,
  changedKeys: Set<string>,
): string[] {
  const notes: string[] = [];
  if (changedKeys.has("algorithm")) {
    notes.push(
      `Search rule changed (${formatParamValue(lab, "algorithm", before.params.algorithm)} → ${formatParamValue(lab, "algorithm", after.params.algorithm)}): hop-only BFS, LIFO DFS, weighted Dijkstra, and heuristic A* prioritize frontier nodes differently.`,
    );
  }
  if (
    changedKeys.has("terrain") ||
    changedKeys.has("customWalls") ||
    changedKeys.has("customWeights")
  ) {
    notes.push(
      `Map obstacles or terrain weights updated (${formatParamValue(lab, "terrain", before.params.terrain)} → ${formatParamValue(lab, "terrain", after.params.terrain)}), altering bottlenecks, 5× mud penalties, and reachable shortest routes.`,
    );
  }
  if (changedKeys.has("heuristicWeight") || changedKeys.has("allowDiagonal")) {
    notes.push(
      `Movement geometry or heuristic weight w changed, adjusting frontier ordering f(n) = g(n) + w·h(n) and cost optimality.`,
    );
  }
  return notes;
}

function buildRecursionMechanismNotes(
  lab: LabDefinition,
  before: SimulationTrace,
  after: SimulationTrace,
  changedKeys: Set<string>,
): string[] {
  const notes: string[] = [];
  if (changedKeys.has("strategy")) {
    notes.push(
      `Execution strategy switched (${formatParamValue(lab, "strategy", before.params.strategy)} → ${formatParamValue(lab, "strategy", after.params.strategy)}), collapsing duplicate recursive branches into O(1) memo hits or iterative table reads at stack depth 1.`,
    );
  }
  if (changedKeys.has("n") || changedKeys.has("problem")) {
    notes.push(
      `Problem or input n changed (${formatParamValue(lab, "problem", before.params.problem)} n=${String(before.params.n)} → ${formatParamValue(lab, "problem", after.params.problem)} n=${String(after.params.n)}): naive trees expand exponentially with n, while memoized/tabulated runs scale with unique states.`,
    );
  }
  return notes;
}

function buildTreesMechanismNotes(
  lab: LabDefinition,
  before: SimulationTrace,
  after: SimulationTrace,
  changedKeys: Set<string>,
): string[] {
  const notes: string[] = [];
  if (changedKeys.has("mode")) {
    notes.push(
      `Tree balancing mode switched (${formatParamValue(lab, "mode", before.params.mode)} → ${formatParamValue(lab, "mode", after.params.mode)}), enabling/disabling AVL rotations whenever |balance factor| exceeds 1.`,
    );
  }
  if (changedKeys.has("workload") || changedKeys.has("size") || changedKeys.has("customSequence")) {
    notes.push(
      `Key insertion workload changed (${formatParamValue(lab, "workload", before.params.workload)} → ${formatParamValue(lab, "workload", after.params.workload)}): monotone sequences skew plain BSTs toward height n unless AVL rotations re-center subtrees.`,
    );
  }
  if (changedKeys.has("searchMode") || changedKeys.has("customSearch")) {
    notes.push(
      `Lookup key changed (${formatParamValue(lab, "searchMode", before.params.searchMode)} → ${formatParamValue(lab, "searchMode", after.params.searchMode)}), traversing down to the matching key depth or a null leaf on miss.`,
    );
  }
  return notes;
}

function buildCacheMechanismNotes(
  lab: LabDefinition,
  before: SimulationTrace,
  after: SimulationTrace,
  changedKeys: Set<string>,
): string[] {
  const notes: string[] = [];
  if (changedKeys.has("policy")) {
    notes.push(
      `Eviction policy switched (${formatParamValue(lab, "policy", before.params.policy)} → ${formatParamValue(lab, "policy", after.params.policy)}), changing whether arrival age, recency, frequency, or clairvoyant next-use chooses the victim frame.`,
    );
  }
  if (changedKeys.has("capacity")) {
    notes.push(
      `Cache capacity changed (${String(before.params.capacity)} → ${String(after.params.capacity)} frames): under stack policies (LRU/Optimal) page faults never increase with capacity, whereas FIFO can trigger Belady's Anomaly.`,
    );
  }
  if (changedKeys.has("workload") || changedKeys.has("customStream")) {
    notes.push(
      `Memory access trace updated (${formatParamValue(lab, "workload", before.params.workload)} → ${formatParamValue(lab, "workload", after.params.workload)}), shifting working-set locality and page-fault frequency.`,
    );
  }
  return notes;
}

function buildCausalMechanismNotes(
  before: SimulationTrace,
  after: SimulationTrace,
  changedKeys: Set<string>,
): string[] {
  const lab = LAB_REGISTRY[after.slug];
  let notes: string[] = [];

  if (after.slug === "sorting") {
    notes = buildSortingMechanismNotes(lab, before, after, changedKeys);
  } else if (after.slug === "searching") {
    notes = buildSearchingMechanismNotes(lab, before, after, changedKeys);
  } else if (after.slug === "pathfinding") {
    notes = buildPathfindingMechanismNotes(lab, before, after, changedKeys);
  } else if (after.slug === "recursion-dp") {
    notes = buildRecursionMechanismNotes(lab, before, after, changedKeys);
  } else if (after.slug === "trees") {
    notes = buildTreesMechanismNotes(lab, before, after, changedKeys);
  } else if (after.slug === "cache") {
    notes = buildCacheMechanismNotes(lab, before, after, changedKeys);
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
    const prevRaw = before.params[key];
    const nextRaw = after.params[key];
    if (String(prevRaw ?? "") !== String(nextRaw ?? "")) {
      changedKeys.add(key);
      changedInputs.push({
        key,
        label: labelMap.get(key) ?? key,
        before: formatParamValue(lab, key, prevRaw),
        after: formatParamValue(lab, key, nextRaw),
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
