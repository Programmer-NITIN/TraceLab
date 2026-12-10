"use client";

import { memo, useId, useMemo } from "react";
import type { TreesFrameState } from "@/types/lab";

export const TreesVisual = memo(function TreesVisual({ state }: { state: TreesFrameState }) {
  const titleId = useId();
  const descId = useId();

  const nodeMap = useMemo(() => new Map(state.nodes.map((n) => [n.id, n])), [state.nodes]);
  const width = state.nodes.reduce((max, n) => Math.max(max, n.x + 54), 640);
  const height = 290;

  const summaryDesc = `${state.mode === "avl-balanced" ? "AVL" : "BST"} tree with ${state.insertedCount} nodes, height ${state.treeHeight} (ideal ${state.idealMinHeight}), ${state.rotationsCount} rotations, ${state.comparisons} comparisons${state.lastRotation ? `, last rotation: ${state.lastRotation}` : ""}${state.searchResult ? `, search: ${state.searchResult}` : ""}.`;

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-slate-300">
        <div className="flex flex-wrap gap-3">
          <span className="text-cyan-300">+ Inserted</span>
          <span className="text-cyan-200">● Active</span>
          <span className="text-violet-300">↻ AVL Rotated</span>
          <span className="text-emerald-300">✓ Found Key</span>
          <span className="text-slate-300">Badge = bf (Balance Factor)</span>
        </div>
        {state.lastRotation ? (
          <span className="rounded-md border border-violet-400/50 bg-violet-950/75 px-2 py-0.5 font-mono text-violet-200">
            {state.lastRotation}
          </span>
        ) : null}
      </div>

      {state.nodes.length === 0 ? (
        <div className="flex h-52 items-center justify-center rounded-xl border border-dashed border-slate-500 bg-slate-900/80 text-xs text-slate-300">
          Empty tree — press Run or Step Forward to insert keys one by one.
        </div>
      ) : (
        <div
          tabIndex={0}
          role="region"
          aria-label="Binary Search Tree diagram viewport"
          className="overflow-x-auto rounded-xl"
        >
          <svg
            viewBox={`0 0 ${width} ${height}`}
            width={width > 640 ? width : undefined}
            height={width > 640 ? height : undefined}
            role="img"
            aria-labelledby={titleId}
            aria-describedby={descId}
            className={
              width > 640
                ? "block max-w-none rounded-xl border border-slate-600 bg-[#070b14]"
                : "h-auto w-full rounded-xl border border-slate-600 bg-[#070b14]"
            }
          >
            <title id={titleId}>Binary Search Tree and Balance Factors Visualization</title>
            <desc id={descId}>{summaryDesc}</desc>

            {state.nodes.map((node) => {
              const left = node.leftId ? nodeMap.get(node.leftId) : null;
              const right = node.rightId ? nodeMap.get(node.rightId) : null;
              return (
                <g key={`edges-${node.id}`}>
                  {left ? (
                    <line
                      x1={node.x}
                      y1={node.y}
                      x2={left.x}
                      y2={left.y}
                      stroke="#64748b"
                      strokeWidth="2"
                    />
                  ) : null}
                  {right ? (
                    <line
                      x1={node.x}
                      y1={node.y}
                      x2={right.x}
                      y2={right.y}
                      stroke="#64748b"
                      strokeWidth="2"
                    />
                  ) : null}
                </g>
              );
            })}

            {state.nodes.map((node) => {
              let fill = "#1e293b";
              let stroke = "#94a3b8";
              let textFill = "#f8fafc";
              let stateTag = "";

              if (node.state === "rotated") {
                fill = "#a78bfa";
                stroke = "#ddd6fe";
                textFill = "#020617";
                stateTag = "↻";
              } else if (node.state === "found") {
                fill = "#34d399";
                stroke = "#a7f3d0";
                textFill = "#020617";
                stateTag = "✓";
              } else if (node.state === "inserted") {
                fill = "#22d3ee";
                stroke = "#a5f3fc";
                textFill = "#020617";
                stateTag = "+";
              } else if (node.state === "active") {
                fill = "#22d3ee";
                stroke = "#a5f3fc";
                textFill = "#020617";
                stateTag = "●";
              }

              const unbalanced = Math.abs(node.balanceFactor) > 1;

              return (
                <g key={node.id}>
                  {stateTag ? (
                    <circle
                      cx={node.x}
                      cy={node.y}
                      r="20"
                      fill="none"
                      stroke={stroke}
                      strokeWidth="1.5"
                      strokeDasharray={node.state === "rotated" ? "3 2" : undefined}
                    />
                  ) : null}
                  <circle
                    cx={node.x}
                    cy={node.y}
                    r="16"
                    fill={fill}
                    stroke={stroke}
                    strokeWidth="2"
                  />
                  <text
                    x={node.x}
                    y={node.y + 4.5}
                    textAnchor="middle"
                    fill={textFill}
                    className="font-mono text-[13px] font-bold"
                  >
                    {node.value}
                  </text>
                  {stateTag ? (
                    <text
                      x={node.x - 19}
                      y={node.y - 11}
                      textAnchor="middle"
                      fill={stroke}
                      className="font-mono text-[11px] font-bold"
                    >
                      {stateTag}
                    </text>
                  ) : null}
                  <rect
                    x={node.x + 11}
                    y={node.y - 21}
                    width="28"
                    height="15"
                    rx="4"
                    fill={unbalanced ? "#4c0519" : "#0f172a"}
                    stroke={unbalanced ? "#fb7185" : "#94a3b8"}
                  />
                  <text
                    x={node.x + 25}
                    y={node.y - 10}
                    textAnchor="middle"
                    fill={unbalanced ? "#fecdd3" : "#f1f5f9"}
                    className="font-mono text-[10px] font-bold"
                  >
                    {node.balanceFactor > 0 ? `+${node.balanceFactor}` : node.balanceFactor}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      )}
    </div>
  );
});
