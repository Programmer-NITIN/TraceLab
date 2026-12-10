import type { LabCurriculum, LabPreset, TypedLabDefinition } from "@/types/lab";
import { runPathfindingSimulation } from "./engine";
import {
  PATHFINDING_DEFAULTS,
  PATHFINDING_PARAMETER_SPECS,
  pathfindingParamsSchema,
  type PathfindingParams,
} from "./schema";

export const PATHFINDING_PRESETS: LabPreset[] = [
  {
    id: "bfs-mud-trap",
    label: "BFS Blind to Mud Weights",
    description: "BFS steps directly through 5× weighted terrain because it only counts hops.",
    params: {
      ...PATHFINDING_DEFAULTS,
      algorithm: "bfs",
      terrain: "weighted-swamp",
      heuristicWeight: 1,
      allowDiagonal: false,
    },
  },
  {
    id: "dijkstra-optimal",
    label: "Dijkstra Weighted Detour",
    description: "Dijkstra discovers the cheaper detour around the mud at optimal weighted cost.",
    params: {
      ...PATHFINDING_DEFAULTS,
      algorithm: "dijkstra",
      terrain: "weighted-swamp",
      heuristicWeight: 1,
      allowDiagonal: false,
    },
  },
  {
    id: "astar-focused",
    label: "A* Admissible Guided Search",
    description: "A* matches Dijkstra's optimal path cost while expanding far fewer nodes!",
    params: {
      ...PATHFINDING_DEFAULTS,
      algorithm: "astar",
      terrain: "weighted-swamp",
      heuristicWeight: 1,
      allowDiagonal: false,
    },
  },
];

