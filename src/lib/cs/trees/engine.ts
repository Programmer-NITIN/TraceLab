import {
  atOr,
  makeChartSeries,
  parseBoundedIntListWithStatus,
  pushBoundedFrame,
  shuffleArray,
} from "@/lib/cs/shared";
import type {
  SimulationStepFrame,
  SimulationTrace,
  TreeNodeVisual,
  TreesFrameState,
} from "@/types/lab";
import { TREES_BOUNDS, treesParamsSchema, type TreesParams } from "./schema";

interface InternalNode {
  id: string;
  value: number;
  left: InternalNode | null;
  right: InternalNode | null;
  height: number;
}

export function buildTreeSequenceWithStatus(params: TreesParams): {
  values: number[];
  warning?: string;
} {
  if (params.workload === "custom") {
    const parsed = parseBoundedIntListWithStatus(params.customSequence, {
      minLen: TREES_BOUNDS.customSequence.minLen,
      maxLen: TREES_BOUNDS.customSequence.maxLen,
      minVal: TREES_BOUNDS.customSequence.minVal,
      maxVal: TREES_BOUNDS.customSequence.maxVal,
      fallback: [10, 20, 30, 40, 50, 60, 70, 80, 90],
    });
    const deduped = [...new Set(parsed.values)];
    const hadDupes = deduped.length < parsed.values.length;
    let paddedMin = false;
    let candidate = 10;
    while (deduped.length < TREES_BOUNDS.customSequence.minLen && candidate <= 99) {
      if (!deduped.includes(candidate)) {
        deduped.push(candidate);
        paddedMin = true;
      }
      candidate += 5;
    }
    const warning =
      parsed.warning ??
      (paddedMin
        ? "Duplicate keys were removed and padded to at least 3 distinct keys because BST/AVL keys must be unique."
        : hadDupes
          ? "Duplicate keys were removed because BST/AVL keys must be unique."
          : undefined);
    return { values: deduped, warning };
  }
  const n = params.size;
  if (params.workload === "ascending-sorted") {
    return { values: Array.from({ length: n }, (_, i) => (i + 1) * 10) };
  }
  if (params.workload === "descending-sorted") {
    return { values: Array.from({ length: n }, (_, i) => (n - i) * 10) };
  }
  if (params.workload === "zigzag-rotations") {
    const base = [50, 20, 75, 10, 35, 25, 65, 85, 70, 5, 15, 30, 40, 60, 95];
    return { values: base.slice(0, n) };
  }
  const vals = Array.from({ length: n }, (_, i) => (i + 1) * 10);
  return { values: shuffleArray(vals, n * 53 + 11) };
}

export function buildTreeSequence(params: TreesParams): number[] {
  return buildTreeSequenceWithStatus(params).values;
}

function getHeight(node: InternalNode | null): number {
  return node ? node.height : 0;
}

function updateHeight(node: InternalNode): void {
  node.height = 1 + Math.max(getHeight(node.left), getHeight(node.right));
}

function balanceFactor(node: InternalNode | null): number {
  return node ? getHeight(node.left) - getHeight(node.right) : 0;
}

function rotateRight(y: InternalNode): InternalNode {
  const x = y.left;
  if (!x) return y;
  const t2 = x.right;
  x.right = y;
  y.left = t2;
  updateHeight(y);
  updateHeight(x);
  return x;
}

function rotateLeft(x: InternalNode): InternalNode {
  const y = x.right;
  if (!y) return x;
  const t2 = y.left;
  y.left = x;
  x.right = t2;
  updateHeight(x);
  updateHeight(y);
  return y;
}

