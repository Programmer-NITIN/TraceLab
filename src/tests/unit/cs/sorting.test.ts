import { describe, expect, it } from "vitest";
import { buildSortingInput, runSortingSimulation, sortingParamsSchema } from "@/lib/cs/sorting";

function getFinalArray(trace: ReturnType<typeof runSortingSimulation>): number[] {
  const last = trace.frames[trace.frames.length - 1];
  return last?.visualState.kind === "sorting" ? last.visualState.array : [];
}

function isNonDecreasing(arr: number[]): boolean {
  for (let i = 1; i < arr.length; i++) {
    const curr = arr[i];
    const prev = arr[i - 1];
    if (curr !== undefined && prev !== undefined && curr < prev) return false;
  }
  return true;
}

describe("Sorting Simulation Engine", () => {
  it("sorts every algorithm and pattern cleanly into non-decreasing order", () => {
    const algos = ["bubble", "insertion", "selection", "merge", "quick"] as const;
    const patterns = ["random", "nearly-sorted", "reversed", "duplicates", "custom"] as const;

    for (const algorithm of algos) {
      for (const pattern of patterns) {
        const trace = runSortingSimulation({
          algorithm,
          size: 12,
          pattern,
          pivotRule: "last",
          customArray: "30, 10, 50, 20, 40, 10",
        });
        const finalArr = getFinalArray(trace);
        expect(isNonDecreasing(finalArr)).toBe(true);
        expect(finalArr.length).toBe(pattern === "custom" ? 6 : 12);
      }
    }
  });

  it("proves adaptive insertion sort uses far fewer comparisons on nearly-sorted than reversed", () => {
    const nearly = runSortingSimulation({
      algorithm: "insertion",
      size: 14,
      pattern: "nearly-sorted",
    });
    const rev = runSortingSimulation({ algorithm: "insertion", size: 14, pattern: "reversed" });
    const nearlyComps = Number(nearly.summaryMetrics.find((m) => m.key === "comparisons")?.value);
    const revComps = Number(rev.summaryMetrics.find((m) => m.key === "comparisons")?.value);
    expect(nearlyComps).toBeLessThan(25);
    expect(revComps).toBeGreaterThan(80);
  });

  it("proves median-of-three rescues Quick Sort from O(n^2) on reversed inputs", () => {
    const lomuto = runSortingSimulation({
      algorithm: "quick",
      size: 14,
      pattern: "reversed",
      pivotRule: "last",
    });
    const med3 = runSortingSimulation({
      algorithm: "quick",
      size: 14,
      pattern: "reversed",
      pivotRule: "median-of-three",
    });
    const lomutoComps = Number(lomuto.summaryMetrics.find((m) => m.key === "comparisons")?.value);
    const med3Comps = Number(med3.summaryMetrics.find((m) => m.key === "comparisons")?.value);
    expect(med3Comps).toBeLessThan(lomutoComps);

    const firstPivot = runSortingSimulation({
      algorithm: "quick",
      size: 10,
      pattern: "duplicates",
      pivotRule: "first",
    });
    expect(isNonDecreasing(getFinalArray(firstPivot))).toBe(true);

    const merge = runSortingSimulation({ algorithm: "merge", size: 8, pattern: "reversed" });
    expect(merge.frames.some((f) => f.phaseLabel === "Write Tail")).toBe(true);
  });

  it("validates parameter bounds strictly and handles invalid custom array fallback", () => {
    expect(() => sortingParamsSchema.parse({ size: 500 })).toThrow();
    expect(() =>
      sortingParamsSchema.parse({ pattern: "custom", customArray: "bad, text!" }),
    ).toThrow();
    const customInput = buildSortingInput(
      sortingParamsSchema.parse({ pattern: "custom", customArray: "5, 6" }),
    );
    expect(customInput.length).toBe(10);
  });
});
