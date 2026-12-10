import { describe, expect, it } from "vitest";
import { recursionDpParamsSchema, runRecursionDpSimulation } from "@/lib/cs/recursion-dp";

describe("Recursion & Dynamic Programming Engine", () => {
  it("computes identical mathematical answers across naive, memoized, and tabulated strategies", () => {
    for (const problem of ["fibonacci", "staircase-3step", "grid-paths"] as const) {
      const results = (["naive-recursion", "top-down-memo", "bottom-up-tab"] as const).map(
        (strategy) => {
          const trace = runRecursionDpSimulation({ problem, strategy, n: 6 });
          return Number(trace.summaryMetrics.find((m) => m.key === "finalValue")?.value);
        },
      );
      expect(results[0]).toBe(results[1]);
      expect(results[1]).toBe(results[2]);
    }
  });

  it("proves memoization slashes call counts and bottom-up drops stack depth to 1", () => {
    const naive = runRecursionDpSimulation({
      problem: "fibonacci",
      strategy: "naive-recursion",
      n: 7,
    });
    const memo = runRecursionDpSimulation({
      problem: "fibonacci",
      strategy: "top-down-memo",
      n: 7,
    });
    const tab = runRecursionDpSimulation({ problem: "fibonacci", strategy: "bottom-up-tab", n: 7 });

    const naiveCalls = Number(naive.summaryMetrics.find((m) => m.key === "totalCalls")?.value);
    const memoCalls = Number(memo.summaryMetrics.find((m) => m.key === "totalCalls")?.value);
    const memoHits = Number(memo.summaryMetrics.find((m) => m.key === "cacheHits")?.value);
    const tabDepth = Number(tab.summaryMetrics.find((m) => m.key === "maxDepth")?.value);

    expect(naiveCalls).toBe(41);
    expect(memoCalls).toBeLessThan(naiveCalls);
    expect(memoHits).toBeGreaterThan(0);
    expect(tabDepth).toBe(1);

    // Every emitted frame across naive, memo, and bottom-up never renders "=null" or "=0=0" labels
    for (const problem of ["fibonacci", "staircase-3step", "grid-paths"] as const) {
      for (const strategy of ["naive-recursion", "top-down-memo", "bottom-up-tab"] as const) {
        const tr = runRecursionDpSimulation({ problem, strategy, n: 6 });
        for (const frame of tr.frames) {
          if (frame.visualState.kind === "recursion-dp") {
            for (const node of frame.visualState.nodes) {
              expect(node.label).not.toContain("=");
              expect(node.label).not.toContain("null");
            }
          }
        }
      }
    }

    const gridNaive = runRecursionDpSimulation({
      problem: "grid-paths",
      strategy: "naive-recursion",
      n: 6,
    });
    expect(gridNaive.insights[0]).toContain("~16 unique");

    // Staircase n=7 naive hits MAX_TRACE_FRAMES=500 while exact totalCalls finishes cleanly
    const stairBig = runRecursionDpSimulation({
      problem: "staircase-3step",
      strategy: "naive-recursion",
      n: 7,
    });
    expect(stairBig.frames.length).toBeLessThanOrEqual(500);
    expect(
      Number(stairBig.summaryMetrics.find((m) => m.key === "totalCalls")?.value),
    ).toBeGreaterThan(150);
  });

  it("rejects excessive n values cleanly", () => {
    expect(() => recursionDpParamsSchema.parse({ n: 50 })).toThrow();
  });
});
