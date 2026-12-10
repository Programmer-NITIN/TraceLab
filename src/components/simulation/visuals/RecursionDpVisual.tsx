"use client";

import { memo, useId, useMemo } from "react";
import type { CallTreeNode, RecursionDpFrameState } from "@/types/lab";

interface PositionedNode {
  node: CallTreeNode;
  x: number;
  y: number;
}

interface CallTreeLayout {
  nodes: PositionedNode[];
  width: number;
  height: number;
}

function layoutCallTree(nodes: readonly CallTreeNode[]): CallTreeLayout {
  if (nodes.length === 0) return { nodes: [], width: 640, height: 255 };
  const childrenMap = new Map<string | null, CallTreeNode[]>();
  for (const n of nodes) {
    const list = childrenMap.get(n.parentId) ?? [];
    list.push(n);
    childrenMap.set(n.parentId, list);
  }

  const maxDepth = Math.max(1, ...nodes.map((n) => n.depth));
  const hasTreeEdges = nodes.some((n) => n.parentId !== null);

  if (!hasTreeEdges) {
    const count = nodes.length;
    const width = Math.max(640, count * 76);
    const span = width - 96;
    return {
      width,
      height: 180,
      nodes: nodes.map((node, idx) => ({
        node,
        x: count === 1 ? width / 2 : 48 + (idx / (count - 1)) * span,
        y: 90,
      })),
    };
  }

  let leafSlot = 0;
  const xCoords = new Map<string, number>();

  function assignX(node: CallTreeNode): number {
    const kids = childrenMap.get(node.id) ?? [];
    if (kids.length === 0) {
      const slot = leafSlot++;
      xCoords.set(node.id, slot);
      return slot;
    }
    const kidXs = kids.map(assignX);
    const avg = kidXs.reduce((a, b) => a + b, 0) / kidXs.length;
    xCoords.set(node.id, avg);
    return avg;
  }

  const roots = childrenMap.get(null) ?? [];
  for (const root of roots) {
    assignX(root);
  }

  const maxSlot = Math.max(1, leafSlot - 1);
  const leafStep = leafSlot > 40 ? 64 : leafSlot > 20 ? 66 : 70;
  const width = Math.max(640, leafSlot * leafStep);
  const height = Math.max(255, maxDepth * 44);
  const innerWidth = width - 84;
  const innerHeight = height - 56;
  return {
    width,
    height,
    nodes: nodes.map((node) => {
      const rawX = xCoords.get(node.id) ?? 0;
      const x = maxSlot === 0 ? width / 2 : 42 + (rawX / maxSlot) * innerWidth;
      const y = 28 + ((node.depth - 1) / Math.max(1, maxDepth - 1)) * innerHeight;
      return { node, x: Math.round(x), y: Math.round(y) };
    }),
  };
}

