import { describe, expect, it } from "vitest";
import { evaluateLabSimulation } from "@/lib/labs/registry";
import { explainSimulationDelta } from "@/lib/learning/explainDelta";
import { trapFocusKeyDown } from "@/lib/utils/focusTrap";

describe("Differential Explainer (All CS Labs) & FocusTrap Utility", () => {
  it("explains causal changes across searching, pathfinding, recursion-dp, trees, and cache", () => {
    const searchDelta = explainSimulationDelta(
      evaluateLabSimulation("searching", {
        algorithm: "linear",
        distribution: "uniform",
        size: 15,
      }),
      evaluateLabSimulation("searching", { algorithm: "binary", distribution: "skewed", size: 15 }),
    );
    expect(searchDelta.mechanisms.length).toBeGreaterThanOrEqual(2);

    const pathDelta = explainSimulationDelta(
      evaluateLabSimulation("pathfinding", {
        algorithm: "bfs",
        heuristicWeight: 1,
        allowDiagonal: false,
      }),
      evaluateLabSimulation("pathfinding", {
        algorithm: "astar",
        heuristicWeight: 1.5,
        allowDiagonal: true,
      }),
    );
    expect(pathDelta.mechanisms.length).toBeGreaterThanOrEqual(2);

    const dpDelta = explainSimulationDelta(
      evaluateLabSimulation("recursion-dp", {
        strategy: "naive-recursion",
        problem: "fibonacci",
        n: 5,
      }),
      evaluateLabSimulation("recursion-dp", {
        strategy: "top-down-memo",
        problem: "staircase-3step",
        n: 6,
      }),
    );
    expect(dpDelta.mechanisms.length).toBeGreaterThanOrEqual(2);

    const treeDelta = explainSimulationDelta(
      evaluateLabSimulation("trees", {
        mode: "unbalanced-bst",
        workload: "ascending-sorted",
        size: 8,
      }),
      evaluateLabSimulation("trees", {
        mode: "avl-balanced",
        workload: "zigzag-rotations",
        size: 9,
      }),
    );
    expect(treeDelta.mechanisms.length).toBeGreaterThanOrEqual(2);

    const cacheDelta = explainSimulationDelta(
      evaluateLabSimulation("cache", { policy: "fifo", capacity: 3, workload: "belady-anomaly" }),
      evaluateLabSimulation("cache", { policy: "lru", capacity: 4, workload: "belady-anomaly" }),
    );
    expect(cacheDelta.mechanisms.length).toBeGreaterThanOrEqual(2);
  });

  it("traps Tab and Shift+Tab focus cleanly inside container", () => {
    const container = document.createElement("div");
    const b1 = document.createElement("button");
    b1.textContent = "First";
    const b2 = document.createElement("button");
    b2.textContent = "Last";
    // JSDOM offsetParent returns null unless mocked cleanly
    Object.defineProperty(b1, "offsetParent", { value: container });
    Object.defineProperty(b2, "offsetParent", { value: container });
    container.append(b1, b2);
    document.body.append(container);

    b2.focus();
    const tabForward = new KeyboardEvent("keydown", {
      key: "Tab",
      bubbles: true,
      cancelable: true,
    });
    trapFocusKeyDown(tabForward, container);
    expect(document.activeElement).toBe(b1);

    const tabBackward = new KeyboardEvent("keydown", {
      key: "Tab",
      shiftKey: true,
      bubbles: true,
      cancelable: true,
    });
    trapFocusKeyDown(tabBackward, container);
    expect(document.activeElement).toBe(b2);

    container.remove();
  });
});