function serializeTreeLayout(root: InternalNode | null): TreeNodeVisual[] {
  if (!root) return [];
  const inOrder: InternalNode[] = [];
  const depthMap = new Map<string, number>();

  function traverse(node: InternalNode | null, depth: number): void {
    if (!node) return;
    traverse(node.left, depth + 1);
    inOrder.push(node);
    depthMap.set(node.id, depth);
    traverse(node.right, depth + 1);
  }
  traverse(root, 0);

  const count = inOrder.length;
  const maxDepth = Math.max(1, ...depthMap.values());
  const canvasWidth = count > 9 ? count * 64 : 640;
  const span = canvasWidth - 96;
  const xMap = new Map<string, number>();
  inOrder.forEach((node, idx) => {
    const x = count === 1 ? canvasWidth / 2 : 48 + (idx / (count - 1)) * span;
    xMap.set(node.id, Math.round(x));
  });

  const visualNodes: TreeNodeVisual[] = [];
  function collect(node: InternalNode | null): void {
    if (!node) return;
    const depth = depthMap.get(node.id) ?? 0;
    const y = 38 + (depth / maxDepth) * 224;
    visualNodes.push({
      id: node.id,
      value: node.value,
      x: xMap.get(node.id) ?? 320,
      y: Math.round(y),
      leftId: node.left?.id ?? null,
      rightId: node.right?.id ?? null,
      height: node.height,
      balanceFactor: balanceFactor(node),
      state: "normal",
    });
    collect(node.left);
    collect(node.right);
  }
  collect(root);
  return visualNodes;
}

function applyHighlights(
  baseNodes: readonly TreeNodeVisual[],
  highlights: Map<string, TreeNodeVisual["state"]>,
): TreeNodeVisual[] {
  return baseNodes.map((n) => ({
    ...n,
    state: highlights.get(n.id) ?? "normal",
  }));
}

function makeTreeFrame(
  phaseLabel: string,
  narration: string,
  state: Omit<TreesFrameState, "kind">,
  formulaBadge?: string,
): Omit<SimulationStepFrame, "stepIndex"> {
  return {
    phaseLabel,
    narration,
    formulaBadge,
    metrics: {
      treeHeight: state.treeHeight,
      rotationsCount: state.rotationsCount,
      comparisons: state.comparisons,
    },
    visualState: {
      kind: "trees",
      ...state,
    },
  };
}

