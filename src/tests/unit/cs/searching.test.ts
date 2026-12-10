import { describe, expect, it } from "vitest";
import {
  buildSearchArray,
  runSearchingSimulation,
  searchingParamsSchema,
} from "@/lib/cs/searching";

describe("Searching Simulation Engine", () => {
  it("finds target across linear, binary, and interpolation strategies", () => {
    for (const algorithm of ["linear", "binary", "interpolation"] as const) {
      const trace = runSearchingSimulation({
        algorithm,
        size: 19,
        distribution: "uniform",
        targetMode: "boundary-high",
      });
      const last = trace.frames[trace.frames.length - 1];
      expect(last?.visualState.kind).toBe("searching");
      if (last?.visualState.kind === "searching") {
        expect(last.visualState.foundIndex).toBe(17);
      }
    }
  });

  it("handles missing keys cleanly without false positives", () => {
    const trace = runSearchingSimulation({
      algorithm: "binary",
      size: 15,
      distribution: "uniform",
      targetMode: "missing-mid",
    });
    const last = trace.frames[trace.frames.length - 1];
    if (last?.visualState.kind === "searching") {
      expect(last.visualState.foundIndex).toBeNull();
    }
  });

  it("demonstrates skewed interpolation degradation vs binary O(log n) bound", () => {
    const interp = runSearchingSimulation({
      algorithm: "interpolation",
      size: 29,
      distribution: "skewed",
      targetMode: "middle",
    });
    const binary = runSearchingSimulation({
      algorithm: "binary",
      size: 29,
      distribution: "skewed",
      targetMode: "middle",
    });
    const interpProbes = Number(interp.summaryMetrics.find((m) => m.key === "probes")?.value);
    const binaryProbes = Number(binary.summaryMetrics.find((m) => m.key === "probes")?.value);
    expect(binaryProbes).toBeLessThanOrEqual(5);
    expect(interpProbes).toBeGreaterThan(binaryProbes);
  });

  it("rejects out-of-range sizes via Zod and handles custom sorted arrays & out-of-bounds targets", () => {
    expect(() => searchingParamsSchema.parse({ size: 100 })).toThrow();
    const arr = buildSearchArray(
      searchingParamsSchema.parse({ size: 11, distribution: "duplicates" }),
    );
    expect(arr.length).toBe(11);

    const customTrace = runSearchingSimulation({
      algorithm: "interpolation",
      distribution: "custom",
      customArray: "50, 10, 30, 20, 40",
      targetMode: "custom",
      customTarget: 999,
    });
    expect(customTrace.inputWarning).toContain("automatically sorted ascending");
    expect(customTrace.frames.some((f) => f.phaseLabel === "Out of Bounds")).toBe(true);
  });
});
