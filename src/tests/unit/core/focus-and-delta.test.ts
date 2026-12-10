import { describe, expect, it } from "vitest";
import { evaluateLabSimulation } from "@/lib/labs/registry";
import { explainSimulationDelta } from "@/lib/learning/explainDelta";
import { trapFocusKeyDown } from "@/lib/utils/focusTrap";
import { sanitizeFilenameSegment, sanitizePlainRecord } from "@/lib/utils/sanitize";

describe("Differential Explainer (All CS Labs), Sanitizer & FocusTrap Utility", () => {
  it("explains causal changes across all 6 labs and all customizable input parameters", () => {
    const sortCustomDelta = explainSimulationDelta(
      evaluateLabSimulation("sorting", { algorithm: "insertion", pattern: "random", size: 10 }),
      evaluateLabSimulation("sorting", {
        algorithm: "insertion",
        pattern: "custom",
        customArray: "50, 40, 30, 20, 10",
      }),
    );
    expect(sortCustomDelta.mechanisms[0]).toContain("Input sequence");

    const searchDelta = explainSimulationDelta(
      evaluateLabSimulation("searching", {
        algorithm: "linear",
        distribution: "uniform",
        size: 15,
        targetMode: "middle",
      }),
      evaluateLabSimulation("searching", {
        algorithm: "binary",
        distribution: "skewed",
        size: 29,
        targetMode: "missing-mid",
      }),
    );
    expect(searchDelta.mechanisms.length).toBeGreaterThanOrEqual(4);

    const pathDelta = explainSimulationDelta(
      evaluateLabSimulation("pathfinding", {
        algorithm: "bfs",
        terrain: "open-corridor",
        heuristicWeight: 1,
        allowDiagonal: false,
      }),
      evaluateLabSimulation("pathfinding", {
        algorithm: "astar",
        terrain: "weighted-swamp",
        heuristicWeight: 1.5,
        allowDiagonal: true,
      }),
    );
    expect(pathDelta.mechanisms.length).toBeGreaterThanOrEqual(3);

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
        searchMode: "last-inserted",
      }),
      evaluateLabSimulation("trees", {
        mode: "avl-balanced",
        workload: "zigzag-rotations",
        size: 9,
        searchMode: "missing",
      }),
    );
    expect(treeDelta.mechanisms.length).toBeGreaterThanOrEqual(3);

    const cacheDelta = explainSimulationDelta(
      evaluateLabSimulation("cache", { policy: "fifo", capacity: 3, workload: "belady-anomaly" }),
      evaluateLabSimulation("cache", { policy: "lru", capacity: 4, workload: "locality-loop" }),
    );
    expect(cacheDelta.mechanisms.length).toBeGreaterThanOrEqual(3);
  });

  it("sanitizes plain records (primitives, key limits, prototype keys) and filenames cleanly", () => {
    expect(sanitizePlainRecord("not-an-object")).toEqual({});
    expect(sanitizePlainRecord([1, 2, 3])).toEqual({});
    const clean = sanitizePlainRecord(
      JSON.parse(
        '{"__proto__":{"polluted":true},"constructor":"bad","okBool":true,"okNum":5,"nan":null,"nested":{"a":1}}',
      ),
      { maxKeys: 2 },
    );
    expect(clean).toEqual({ okBool: true, okNum: 5 });
    expect(sanitizeFilenameSegment("", "fallback-name")).toBe("fallback-name");
    expect(sanitizeFilenameSegment("report/12*test")).toBe("report-12-test");
  });

  it("traps Tab/Shift+Tab cleanly and handles empty/non-Tab edge cases", () => {
    const emptyContainer = document.createElement("div");
    const tabEmpty = new KeyboardEvent("keydown", { key: "Tab", bubbles: true, cancelable: true });
    trapFocusKeyDown(tabEmpty, emptyContainer);
    expect(tabEmpty.defaultPrevented).toBe(true);

    const nonTab = new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true });
    trapFocusKeyDown(nonTab, emptyContainer);
    expect(nonTab.defaultPrevented).toBe(false);

    const container = document.createElement("div");
    const b1 = document.createElement("button");
    b1.textContent = "First";
    const b2 = document.createElement("button");
    b2.textContent = "Last";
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
