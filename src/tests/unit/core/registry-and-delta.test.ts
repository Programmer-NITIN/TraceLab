import { describe, expect, it } from "vitest";
import { LAB_CATALOG } from "@/lib/labs/catalog";
import {
  ALL_LABS,
  evaluateLabSimulation,
  getLabDefinition,
  isLabSlug,
  sanitizeLabParams,
} from "@/lib/labs/registry";
import { explainSimulationDelta, formatMetricDeltaBadge } from "@/lib/learning/explainDelta";

describe("Lab Registry, Curricula & Differential Causal Explainer", () => {
  it("registers 6 CS labs evenly across 3 topics and 3 difficulty levels", () => {
    expect(ALL_LABS.length).toBe(6);
    expect(isLabSlug("sorting")).toBe(true);
    expect(isLabSlug("physics-projectile")).toBe(false);
    expect(getLabDefinition("unknown")).toBeNull();

    const byTopic = new Map<string, number>();
    const byDifficulty = new Map<string, number>();
    for (const lab of ALL_LABS) {
      byTopic.set(lab.topic, (byTopic.get(lab.topic) ?? 0) + 1);
      byDifficulty.set(lab.difficulty, (byDifficulty.get(lab.difficulty) ?? 0) + 1);
      expect(lab.presets.length).toBe(3);
      expect(lab.curriculum.quiz.length).toBe(3);
      expect(lab.curriculum.guidedSteps.length).toBe(3);
      expect(lab.curriculum.explorationQuestions.length).toBe(2);
    }
    expect([...byTopic.values()]).toEqual([2, 2, 2]);
    expect([...byDifficulty.values()]).toEqual([2, 2, 2]);
  });

  it("validates every preset, prediction evaluator, and challenge pass condition across all 6 labs", () => {
    for (const lab of ALL_LABS) {
      for (const preset of lab.presets) {
        const trace = evaluateLabSimulation(lab.slug, preset.params);
        expect(trace.frames.length).toBeGreaterThan(1);
        const pred = lab.curriculum.prediction.evaluateActual(trace);
        expect(pred.correctOptionId.length).toBeGreaterThan(0);
      }
      const fallback = sanitizeLabParams(lab.slug, { size: 999999, bogus: "bad" });
      expect(fallback).toEqual(lab.defaultParams);

      const cat = LAB_CATALOG.find((c) => c.slug === lab.slug);
      expect(cat?.title).toBe(lab.title);
      expect(cat?.challenge.title).toBe(lab.curriculum.challenge.title);
      expect(cat?.guidedStepCount).toBe(lab.curriculum.guidedSteps.length);
    }

    // Per-field sanitization preserves valid sibling fields when one parameter fails validation
    const partial = sanitizeLabParams("trees", {
      mode: "avl-balanced",
      workload: "zigzag-rotations",
      customSearch: 0,
    });
    expect(partial.mode).toBe("avl-balanced");
    expect(partial.workload).toBe("zigzag-rotations");
    expect(partial.customSearch).toBe(70);

    // Verify all 6 interactive challenges pass when configured properly
    expect(
      getLabDefinition("sorting")!.curriculum.challenge.evaluate(
        evaluateLabSimulation("sorting", { algorithm: "merge", size: 14, pattern: "reversed" }),
      ).passed,
    ).toBe(true);
    expect(
      getLabDefinition("searching")!.curriculum.challenge.evaluate(
        evaluateLabSimulation("searching", {
          algorithm: "binary",
          size: 29,
          distribution: "skewed",
          targetMode: "middle",
        }),
      ).passed,
    ).toBe(true);
    expect(
      getLabDefinition("pathfinding")!.curriculum.challenge.evaluate(
        evaluateLabSimulation("pathfinding", {
          algorithm: "astar",
          terrain: "weighted-swamp",
          heuristicWeight: 1,
          allowDiagonal: false,
        }),
      ).passed,
    ).toBe(true);
    expect(
      getLabDefinition("recursion-dp")!.curriculum.challenge.evaluate(
        evaluateLabSimulation("recursion-dp", {
          strategy: "bottom-up-tab",
          problem: "staircase-3step",
          n: 7,
        }),
      ).passed,
    ).toBe(true);
    expect(
      getLabDefinition("trees")!.curriculum.challenge.evaluate(
        evaluateLabSimulation("trees", {
          mode: "avl-balanced",
          workload: "ascending-sorted",
          size: 12,
        }),
      ).passed,
    ).toBe(true);
    expect(
      getLabDefinition("cache")!.curriculum.challenge.evaluate(
        evaluateLabSimulation("cache", {
          policy: "fifo",
          capacity: 4,
          workload: "belady-anomaly",
        }),
      ).passed,
    ).toBe(true);
  });

  it("computes baseline, identical, and causal differential explanations cleanly", () => {
    const t1 = evaluateLabSimulation("sorting", {
      algorithm: "quick",
      size: 12,
      pattern: "reversed",
      pivotRule: "last",
    });
    const t2 = evaluateLabSimulation("sorting", {
      algorithm: "quick",
      size: 12,
      pattern: "reversed",
      pivotRule: "median-of-three",
    });

    const baseline = explainSimulationDelta(null, t1);
    expect(baseline.hasComparison).toBe(false);

    const same = explainSimulationDelta(t1, t1);
    expect(same.hasComparison).toBe(false);
    expect(same.headline).toContain("Identical");

    const diff = explainSimulationDelta(t1, t2);
    expect(diff.hasComparison).toBe(true);
    expect(diff.changedInputs.some((c) => c.key === "pivotRule")).toBe(true);
    expect(diff.metricDeltas[0]?.delta).toBeLessThan(0);
    expect(diff.causalExplanation).toContain("Pivot");

    // Higher cache hits is a positive improvement while higher faults/comparisons are regressions
    const c1 = evaluateLabSimulation("cache", {
      policy: "fifo",
      capacity: 4,
      workload: "belady-anomaly",
    });
    const c2 = evaluateLabSimulation("cache", {
      policy: "lru",
      capacity: 4,
      workload: "belady-anomaly",
    });
    const cDelta = explainSimulationDelta(c1, c2);
    const hitsMetric = cDelta.metricDeltas.find((m) => m.key === "hits");
    expect(hitsMetric).toBeDefined();
    expect(formatMetricDeltaBadge(hitsMetric!).tone).toBe("positive");
  });
});