export function runTreesSimulation(rawParams: unknown): SimulationTrace {
  const params = treesParamsSchema.parse(rawParams ?? {});
  const built = buildTreeSequenceWithStatus(params);
  const sequence = built.values;
  const frames: SimulationStepFrame[] = [];

  let root: InternalNode | null = null;
  let comparisons = 0;
  let rotationsCount = 0;
  let insertedCount = 0;
  let seqId = 0;

  pushBoundedFrame(
    frames,
    makeTreeFrame(
      "Empty Tree",
      `Initialized empty ${params.mode === "avl-balanced" ? "AVL" : "BST"} for ${sequence.length} keys: [${sequence.join(", ")}].`,
      {
        mode: params.mode,
        nodes: [],
        rootId: null,
        insertedCount: 0,
        treeHeight: 0,
        idealMinHeight: 0,
        rotationsCount: 0,
        comparisons: 0,
        lastRotation: null,
        searchResult: "idle",
      },
      "bf = height(L) - height(R)",
    ),
  );

  function insertNode(
    node: InternalNode | null,
    key: number,
    highlights: Map<string, TreeNodeVisual["state"]>,
    rotationLog: string[],
  ): InternalNode {
    if (!node) {
      const created: InternalNode = {
        id: `t-${seqId++}`,
        value: key,
        left: null,
        right: null,
        height: 1,
      };
      highlights.set(created.id, "inserted");
      return created;
    }

    comparisons += 1;
    if (key < node.value) {
      node.left = insertNode(node.left, key, highlights, rotationLog);
    } else if (key > node.value) {
      node.right = insertNode(node.right, key, highlights, rotationLog);
    } else {
      highlights.set(node.id, "active");
      return node;
    }

    updateHeight(node);

    if (params.mode === "avl-balanced") {
      const bf = balanceFactor(node);
      if (bf > 1 && node.left && key < node.left.value) {
        rotationsCount += 1;
        rotationLog.push(`LL Right-Rotate @ ${node.value}`);
        const rotated = rotateRight(node);
        highlights.set(rotated.id, "rotated");
        return rotated;
      }
      if (bf < -1 && node.right && key > node.right.value) {
        rotationsCount += 1;
        rotationLog.push(`RR Left-Rotate @ ${node.value}`);
        const rotated = rotateLeft(node);
        highlights.set(rotated.id, "rotated");
        return rotated;
      }
      if (bf > 1 && node.left && key > node.left.value) {
        rotationsCount += 2;
        rotationLog.push(`LR Double-Rotate @ ${node.value}`);
        node.left = rotateLeft(node.left);
        const rotated = rotateRight(node);
        highlights.set(rotated.id, "rotated");
        return rotated;
      }
      if (bf < -1 && node.right && key < node.right.value) {
        rotationsCount += 2;
        rotationLog.push(`RL Double-Rotate @ ${node.value}`);
        node.right = rotateRight(node.right);
        const rotated = rotateLeft(node);
        highlights.set(rotated.id, "rotated");
        return rotated;
      }
    }

    return node;
  }

  let cachedLayout: TreeNodeVisual[] = [];

  for (const key of sequence) {
    const highlights = new Map<string, TreeNodeVisual["state"]>();
    const rotationLog: string[] = [];
    root = insertNode(root, key, highlights, rotationLog);
    insertedCount += 1;
    const h = getHeight(root);
    const ideal = Math.floor(Math.log2(insertedCount)) + 1;
    const rotSummary = rotationLog.length > 0 ? rotationLog.join(", ") : null;
    cachedLayout = serializeTreeLayout(root);

    pushBoundedFrame(
      frames,
      makeTreeFrame(
        rotSummary ? "Insert + Rebalance" : "Insert",
        rotSummary
          ? `Inserted ${key} → triggered ${rotSummary}, keeping height at ${h} (ideal min ${ideal}).`
          : `Inserted ${key}: tree height is now ${h} (ideal balanced height ${ideal}).`,
        {
          mode: params.mode,
          nodes: applyHighlights(cachedLayout, highlights),
          rootId: root?.id ?? null,
          insertedCount,
          treeHeight: h,
          idealMinHeight: ideal,
          rotationsCount,
          comparisons,
          lastRotation: rotSummary,
          searchResult: "idle",
        },
        rotSummary ?? `height=${h} (ideal ${ideal})`,
      ),
    );
  }

  if (params.searchMode !== "none" && root) {
    const target =
      params.searchMode === "last-inserted"
        ? atOr(sequence, sequence.length - 1, 10)
        : params.searchMode === "missing"
          ? Math.max(...sequence) + 5
          : params.customSearch;

    let curr: InternalNode | null = root;
    let found = false;
    const h = getHeight(root);
    const ideal = Math.floor(Math.log2(Math.max(1, insertedCount))) + 1;

    while (curr) {
      comparisons += 1;
      const highlights = new Map<string, TreeNodeVisual["state"]>();
      highlights.set(curr.id, curr.value === target ? "found" : "active");

      if (curr.value === target) {
        found = true;
        pushBoundedFrame(
          frames,
          makeTreeFrame(
            "Lookup Found",
            `Found search key ${target} at node ${curr.value} (total comparisons: ${comparisons}).`,
            {
              mode: params.mode,
              nodes: applyHighlights(cachedLayout, highlights),
              rootId: root.id,
              insertedCount,
              treeHeight: h,
              idealMinHeight: ideal,
              rotationsCount,
              comparisons,
              lastRotation: null,
              searchResult: "found",
            },
            `${target} === ${curr.value} (FOUND)`,
          ),
        );
        break;
      }

      const nextDir = target < curr.value ? "left" : "right";
      pushBoundedFrame(
        frames,
        makeTreeFrame(
          "Lookup Step",
          `Comparing ${target} vs ${curr.value} → branch ${nextDir}.`,
          {
            mode: params.mode,
            nodes: applyHighlights(cachedLayout, highlights),
            rootId: root.id,
            insertedCount,
            treeHeight: h,
            idealMinHeight: ideal,
            rotationsCount,
            comparisons,
            lastRotation: null,
            searchResult: "idle",
          },
          `${target} ${target < curr.value ? "<" : ">"} ${curr.value} → ${nextDir}`,
        ),
      );
      curr = target < curr.value ? curr.left : curr.right;
    }

    if (!found) {
      pushBoundedFrame(
        frames,
        makeTreeFrame(
          "Lookup Not Found",
          `Reached null leaf — key ${target} is not in the tree (total comparisons: ${comparisons}).`,
          {
            mode: params.mode,
            nodes: cachedLayout,
            rootId: root.id,
            insertedCount,
            treeHeight: h,
            idealMinHeight: ideal,
            rotationsCount,
            comparisons,
            lastRotation: null,
            searchResult: "not-found",
          },
          `${target} not found`,
        ),
      );
    }
  }

  const finalHeight = getHeight(root);
  const idealHeight = Math.floor(Math.log2(Math.max(1, insertedCount))) + 1;

  const insights: string[] = [];
  if (params.mode === "unbalanced-bst" && finalHeight >= insertedCount - 1) {
    insights.push(
      `Degenerate BST chain! Sorted insertion skewed height to ${finalHeight} (nearly n=${insertedCount}, vs ideal ${idealHeight}), reducing lookup speed to O(n). Switch to AVL Mode to watch rotations fix it!`,
    );
  } else if (params.mode === "avl-balanced" && rotationsCount > 0) {
    insights.push(
      `AVL self-balancing performed ${rotationsCount} rotation(s) to cap height at ${finalHeight} (close to ideal ⌊log₂ n⌋ + 1 = ${idealHeight}), guaranteeing O(log n) lookup.`,
    );
  } else {
    insights.push(
      `Tree built with ${insertedCount} keys, final height ${finalHeight} (ideal ${idealHeight}), and ${comparisons} total comparisons.`,
    );
  }

  const heightSeries = frames.map((f) => ({
    x: f.stepIndex,
    y: Number(f.metrics.treeHeight ?? 0),
  }));
  const idealSeries = frames.map((f) => {
    const count = f.visualState.kind === "trees" ? f.visualState.nodes.length : 0;
    return {
      x: f.stepIndex,
      y: count === 0 ? 0 : Math.floor(Math.log2(count)) + 1,
    };
  });

  const isAvl = params.mode === "avl-balanced";

  return {
    slug: "trees",
    title: "Binary Search Trees & AVL Rotations",
    params,
    inputWarning: built.warning,
    frames,
    summaryMetrics: [
      {
        key: "treeHeight",
        label: "Final Tree Height",
        value: finalHeight,
        tone: finalHeight > idealHeight + 1 ? "danger" : "success",
        description: "Longest root-to-leaf node count",
      },
      {
        key: "idealHeight",
        label: "Ideal Height ⌊log₂n⌋+1",
        value: idealHeight,
        tone: "default",
        description: "Theoretical balanced height for n nodes",
      },
      {
        key: "rotationsCount",
        label: "AVL Rotations",
        value: rotationsCount,
        tone: "primary",
        description: "Single/double tree rotations executed",
      },
      {
        key: "comparisons",
        label: "Key Comparisons",
        value: comparisons,
        tone: "warning",
        description: "Total node comparisons across inserts + lookup",
      },
    ],
    complexitySummary: {
      actualOps: comparisons,
      primaryMetricLabel: "Comparisons",
      theoreticalLabel: isAvl ? "Balanced O(log n)" : "Unbalanced O(n) worst / O(log n) avg",
      bestCase: "O(log n)",
      averageCase: "O(log n)",
      worstCase: isAvl ? "O(log n)" : "O(n)",
      spaceComplexity: "O(n)",
    },
    chartTitle: "Actual Tree Height vs. Balanced Logarithmic Bound",
    chartXLabel: "Step",
    chartYLabel: "Height",
    chartSeries: [
      makeChartSeries("height", "Actual Tree Height", "#1d4ed8", heightSeries),
      makeChartSeries("ideal", "Ideal Balanced Height", "#0f766e", idealSeries, "5 4"),
    ],
    finalOutcomeSummary: `${isAvl ? "AVL" : "Unbalanced BST"} built ${insertedCount} nodes at height ${finalHeight} (${rotationsCount} rotations, ${comparisons} comparisons).`,
    insights,
    tableColumns: ["Step", "Phase", "Height", "Rotations", "Narration"],
    tableRows: frames.map((f) => [
      f.stepIndex,
      f.phaseLabel,
      Number(f.metrics.treeHeight ?? 0),
      Number(f.metrics.rotationsCount ?? 0),
      f.narration,
    ]),
  };
}
