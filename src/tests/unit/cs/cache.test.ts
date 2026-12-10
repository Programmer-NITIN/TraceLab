import { describe, expect, it } from "vitest";
import { cacheParamsSchema, runCacheSimulation } from "@/lib/cs/cache";

describe("CPU Cache & Page Replacement Engine", () => {
  it("reproduces Belady's Anomaly on FIFO (9 faults @ 3 frames vs 10 faults @ 4 frames)", () => {
    const fifo3 = runCacheSimulation({ policy: "fifo", capacity: 3, workload: "belady-anomaly" });
    const fifo4 = runCacheSimulation({ policy: "fifo", capacity: 4, workload: "belady-anomaly" });

    const misses3 = Number(fifo3.summaryMetrics.find((m) => m.key === "misses")?.value);
    const misses4 = Number(fifo4.summaryMetrics.find((m) => m.key === "misses")?.value);
    const last4 = fifo4.frames[fifo4.frames.length - 1];

    expect(misses3).toBe(9);
    expect(misses4).toBe(10);
    expect(
      fifo4.frames[0]?.visualState.kind === "cache" && fifo4.frames[0].visualState.beladyWarning,
    ).toBeNull();
    expect(last4?.visualState.kind).toBe("cache");
    if (last4?.visualState.kind === "cache") {
      expect(last4.visualState.beladyWarning).toContain("Belady");
    }

    const customCache = runCacheSimulation({
      policy: "optimal",
      capacity: 3,
      workload: "custom",
      customStream: "1, 2, 3, 1, 4, 2, 5, 1",
    });
    const optMetric = customCache.summaryMetrics.find((m) => m.key === "optimalMisses");
    expect(typeof optMetric?.value).toBe("number");
    expect(optMetric?.unit).toBe("faults");
  });

  it("proves LRU and Optimal obey stack monotonicity without anomaly", () => {
    const lru3 = runCacheSimulation({ policy: "lru", capacity: 3, workload: "belady-anomaly" });
    const lru4 = runCacheSimulation({ policy: "lru", capacity: 4, workload: "belady-anomaly" });
    const opt4 = runCacheSimulation({ policy: "optimal", capacity: 4, workload: "belady-anomaly" });
    const lfu3 = runCacheSimulation({ policy: "lfu", capacity: 3, workload: "frequency-skew" });

    const mLru3 = Number(lru3.summaryMetrics.find((m) => m.key === "misses")?.value);
    const mLru4 = Number(lru4.summaryMetrics.find((m) => m.key === "misses")?.value);
    const mOpt4 = Number(opt4.summaryMetrics.find((m) => m.key === "misses")?.value);

    expect(mLru4).toBeLessThanOrEqual(mLru3);
    expect(mOpt4).toBeLessThanOrEqual(mLru4);
    expect(lfu3.summaryMetrics.find((m) => m.key === "hits")?.value).toBeGreaterThan(2);
  });

  it("rejects out-of-range frame capacity cleanly", () => {
    expect(() => cacheParamsSchema.parse({ capacity: 1 })).toThrow();
    expect(() => cacheParamsSchema.parse({ capacity: 16 })).toThrow();
  });
});