export const PATHFINDING_CURRICULUM: LabCurriculum = {
  goal: "See why unweighted BFS fails on weighted graphs, why Dijkstra explores radially, and how A*'s heuristic focuses search without losing optimality.",
  misconceptions: [
    "Students often think BFS finds the cheapest path in ANY graph — BFS only minimizes edge count, ignoring terrain weights.",
    "Students assume A* is always optimal regardless of heuristic weight — setting w > 1 makes A* greedy and potentially suboptimal.",
  ],
  invariants: [
    "BFS guarantees fewest hops in unweighted graphs using a FIFO queue.",
    "Dijkstra guarantees minimum total weight when all edge costs are ≥ 0.",
    "A* guarantees minimum cost whenever the heuristic never overestimates true remaining cost (admissible, w ≤ 1).",
  ],
  realWorldApplication:
    "GPS navigation engines (Dijkstra/A* with road speed weights) and video-game NPC pathing rely on weighted priority queues and admissible heuristics.",
  guidedSteps: [
    {
      id: "path-step-1",
      title: "Observe BFS on Weighted Mud",
      instruction:
        "Select BFS + Weighted Mud Shortcut and inspect the True Weighted Cost of the path.",
      observationPrompt:
        "Notice BFS walks straight across 5× mud tiles, driving total cost much higher.",
    },
    {
      id: "path-step-2",
      title: "Compare with Dijkstra's Radial Search",
      instruction:
        "Switch Pathfinding Algorithm to Dijkstra on the same Weighted Mud Shortcut map.",
      observationPrompt:
        "Watch Dijkstra detour around the mud for optimal cost, expanding nodes in all directions.",
    },
    {
      id: "path-step-3",
      title: "Focus the Search with A*",
      instruction:
        "Switch to A* (w = 1.0) and compare Nodes Expanded and True Weighted Cost against Dijkstra.",
      observationPrompt: "Same optimal path cost, dramatically fewer expanded nodes!",
    },
  ],
  explorationQuestions: [
    {
      id: "path-q-1",
      question: "Why did Dijkstra expand nodes even away from the goal before finding the detour?",
      hint: "Look at what priority Dijkstra sorts by: f(n) = g(n) with h(n) = 0.",
      modelAnswer:
        "Dijkstra only knows distance traveled so far g(n) and has zero directional hint toward the goal, so it expands an expanding ring of equal-cost frontiers.",
    },
    {
      id: "path-q-2",
      question:
        "What happens to optimality if you switch terrain to Custom and paint walls completely sealing off the goal?",
      hint: "Think about what BFS/A* must exhaust before reporting No Path Found.",
      modelAnswer:
        "All graph search algorithms visit every reachable cell in the start component until the frontier empties, then cleanly conclude No Path Found.",
    },
  ],
  prediction: {
    prompt: "On the current map, what happens to the reconstructed path cost vs. nodes expanded?",
    options: [
      { id: "optimal-focused", label: "Optimal cost AND fewer than 35 nodes expanded" },
      { id: "optimal-wide", label: "Optimal cost, expanding 35 or more nodes" },
      { id: "suboptimal", label: "Suboptimal weighted cost (or unreachable / DFS detour)" },
    ],
    evaluateActual: (trace) => {
      const algo = String(trace.params.algorithm ?? "astar");
      const expanded = Number(
        trace.summaryMetrics.find((m) => m.key === "nodesExpanded")?.value ?? 0,
      );
      const rawCost = trace.summaryMetrics.find((m) => m.key === "pathCost")?.value;
      const numericCost = typeof rawCost === "number" ? rawCost : null;

      let optimalCost = numericCost;
      if (numericCost !== null && algo !== "dijkstra") {
        const baseline = runPathfindingSimulation({ ...trace.params, algorithm: "dijkstra" });
        const baselineRaw = baseline.summaryMetrics.find((m) => m.key === "pathCost")?.value;
        optimalCost = typeof baselineRaw === "number" ? baselineRaw : numericCost;
      }

      let bucket = "optimal-wide";
      if (
        numericCost === null ||
        algo === "dfs" ||
        (optimalCost !== null && numericCost > optimalCost)
      ) {
        bucket = "suboptimal";
      } else if (expanded < 35) {
        bucket = "optimal-focused";
      }
      return {
        correctOptionId: bucket,
        explanation: `${trace.finalOutcomeSummary}`,
      };
    },
  },
  quiz: [
    {
      id: "path-quiz-1",
      question:
        "Which algorithm guarantees the lowest weighted path cost while using a directional heuristic?",
      options: ["BFS", "DFS", "Dijkstra (h=0)", "A* with admissible heuristic (w=1)"],
      correctIndex: 3,
      hints: [
        "BFS ignores edge weights; DFS isn't shortest-path.",
        "Dijkstra is optimal on weights, but does NOT use a heuristic.",
        "A* combines g(n) actual cost + admissible h(n) estimate.",
      ],
      explanation:
        "A* with an admissible heuristic (w = 1.0) explores toward the goal while still guaranteeing minimum path cost.",
    },
    {
      id: "path-quiz-2",
      question:
        "Why did BFS report a path with much higher weighted cost on Weighted Mud Shortcut?",
      options: [
        "BFS visits edges randomly",
        "BFS treats every edge as unit cost 1 and ignores terrain weights",
        "BFS cannot turn corners",
        "BFS uses a LIFO stack",
      ],
      correctIndex: 1,
      hints: [
        "Recall what data structure and cost model standard BFS assumes.",
        "Standard BFS minimizes number of hops (edges), not sum of weights.",
        "Walking across two 5-cost mud cells is fewer hops than walking 6 cost-1 cells around, even though 10 > 6!",
      ],
      explanation:
        "BFS minimizes hop count using unweighted FIFO expansion, so it walks straight through high-cost edges.",
    },
    {
      id: "path-quiz-3",
      question: "In A*, what does setting heuristic weight w > 1.0 (e.g. w = 2.0) trade off?",
      options: [
        "It prevents finding any path",
        "It expands fewer nodes in open corridors at the risk of missing the lowest-cost path",
        "It converts A* into BFS",
        "It breaks diagonal movement",
      ],
      correctIndex: 1,
      hints: [
        "Think about what happens when h(n) can overestimate true remaining distance.",
        "Weighted A* pulls aggressively toward the goal, acting more greedily.",
        "Overestimating h(n) violates admissibility, risking suboptimal paths in weighted/detour traps.",
      ],
      explanation:
        "Multiplying h(n) by w > 1 makes A* greedy: faster expansion in simple maps, but no longer guaranteed optimal.",
    },
  ],
  challenge: {
    id: "path-challenge-1",
    title: "Optimal Cost with Minimal Exploration",
    goal: "Solve the Weighted Mud Shortcut (4-directional, no diagonals) with True Weighted Cost ≤ 18 while expanding ≤ 36 nodes.",
    hints: [
      "BFS fails cost ≤ 18 because it walks through mud; Dijkstra hits optimal cost 18 but expands > 45 nodes.",
      "Keep Diagonal Moves OFF and Heuristic Weight = 1.0.",
      "Choose A* Search on Weighted Mud Shortcut with w = 1.0.",
    ],
    evaluate: (trace) => {
      const terrain = String(trace.params.terrain ?? "");
      const diag = Boolean(trace.params.allowDiagonal);
      const costRaw = trace.summaryMetrics.find((m) => m.key === "pathCost")?.value;
      const cost = typeof costRaw === "number" ? costRaw : 999;
      const expanded = Number(
        trace.summaryMetrics.find((m) => m.key === "nodesExpanded")?.value ?? 999,
      );
      const passed = terrain === "weighted-swamp" && !diag && cost <= 18 && expanded <= 36;
      return {
        passed,
        metricObserved: `cost=${cost}, expanded=${expanded}`,
        feedback: passed
          ? `Challenge solved! Optimal weighted cost ${cost} found while expanding only ${expanded} nodes.`
          : `Need Weighted Mud Shortcut (no diagonals), path cost ≤ 18, and nodes expanded ≤ 36 (currently cost=${cost}, expanded=${expanded}).`,
      };
    },
  },
};

export const PATHFINDING_LAB: TypedLabDefinition<PathfindingParams> = {
  slug: "pathfinding",
  title: "Graph Search & Shortest Pathfinding",
  shortTitle: "Pathfinding",
  subtitle: "Explore BFS, DFS, Dijkstra, and A* on weighted grids and interactive obstacles.",
  topic: "Graphs & Dynamic Programming",
  subjectArea: "Algorithms",
  difficulty: "Intermediate",
  estimatedMinutes: 12,
  keyFormulaOrInvariant: "f(n) = g(n) + w · h(n) (Admissible when w ≤ 1)",
  tags: ["BFS", "Dijkstra", "A*", "Graphs", "Heuristic"],
  schema: pathfindingParamsSchema,
  parameters: PATHFINDING_PARAMETER_SPECS,
  defaultParams: PATHFINDING_DEFAULTS,
  presets: PATHFINDING_PRESETS,
  runSimulation: (p) => runPathfindingSimulation(p),
  curriculum: PATHFINDING_CURRICULUM,
};
