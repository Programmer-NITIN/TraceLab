import { describe, expect, it } from "vitest";
import { runTreesSimulation, treesParamsSchema } from "@/lib/cs/trees";

describe("BST & AVL Simulation Engine", () => {
  it("shows unbalanced BST degrades to height n on sorted input while AVL compacts height", () => {
    const bst = runTreesSimulation({
      mode: "unbalanced-bst",
      workload: "ascending-sorted",
      size: 10,
      searchMode: "last-inserted",
    });
    const avl = runTreesSimulation({
      mode: "avl-balanced",
      workload: "ascending-sorted",
      size: 10,
      searchMode: "last-inserted",
    });

    const bstHeight = Number(bst.summaryMetrics.find((m) => m.key === "treeHeight")?.value);
    const avlHeight = Number(avl.summaryMetrics.find((m) => m.key === "treeHeight")?.value);
    const avlRotations = Number(avl.summaryMetrics.find((m) => m.key === "rotationsCount")?.value);

    expect(bstHeight).toBe(10);
    expect(avlHeight).toBeLessThanOrEqual(4);
    expect(avlRotations).toBeGreaterThan(0);
  });

  it("handles zig-zag LR/RL double rotations while keeping every |bf| <= 1", () => {
    const avl = runTreesSimulation({
      mode: "avl-balanced",
      workload: "zigzag-rotations",
      size: 9,
      searchMode: "missing",
    });
    const last = avl.frames[avl.frames.length - 1];
    expect(last?.visualState.kind).toBe("trees");
    if (last?.visualState.kind === "trees") {
      expect(last.visualState.searchResult).toBe("not-found");
      for (const node of last.visualState.nodes) {
        expect(Math.abs(node.balanceFactor)).toBeLessThanOrEqual(1);
      }
    }
  });

  it("validates descending and custom sequence bounds", () => {
    expect(() => treesParamsSchema.parse({ size: 99 })).toThrow();
    const desc = runTreesSimulation({
      mode: "avl-balanced",
      workload: "descending-sorted",
      size: 8,
    });
    expect(desc.frames.length).toBeGreaterThan(5);

    const customDupes = runTreesSimulation({
      mode: "avl-balanced",
      workload: "custom",
      customSequence: "40, 20, 40, 60, 10",
      searchMode: "custom",
      customSearch: 20,
    });
    expect(customDupes.inputWarning).toContain("Duplicate keys");
    const finalFrame = customDupes.frames[customDupes.frames.length - 1];
    if (finalFrame?.visualState.kind === "trees") {
      expect(finalFrame.visualState.searchResult).toBe("found");
    }

    // 15-node tree expands layout coordinates past 640px to prevent adjacent badge overlap
    const wide = runTreesSimulation({ mode: "avl-balanced", workload: "random", size: 15 });
    const wideLast = wide.frames[wide.frames.length - 1];
    if (wideLast?.visualState.kind === "trees") {
      expect(Math.max(...wideLast.visualState.nodes.map((n) => n.x))).toBeGreaterThan(800);
    }
  });
});
