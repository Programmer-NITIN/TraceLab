import { makeChartSeries, pushBoundedFrame } from "@/lib/cs/shared";
import type {
  PathfindingFrameState,
  PathfindingFrontierItem,
  SimulationStepFrame,
  SimulationTrace,
} from "@/types/lab";
import { PATHFINDING_GRID, pathfindingParamsSchema, type PathfindingParams } from "./schema";

export function coordKey(row: number, col: number): string {
  return `${row},${col}`;
}

function parseCoordList(raw: string, startKey: string, goalKey: string): string[] {
  const result = new Set<string>();
  for (const part of raw.split(";")) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const pieces = trimmed.split(",").map((s) => Number(s.trim()));
    if (pieces.length !== 2) continue;
    const [r, c] = pieces;
    if (
      r !== undefined &&
      c !== undefined &&
      Number.isInteger(r) &&
      Number.isInteger(c) &&
      r >= 0 &&
      r < PATHFINDING_GRID.rows &&
      c >= 0 &&
      c < PATHFINDING_GRID.cols
    ) {
      const k = coordKey(r, c);
      if (k !== startKey && k !== goalKey) {
        result.add(k);
      }
    }
  }
  return [...result].sort();
}

export function getTerrainTopology(params: PathfindingParams): {
  walls: Set<string>;
  weights: Map<string, number>;
} {
  const startKey = coordKey(...PATHFINDING_GRID.start);
  const goalKey = coordKey(...PATHFINDING_GRID.goal);
  const walls = new Set<string>();
  const weights = new Map<string, number>();

  if (params.terrain === "custom") {
    for (const k of parseCoordList(params.customWalls, startKey, goalKey)) {
      walls.add(k);
    }
    for (const k of parseCoordList(params.customWeights, startKey, goalKey)) {
      if (!walls.has(k)) {
        weights.set(k, 5);
      }
    }
    return { walls, weights };
  }

  if (params.terrain === "weighted-swamp") {
    for (let r = 1; r <= 6; r++) {
      for (let c = 4; c <= 5; c++) {
        const k = coordKey(r, c);
        if (k !== startKey && k !== goalKey) {
          weights.set(k, 5);
        }
      }
    }
    walls.add("0,4");
    walls.add("0,5");
    return { walls, weights };
  }

  if (params.terrain === "u-trap") {
    const coords: ReadonlyArray<[number, number]> = [
      [1, 5],
      [2, 5],
      [3, 5],
      [4, 5],
      [5, 5],
      [1, 4],
      [1, 3],
      [5, 4],
      [5, 3],
    ];
    for (const [r, c] of coords) {
      walls.add(coordKey(r, c));
    }
    return { walls, weights };
  }

  if (params.terrain === "labyrinth") {
    const coords: ReadonlyArray<[number, number]> = [
      [0, 3],
      [1, 3],
      [2, 3],
      [3, 3],
      [4, 3],
      [5, 3],
      [2, 6],
      [3, 6],
      [4, 6],
      [5, 6],
      [6, 6],
      [7, 6],
    ];
    for (const [r, c] of coords) {
      walls.add(coordKey(r, c));
    }
    return { walls, weights };
  }

  const openCoords: ReadonlyArray<[number, number]> = [
    [2, 4],
    [3, 4],
    [4, 4],
  ];
  for (const [r, c] of openCoords) {
    walls.add(coordKey(r, c));
  }
  return { walls, weights };
}

function heuristic(r1: number, c1: number, r2: number, c2: number, diagonal: boolean): number {
  const dr = Math.abs(r1 - r2);
  const dc = Math.abs(c1 - c2);
  if (!diagonal) {
    return dr + dc;
  }
  return Math.max(dr, dc) + 0.4 * Math.min(dr, dc);
}

interface QueueEntry {
  key: string;
  row: number;
  col: number;
  g: number;
  h: number;
  f: number;
  seq: number;
  parentKey?: string;
}

function compareEntries(a: QueueEntry, b: QueueEntry): number {
  return a.f - b.f || a.h - b.h || a.seq - b.seq;
}

