"use client";

import { memo, useId, useMemo } from "react";
import type { SortingFrameState } from "@/types/lab";

export const SortingVisual = memo(function SortingVisual({ state }: { state: SortingFrameState }) {
  const titleId = useId();
  const descId = useId();

  const { cmpSet, swpSet, sortedSet } = useMemo(
    () => ({
      cmpSet: new Set(state.comparing),
      swpSet: new Set(state.swapping),
      sortedSet: new Set(state.sortedIndices),
    }),
    [state.comparing, state.sortedIndices, state.swapping],
  );

  const n = state.array.length;
  const maxVal = Math.max(1, ...state.array);
  const width = 640;
  const height = 250;
  const padX = 24;
  const padBottom = 38;
  const padTop = 32;
  const usableW = width - padX * 2;
  const barGap = n > 14 ? 4 : 7;
  const barW = Math.max(12, (usableW - barGap * (n - 1)) / n);
  const maxBarH = height - padTop - padBottom;

  const summaryDesc = `Array of ${n} elements: [${state.array.join(", ")}]. Comparisons: ${state.comparisons}, writes: ${state.writes}, sorted count: ${state.sortedIndices.length}.`;

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center gap-3 text-xs font-semibold text-slate-300">
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-3 w-3 rounded-sm bg-cyan-400" aria-hidden="true" />
          Comparing (C)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-3 w-3 rounded-sm bg-amber-400" aria-hidden="true" />
          Swapping / Writing (S)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-3 w-3 rounded-sm bg-violet-400" aria-hidden="true" />
          Pivot (P)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-3 w-3 rounded-sm bg-emerald-400" aria-hidden="true" />
          Sorted (✓)
        </span>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-labelledby={titleId}
        aria-describedby={descId}
        className="h-auto w-full"
      >
        <title id={titleId}>Sorting array state visualization</title>
        <desc id={descId}>{summaryDesc}</desc>

        <line
          x1={padX}
          y1={height - padBottom}
          x2={width - padX}
          y2={height - padBottom}
          stroke="#64748b"
          strokeWidth="1.5"
        />

        {state.activeRange ? (
          <rect
            x={padX + state.activeRange[0] * (barW + barGap) - 3}
            y={padTop - 16}
            width={(state.activeRange[1] - state.activeRange[0] + 1) * (barW + barGap) - barGap + 6}
            height={maxBarH + 22}
            rx="6"
            fill="#22d3ee"
            fillOpacity="0.07"
            stroke="#22d3ee"
            strokeOpacity="0.88"
            strokeDasharray="4 3"
          />
        ) : null}

        {state.array.map((val, idx) => {
          const barH = Math.max(18, Math.round((val / maxVal) * maxBarH));
          const x = padX + idx * (barW + barGap);
          const y = height - padBottom - barH;

          const isSwap = swpSet.has(idx);
          const isCmp = cmpSet.has(idx);
          const isPivot = state.pivotIndex === idx;
          const isSorted = sortedSet.has(idx);

          let fill = "#64748b";
          let stroke = "#94a3b8";
          let tagColor = "#cbd5e1";
          let tag = "";
          let activeHalo = false;

          if (isSwap) {
            fill = "#fbbf24";
            stroke = "#fde68a";
            tagColor = "#fbbf24";
            tag = "S";
            activeHalo = true;
          } else if (isPivot) {
            fill = "#a78bfa";
            stroke = "#ddd6fe";
            tagColor = "#c4b5fd";
            tag = "P";
            activeHalo = true;
          } else if (isCmp) {
            fill = "#22d3ee";
            stroke = "#a5f3fc";
            tagColor = "#22d3ee";
            tag = "C";
            activeHalo = true;
          } else if (isSorted) {
            fill = "#34d399";
            stroke = "#6ee7b7";
            tagColor = "#34d399";
            tag = "✓";
          }

          return (
            <g key={`bar-${idx}`}>
              {activeHalo ? (
                <rect
                  x={x - 3}
                  y={padTop - 8}
                  width={barW + 6}
                  height={height - padBottom - padTop + 8}
                  rx="4"
                  fill={fill}
                  fillOpacity="0.12"
                />
              ) : null}
              <rect
                x={x}
                y={y}
                width={barW}
                height={barH}
                rx="4"
                fill={fill}
                stroke={stroke}
                strokeWidth="1.5"
                className="transition-[fill,stroke] duration-75"
              />
              <text
                x={x + barW / 2}
                y={y - 5}
                textAnchor="middle"
                className="fill-slate-100 font-mono text-[12px] font-bold"
              >
                {val}
              </text>
              <text
                x={x + barW / 2}
                y={height - padBottom + 14}
                textAnchor="middle"
                className="fill-slate-300 font-mono text-[11px] font-semibold"
              >
                {idx}
              </text>
              {tag ? (
                <text
                  x={x + barW / 2}
                  y={height - padBottom + 28}
                  textAnchor="middle"
                  fill={tagColor}
                  className="font-mono text-[12px] font-bold"
                >
                  {tag}
                </text>
              ) : null}
            </g>
          );
        })}
      </svg>
    </div>
  );
});