export const RecursionDpVisual = memo(function RecursionDpVisual({
  state,
}: {
  state: RecursionDpFrameState;
}) {
  const titleId = useId();
  const descId = useId();

  const layout = useMemo(() => layoutCallTree(state.nodes), [state.nodes]);
  const positioned = layout.nodes;
  const posMap = useMemo(() => new Map(positioned.map((p) => [p.node.id, p])), [positioned]);

  const treeDesc = `Call tree with ${state.nodes.length} evaluated nodes, ${state.cacheHits} cache hits, and peak call stack depth ${state.maxDepth}.`;

  return (
    <div className="space-y-3">
      <div className="grid gap-3 md:grid-cols-2">
        <div className="rounded-xl border border-slate-700/80 bg-slate-900/90 p-3">
          <p className="text-xs font-bold text-white">
            Active Call Stack (Depth: {state.callStack.length})
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {state.callStack.length === 0 ? (
              <span className="text-xs text-slate-300">Call stack empty</span>
            ) : (
              state.callStack.map((frameLabel, idx) => (
                <span
                  key={`${frameLabel}-${idx}`}
                  className="rounded-md border border-cyan-400/50 bg-cyan-950/75 px-2 py-0.5 font-mono text-xs font-bold text-cyan-200"
                >
                  {frameLabel}
                </span>
              ))
            )}
          </div>
        </div>

        <div className="rounded-xl border border-slate-700/80 bg-slate-900/90 p-3">
          <p className="text-xs font-bold text-white">
            {state.strategy === "naive-recursion"
              ? "Memo Cache (Disabled in Naive)"
              : "Memo / DP Cache Table"}
          </p>
          {state.memoTable.length === 0 ? (
            <p className="mt-2 text-xs text-slate-300">
              {state.strategy === "naive-recursion"
                ? "No cache — duplicate subtrees are recomputed from scratch."
                : "Subproblem answers appear here as they are solved."}
            </p>
          ) : (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {state.memoTable.map((entry) => (
                <span
                  key={entry.key}
                  className="rounded-md border border-emerald-400/50 bg-emerald-950/70 px-2 py-0.5 font-mono text-xs font-semibold text-emerald-200"
                >
                  [{entry.key}]={entry.value ?? "?"}
                  {entry.hits > 0 ? ` (${entry.hits}× hit)` : ""}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Scaled SVG Call Tree / Tabulation Graph */}
      <div className="rounded-xl border border-slate-700/80 bg-slate-900/90 p-3">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-bold text-white">
            Recursion Call Tree / Subproblem DAG ({state.nodes.length} nodes)
          </span>
          <span className="text-slate-300">
            <strong className="text-cyan-300">Active</strong> ·{" "}
            <strong className="text-emerald-300">MEMO HIT</strong> ·{" "}
            <strong className="text-slate-100">Solved</strong>
          </span>
        </div>

        {positioned.length === 0 ? (
          <p className="py-6 text-center text-xs text-slate-300">
            Press Run or Step Forward to watch the recursive call tree and memo pruning unfold.
          </p>
        ) : (
          <div
            tabIndex={0}
            role="region"
            aria-label="Recursion call tree viewport"
            className="overflow-x-auto rounded-lg"
          >
            <svg
              viewBox={`0 0 ${layout.width} ${layout.height}`}
              width={layout.width}
              height={layout.height}
              role="img"
              aria-labelledby={titleId}
              aria-describedby={descId}
              className={
                layout.width > 640
                  ? "block max-w-none rounded-lg border border-slate-800 bg-[#070b14]"
                  : "h-auto w-full rounded-lg border border-slate-800 bg-[#070b14]"
              }
            >
              <title id={titleId}>Recursion Call Tree Visualization</title>
              <desc id={descId}>{treeDesc}</desc>

              {/* Parent-Child Call Edges */}
              {positioned.map(({ node, x, y }) => {
                if (!node.parentId) return null;
                const parentPos = posMap.get(node.parentId);
                if (!parentPos) return null;
                const isHit = node.status === "memo-hit";
                return (
                  <line
                    key={`edge-${node.id}`}
                    x1={parentPos.x}
                    y1={parentPos.y}
                    x2={x}
                    y2={y}
                    stroke={isHit ? "#34d399" : "#64748b"}
                    strokeWidth="1.6"
                    strokeDasharray={isHit ? "4 3" : undefined}
                  />
                );
              })}

              {/* Call Nodes */}
              {positioned.map(({ node, x, y }) => {
                const isCurrent = node.id === state.activeNodeId;
                let fill = "#1e293b";
                let stroke = "#94a3b8";
                let textFill = "#f8fafc";

                if (node.status === "memo-hit") {
                  fill = "#34d399";
                  stroke = "#a7f3d0";
                  textFill = "#020617";
                } else if (isCurrent || node.status === "active") {
                  fill = "#22d3ee";
                  stroke = "#a5f3fc";
                  textFill = "#020617";
                }

                const labelText =
                  node.status === "memo-hit"
                    ? `${node.label}*`
                    : node.result !== null && node.result !== undefined
                      ? `${node.label}=${node.result}`
                      : node.label;
                const boxW = Math.max(40, labelText.length * 6.8 + 12);

                return (
                  <g key={node.id}>
                    {isCurrent ? (
                      <rect
                        x={x - boxW / 2 - 3}
                        y={y - 15}
                        width={boxW + 6}
                        height="30"
                        rx="8"
                        fill="none"
                        stroke="#67e8f9"
                        strokeWidth="1.5"
                        strokeDasharray="3 2"
                      />
                    ) : null}
                    <rect
                      x={x - boxW / 2}
                      y={y - 12}
                      width={boxW}
                      height="24"
                      rx="6"
                      fill={fill}
                      stroke={stroke}
                      strokeWidth="1.75"
                    />
                    <text
                      x={x}
                      y={y + 4}
                      textAnchor="middle"
                      fill={textFill}
                      className="font-mono text-[11px] font-bold"
                    >
                      {labelText}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        )}
      </div>

      {/* 2D Lattice DP Grid Table (for grid-paths) */}
      {state.dpGrid && state.dpGrid.length > 0 ? (
        <div
          tabIndex={0}
          role="region"
          aria-label="2D Dynamic Programming lattice table"
          className="overflow-x-auto rounded-xl border border-slate-700/80 bg-slate-900/90 p-3"
        >
          <table className="w-full border-collapse text-center font-mono text-xs">
            <caption className="mb-1.5 text-left font-sans text-xs font-bold text-white">
              2D Dynamic Programming Lattice Table (dp[row][col])
            </caption>
            <thead>
              <tr className="border-b border-slate-700 bg-slate-950">
                <th scope="col" className="px-2 py-1 text-slate-200">
                  Row \ Col
                </th>
                {(state.dpGrid[0] ?? []).map((_, cIdx) => (
                  <th key={`col-${cIdx}`} scope="col" className="px-2 py-1 text-slate-200">
                    c={cIdx}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {state.dpGrid.map((rowArr, rIdx) => (
                <tr key={`dp-r-${rIdx}`} className="border-b border-slate-800">
                  <th scope="row" className="bg-slate-950/80 px-2 py-1 font-bold text-slate-200">
                    r={rIdx}
                  </th>
                  {rowArr.map((val, cIdx) => (
                    <td
                      key={`dp-c-${rIdx}-${cIdx}`}
                      className={`px-2 py-1 font-bold ${
                        val > 0 ? "bg-emerald-950/60 text-emerald-200" : "text-slate-400"
                      }`}
                    >
                      {val}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </div>
  );
});