class BinaryMinHeap<T> {
  private readonly data: T[] = [];
  private readonly compare: (a: T, b: T) => number;

  constructor(compare: (a: T, b: T) => number) {
    this.compare = compare;
  }

  get size(): number {
    return this.data.length;
  }

  push(item: T): void {
    this.data.push(item);
    let idx = this.data.length - 1;
    while (idx > 0) {
      const parentIdx = Math.floor((idx - 1) / 2);
      const curr = this.data[idx];
      const parent = this.data[parentIdx];
      if (!curr || !parent || this.compare(curr, parent) >= 0) break;
      this.data[idx] = parent;
      this.data[parentIdx] = curr;
      idx = parentIdx;
    }
  }

  pop(): T | undefined {
    const first = this.data[0];
    if (first === undefined) return undefined;
    const last = this.data.pop();
    if (this.data.length > 0 && last !== undefined) {
      this.data[0] = last;
      let idx = 0;
      const len = this.data.length;
      while (true) {
        const left = idx * 2 + 1;
        const right = idx * 2 + 2;
        let smallest = idx;
        const leftVal = this.data[left];
        const rightVal = this.data[right];
        const smallVal = this.data[smallest];
        if (left < len && leftVal && smallVal && this.compare(leftVal, smallVal) < 0) {
          smallest = left;
        }
        const updatedSmall = this.data[smallest];
        if (right < len && rightVal && updatedSmall && this.compare(rightVal, updatedSmall) < 0) {
          smallest = right;
        }
        if (smallest === idx) break;
        const currVal = this.data[idx];
        const swapVal = this.data[smallest];
        if (!currVal || !swapVal) break;
        this.data[idx] = swapVal;
        this.data[smallest] = currVal;
        idx = smallest;
      }
    }
    return first;
  }
}

function makePathFrame(
  phaseLabel: string,
  narration: string,
  state: Omit<PathfindingFrameState, "kind">,
  formulaBadge?: string,
): Omit<SimulationStepFrame, "stepIndex"> {
  return {
    phaseLabel,
    narration,
    formulaBadge,
    metrics: {
      nodesExpanded: state.nodesExpanded,
      frontierSize: state.frontier.length,
      pathCost: state.pathCost ?? 0,
    },
    visualState: {
      kind: "pathfinding",
      ...state,
    },
  };
}

