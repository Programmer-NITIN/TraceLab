import { z } from "zod";
import type { ParameterSpec } from "@/types/lab";

export const PATHFINDING_GRID = {
  rows: 8,
  cols: 10,
  start: [1, 1] as [number, number],
  goal: [6, 8] as [number, number],
} as const;

export const PATHFINDING_ALGORITHMS = ["bfs", "dfs", "dijkstra", "astar"] as const;
export const PATHFINDING_PRESETS = [
  "weighted-swamp",
  "u-trap",
  "open-corridor",
  "labyrinth",
  "custom",
] as const;

export const pathfindingParamsSchema = z
  .object({
    algorithm: z.enum(PATHFINDING_ALGORITHMS).default("astar"),
    terrain: z.enum(PATHFINDING_PRESETS).default("weighted-swamp"),
    heuristicWeight: z.number().min(1).max(2).default(1),
    allowDiagonal: z.boolean().default(false),
    customWalls: z
      .string()
      .trim()
      .max(400)
      .regex(/^[0-9,\s;]*$/, "Only row,col coordinate pairs are allowed.")
      .default("1,4;2,4;3,4;4,4;5,4"),
    customWeights: z
      .string()
      .trim()
      .max(400)
      .regex(/^[0-9,\s;]*$/, "Only row,col coordinate pairs are allowed.")
      .default("2,5;3,5;4,5;5,5;2,6;3,6"),
  })
  .strict();

export type PathfindingParams = z.infer<typeof pathfindingParamsSchema>;

export const PATHFINDING_DEFAULTS: PathfindingParams = pathfindingParamsSchema.parse({});

export const PATHFINDING_PARAMETER_SPECS: ParameterSpec[] = [
  {
    kind: "select",
    key: "algorithm",
    label: "Pathfinding Algorithm",
    description: "Compare unweighted BFS/DFS against weighted Dijkstra and heuristic-guided A*.",
    defaultValue: PATHFINDING_DEFAULTS.algorithm,
    options: [
      {
        value: "bfs",
        label: "Breadth-First Search (BFS)",
        hint: "Fewest hops, ignores edge weights!",
      },
      {
        value: "dfs",
        label: "Depth-First Search (DFS)",
        hint: "Explores deep first, non-optimal paths",
      },
      {
        value: "dijkstra",
        label: "Dijkstra's Algorithm",
        hint: "Optimal weighted cost, expands radially",
      },
      { value: "astar", label: "A* Search", hint: "Optimal weighted cost + goal heuristic" },
    ],
  },
  {
    kind: "select",
    key: "terrain",
    label: "Map & Terrain Preset",
    description: "Choose a grid topology with walls (#) and high-cost mud cells (cost 5).",
    defaultValue: PATHFINDING_DEFAULTS.terrain,
    options: [
      { value: "weighted-swamp", label: "Weighted Mud Shortcut (5× Cost)" },
      { value: "u-trap", label: "Concave U-Trap Barrier" },
      { value: "open-corridor", label: "Open Room (Light Obstacles)" },
      { value: "labyrinth", label: "Winding Corridor Maze" },
      { value: "custom", label: "Custom Interactive Grid" },
    ],
  },
  {
    kind: "range",
    key: "heuristicWeight",
    label: "A* Heuristic Weight (w)",
    description:
      "w = 1.0 guarantees optimal shortest path; w > 1.0 trades optimality for greediness.",
    min: 1,
    max: 2,
    step: 0.5,
    defaultValue: PATHFINDING_DEFAULTS.heuristicWeight,
    unit: "×",
    visibleWhen: { key: "algorithm", equals: "astar" },
  },
  {
    kind: "boolean",
    key: "allowDiagonal",
    label: "Allow Diagonal Moves",
    description: "Toggle between 4-directional grid steps and 8-directional movement.",
    defaultValue: PATHFINDING_DEFAULTS.allowDiagonal,
  },
  {
    kind: "text",
    key: "customWalls",
    label: "Custom Wall Coordinates (r,c;...)",
    description: "Click cells on the grid or enter semicolon-separated row,col pairs.",
    defaultValue: PATHFINDING_DEFAULTS.customWalls,
    maxLength: 400,
    visibleWhen: { key: "terrain", equals: "custom" },
  },
  {
    kind: "text",
    key: "customWeights",
    label: "Custom Cost-5 Mud Cells (r,c;...)",
    description: "Semicolon-separated row,col cells with movement cost 5.",
    defaultValue: PATHFINDING_DEFAULTS.customWeights,
    maxLength: 400,
    visibleWhen: { key: "terrain", equals: "custom" },
  },
];
