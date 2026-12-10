import { describe, expect, it } from "vitest";
import { pathfindingParamsSchema, runPathfindingSimulation } from "@/lib/cs/pathfinding";

describe("Pathfinding Simulation Engine", () => {
  it("shows BFS ignores 5x weights while Dijkstra & A* find optimal weighted detour", () => {
    const bfs = runPathfindingSimulation({ algorithm: "bfs", terrain: "weighted-swamp" });
    const dijkstra = runPathfindingSimulation({ algorithm: "dijkstra", terrain: "weighted-swamp" });
    const astar = runPathfindingSimulation({
      algorithm: "astar",
      terrain: "weighted-swamp",
      heuristicWeight: 1,
    });

    const bfsCost = Number(bfs.summaryMetrics.find((m) => m.key === "pathCost")?.value);
    const dijkCost = Number(dijkstra.summaryMetrics.find((m) => m.key === "pathCost")?.value);
    const astarCost = Number(astar.summaryMetrics.find((m) => m.key === "pathCost")?.value);
    const dijkExpanded = Number(
      dijkstra.summaryMetrics.find((m) => m.key === "nodesExpanded")?.value,
    );
    const astarExpanded = Number(
      astar.summaryMetrics.find((m) => m.key === "nodesExpanded")?.value,
    );

    expect(dijkCost).toBe(astarCost);
    expect(bfsCost).toBeGreaterThan(astarCost);
    expect(astarExpanded).toBeLessThan(dijkExpanded);
  });

  it("reconstructs contiguous neighbor-to-neighbor paths across DFS mazes and diagonal geometry", () => {
    for (const terrain of ["u-trap", "labyrinth"] as const) {
      const dfs = runPathfindingSimulation({ algorithm: "dfs", terrain, allowDiagonal: false });
      const last = dfs.frames[dfs.frames.length - 1];
      expect(last?.phaseLabel).toBe("Goal Reached");
      if (last?.visualState.kind === "pathfinding") {
        const path = last.visualState.path;
        expect(path[0]).toBe("1,1");
        expect(path[path.length - 1]).toBe("6,8");
        for (let i = 1; i < path.length; i++) {
          const prevCell = path[i - 1] ?? "0,0";
          const currCell = path[i] ?? "0,0";
          const [pr = 0, pc = 0] = prevCell.split(",").map(Number);
          const [cr = 0, cc = 0] = currCell.split(",").map(Number);
          expect(Math.abs(pr - cr) + Math.abs(pc - cc)).toBe(1);
        }
      }
    }

    const greedyDiag = runPathfindingSimulation({
      algorithm: "astar",
      terrain: "open-corridor",
      allowDiagonal: true,
      heuristicWeight: 2,
    });
    expect(greedyDiag.insights[0]).toContain("Greedy Weighted A*");
  });

  it("handles completely sealed custom walls gracefully without crashing", () => {
    const trace = runPathfindingSimulation({
      algorithm: "astar",
      terrain: "custom",
      customWalls: "0,1;1,0;1,2;2,1;0,0;0,2;2,0;2,2",
      customWeights: "",
    });
    const last = trace.frames[trace.frames.length - 1];
    expect(last?.phaseLabel).toBe("No Path Found");
  });

  it("validates heuristic weight bounds strictly", () => {
    expect(() => pathfindingParamsSchema.parse({ heuristicWeight: 10 })).toThrow();
  });
});