export function runPathfindingSimulation(rawParams: unknown): SimulationTrace {
  const params = pathfindingParamsSchema.parse(rawParams ?? {});
  const { rows, cols, start, goal } = PATHFINDING_GRID;
  const startKey = coordKey(start[0], start[1]);
  const goalKey = coordKey(goal[0], goal[1]);
  const { walls, weights } = getTerrainTopology(params);
  const frames: SimulationStepFrame[] = [];

  const weightObj: Record<string, number> = {};
  for (const [k, v] of weights.entries()) {
    weightObj[k] = v;
  }
  const wallsList = [...walls];

  const directions: Array<[number, number, number]> = [
    [-1, 0, 1],
    [0, 1, 1],
    [1, 0, 1],
    [0, -1, 1],
  ];
  if (params.allowDiagonal) {
    directions.push([-1, 1, 1.4], [1, 1, 1.4], [1, -1, 1.4], [-1, -1, 1.4]);
  }

  const gScore = new Map<string, number>([[startKey, 0]]);
  const parent = new Map<string, string>();
  const visited = new Set<string>();

  let seqCounter = 0;
  const startH = heuristic(start[0], start[1], goal[0], goal[1], params.allowDiagonal);
  const startEntry: QueueEntry = {
    key: startKey,
    row: start[0],
    col: start[1],
    g: 0,
    h: startH,
    f: params.algorithm === "astar" ? startH * params.heuristicWeight : 0,
    seq: seqCounter++,
  };

  const linearFrontier: QueueEntry[] = [startEntry];
  const priorityHeap = new BinaryMinHeap<QueueEntry>(compareEntries);
  priorityHeap.push(startEntry);

  // Tracks active best candidate per unvisited key for clean deduplicated inspector UI
  const activeFrontierMap = new Map<string, QueueEntry>([[startKey, startEntry]]);

  const snapshotFrontierItems = (): PathfindingFrontierItem[] => {
    const items = [...activeFrontierMap.values()];
    if (params.algorithm === "dijkstra" || params.algorithm === "astar") {
      items.sort(compareEntries);
    } else if (params.algorithm === "dfs") {
      items.reverse();
    }
    return items.slice(0, 8).map((item) => ({
      row: item.row,
      col: item.col,
      g: Number(item.g.toFixed(1)),
      h: Number(item.h.toFixed(1)),
      f: Number(item.f.toFixed(1)),
    }));
  };

  pushBoundedFrame(
    frames,
    makePathFrame(
      "Initialize",
      `Initialized ${params.algorithm.toUpperCase()} from (${start[0]},${start[1]}) to (${goal[0]},${goal[1]}) on ${params.terrain}.`,
      {
        rows,
        cols,
        start,
        goal,
        walls: wallsList,
        weights: weightObj,
        current: start,
        visited: [],
        frontier: [...activeFrontierMap.keys()],
        frontierQueue: snapshotFrontierItems(),
        path: [],
        nodesExpanded: 0,
        pathCost: null,
        pathLength: 0,
      },
      params.algorithm === "astar" ? `f = g + ${params.heuristicWeight}·h` : "g(start) = 0",
    ),
  );

  let foundGoal = false;
  let nodesExpanded = 0;

  const popNext = (): QueueEntry | undefined => {
    if (params.algorithm === "bfs") return linearFrontier.shift();
    if (params.algorithm === "dfs") return linearFrontier.pop();
    return priorityHeap.pop();
  };

  while (
    params.algorithm === "bfs" || params.algorithm === "dfs"
      ? linearFrontier.length > 0
      : priorityHeap.size > 0
  ) {
    const active = popNext();
    if (!active) break;
    activeFrontierMap.delete(active.key);

    if (visited.has(active.key)) {
      continue;
    }

    visited.add(active.key);
    if (params.algorithm === "dfs" && active.parentKey) {
      parent.set(active.key, active.parentKey);
    }
    nodesExpanded += 1;

    if (active.key === goalKey) {
      foundGoal = true;
      break;
    }

    for (const [dr, dc, stepBase] of directions) {
      const nr = active.row + dr;
      const nc = active.col + dc;
      if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue;
      const nKey = coordKey(nr, nc);
      if (walls.has(nKey) || visited.has(nKey)) continue;

      const cellWeight = weights.get(nKey) ?? 1;
      const edgeCost =
        params.algorithm === "bfs" || params.algorithm === "dfs" ? stepBase : stepBase * cellWeight;
      const tentativeG = active.g + edgeCost;
      const existingG = gScore.get(nKey);

      if (params.algorithm === "bfs") {
        if (!parent.has(nKey) && nKey !== startKey) {
          parent.set(nKey, active.key);
          gScore.set(nKey, tentativeG);
          const hVal = heuristic(nr, nc, goal[0], goal[1], params.allowDiagonal);
          const nextItem: QueueEntry = {
            key: nKey,
            row: nr,
            col: nc,
            g: tentativeG,
            h: hVal,
            f: tentativeG,
            seq: seqCounter++,
          };
          linearFrontier.push(nextItem);
          activeFrontierMap.set(nKey, nextItem);
        }
      } else if (params.algorithm === "dfs") {
        if (nKey !== startKey) {
          gScore.set(nKey, tentativeG);
          const hVal = heuristic(nr, nc, goal[0], goal[1], params.allowDiagonal);
          const nextItem: QueueEntry = {
            key: nKey,
            row: nr,
            col: nc,
            g: tentativeG,
            h: hVal,
            f: tentativeG,
            seq: seqCounter++,
            parentKey: active.key,
          };
          linearFrontier.push(nextItem);
          activeFrontierMap.set(nKey, nextItem);
        }
      } else if (existingG === undefined || tentativeG < existingG) {
        parent.set(nKey, active.key);
        gScore.set(nKey, tentativeG);
        const hVal = heuristic(nr, nc, goal[0], goal[1], params.allowDiagonal);
        const fVal =
          params.algorithm === "astar" ? tentativeG + params.heuristicWeight * hVal : tentativeG;
        const nextItem: QueueEntry = {
          key: nKey,
          row: nr,
          col: nc,
          g: tentativeG,
          h: hVal,
          f: fVal,
          seq: seqCounter++,
        };
        priorityHeap.push(nextItem);
        activeFrontierMap.set(nKey, nextItem);
      }
    }

    pushBoundedFrame(
      frames,
      makePathFrame(
        "Expand Node",
        `Expanded (${active.row},${active.col}) [g=${active.g.toFixed(1)}, f=${active.f.toFixed(1)}]. Frontier size: ${activeFrontierMap.size}.`,
        {
          rows,
          cols,
          start,
          goal,
          walls: wallsList,
          weights: weightObj,
          current: [active.row, active.col],
          visited: [...visited],
          frontier: [...activeFrontierMap.keys()],
          frontierQueue: snapshotFrontierItems(),
          path: [],
          nodesExpanded,
          pathCost: null,
          pathLength: 0,
        },
        params.algorithm === "astar"
          ? `f=${active.f.toFixed(1)} = g(${active.g.toFixed(1)}) + ${params.heuristicWeight}·h(${active.h.toFixed(1)})`
          : `g=${active.g.toFixed(1)}`,
      ),
    );
  }

  const pathKeys: string[] = [];
  let trueWeightedCost: number | null = null;
  if (foundGoal) {
    let cursor: string | undefined = goalKey;
    while (cursor) {
      pathKeys.unshift(cursor);
      cursor = parent.get(cursor);
    }
    let accum = 0;
    for (let i = 1; i < pathKeys.length; i++) {
      const prevKey = pathKeys[i - 1] ?? "";
      const currKey = pathKeys[i] ?? "";
      const [pr = 0, pc = 0] = prevKey.split(",").map(Number);
      const [cr = 0, cc = 0] = currKey.split(",").map(Number);
      const isDiag = pr !== cr && pc !== cc;
      const stepFactor = isDiag ? 1.4 : 1;
      const cellW = weights.get(currKey) ?? 1;
      accum += stepFactor * cellW;
    }
    trueWeightedCost = Number(accum.toFixed(1));
  }

  pushBoundedFrame(
    frames,
    makePathFrame(
      foundGoal ? "Goal Reached" : "No Path Found",
      foundGoal
        ? `Path found (${pathKeys.length - 1} steps, true weighted cost ${trueWeightedCost}) after expanding ${nodesExpanded} nodes.`
        : `Goal unreachable from (${start[0]},${start[1]}) after expanding ${nodesExpanded} reachable nodes.`,
      {
        rows,
        cols,
        start,
        goal,
        walls: wallsList,
        weights: weightObj,
        current: foundGoal ? goal : null,
        visited: [...visited],
        frontier: [],
        frontierQueue: [],
        path: pathKeys,
        nodesExpanded,
        pathCost: trueWeightedCost,
        pathLength: Math.max(0, pathKeys.length - 1),
      },
      foundGoal
        ? `total cost = ${trueWeightedCost} (${pathKeys.length - 1} hops)`
        : "frontier exhausted (unreachable)",
    ),
  );

  const insights: string[] = [];
  if (
    params.algorithm === "bfs" &&
    params.terrain === "weighted-swamp" &&
    trueWeightedCost !== null
  ) {
    insights.push(
      `Weighted terrain blind spot: BFS minimized hop count (${pathKeys.length - 1} steps) and walked straight through cost-5 mud (total cost ${trueWeightedCost})! Compare with Dijkstra or A*.`,
    );
  } else if (params.algorithm === "astar" && params.heuristicWeight > 1) {
    insights.push(
      `Greedy Weighted A* (w=${params.heuristicWeight}): faster goal-directed search (${nodesExpanded} nodes expanded), though inadmissibility risks missing the minimum-cost detour.`,
    );
  } else if (params.algorithm === "dfs" && foundGoal) {
    insights.push(
      `DFS found A path (${pathKeys.length - 1} steps, cost ${trueWeightedCost}), not necessarily the shortest path, because its LIFO stack commits deeply before checking closer branches.`,
    );
  } else {
    insights.push(
      `${params.algorithm.toUpperCase()} expanded ${nodesExpanded} cells (${Math.round((nodesExpanded / (rows * cols)) * 100)}% of grid)${trueWeightedCost !== null ? ` to reach total cost ${trueWeightedCost}` : ""}.`,
    );
  }

  const expandedSeries = frames.map((f) => ({
    x: f.stepIndex,
    y: Number(f.metrics.nodesExpanded ?? 0),
  }));
  const frontierSeries = frames.map((f) => ({
    x: f.stepIndex,
    y: Number(f.metrics.frontierSize ?? 0),
  }));

  const meta = {
    bfs: {
      label: "Queue BFS O(V + E)",
      best: "O(1)",
      avg: "O(V + E)",
      worst: "O(V + E)",
      space: "O(V)",
    },
    dfs: {
      label: "Stack DFS O(V + E)",
      best: "O(1)",
      avg: "O(V + E)",
      worst: "O(V + E)",
      space: "O(V)",
    },
    dijkstra: {
      label: "Priority Queue O((V+E) log V)",
      best: "O(V)",
      avg: "O((V+E) log V)",
      worst: "O((V+E) log V)",
      space: "O(V)",
    },
    astar: {
      label: "Informed Heuristic Search",
      best: "O(d)",
      avg: "O(b^d*) pruned",
      worst: "O((V+E) log V)",
      space: "O(V)",
    },
  }[params.algorithm];

  return {
    slug: "pathfinding",
    title: "Graph Search & Shortest Pathfinding",
    params,
    frames,
    summaryMetrics: [
      {
        key: "nodesExpanded",
        label: "Nodes Expanded",
        value: nodesExpanded,
        tone: "primary",
        description: "Grid cells popped and explored",
      },
      {
        key: "pathCost",
        label: "True Weighted Cost",
        value: trueWeightedCost ?? "Blocked",
        tone: foundGoal ? "success" : "danger",
        description: "Sum of terrain weights along reconstructed path",
      },
      {
        key: "pathLength",
        label: "Path Steps (Hops)",
        value: foundGoal ? pathKeys.length - 1 : 0,
        tone: "default",
        description: "Number of edges from Start to Goal",
      },
      {
        key: "coveragePct",
        label: "Grid Explored",
        value: Math.round((nodesExpanded / (rows * cols)) * 100),
        unit: "%",
        tone: "default",
        description: "Share of grid cells expanded before reaching goal",
      },
    ],
    complexitySummary: {
      actualOps: nodesExpanded,
      primaryMetricLabel: "Nodes Expanded",
      theoreticalLabel: meta.label,
      bestCase: meta.best,
      averageCase: meta.avg,
      worstCase: meta.worst,
      spaceComplexity: meta.space,
    },
    chartTitle: "Explored Nodes vs. Active Frontier Queue Size",
    chartXLabel: "Step",
    chartYLabel: "Cells",
    chartSeries: [
      makeChartSeries("expanded", "Nodes Expanded", "#1d4ed8", expandedSeries),
      makeChartSeries("frontier", "Frontier Size", "#b45309", frontierSeries, "5 4"),
    ],
    finalOutcomeSummary: foundGoal
      ? `${params.algorithm.toUpperCase()} reached Goal with weighted cost ${trueWeightedCost} (${pathKeys.length - 1} steps) after expanding ${nodesExpanded} cells.`
      : `${params.algorithm.toUpperCase()} found no valid path after expanding ${nodesExpanded} cells.`,
    insights,
    tableColumns: ["Step", "Phase", "Expanded", "Frontier", "Narration"],
    tableRows: frames.map((f) => [
      f.stepIndex,
      f.phaseLabel,
      Number(f.metrics.nodesExpanded ?? 0),
      Number(f.metrics.frontierSize ?? 0),
      f.narration,
    ]),
  };
}
