"use client";

import { memo, useId, useMemo } from "react";
import type { ChartSeries } from "@/types/lab";

interface LineChartProps {
  title: string;
  xLabel: string;
  yLabel: string;
  series: ChartSeries[];
  activeX?: number;
}

const CHART_WIDTH = 620;
const CHART_HEIGHT = 228;
const PAD_LEFT = 54;
const PAD_RIGHT = 20;
const PAD_TOP = 20;
const PAD_BOTTOM = 42;
const PLOT_W = CHART_WIDTH - PAD_LEFT - PAD_RIGHT;
const PLOT_H = CHART_HEIGHT - PAD_TOP - PAD_BOTTOM;

const DARK_CHART_PALETTE = ["#22d3ee", "#34d399", "#fbbf24", "#a78bfa"] as const;

function findNearestPoint(
  points: ReadonlyArray<{ x: number; y: number }>,
  targetX: number,
): { x: number; y: number } {
  const first = points[0];
  if (!first) return { x: 0, y: 0 };
  const last = points[points.length - 1];
  if (last && targetX >= last.x) return last;
  if (targetX <= first.x) return first;

  let lo = 0;
  let hi = points.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    const midPt = points[mid];
    if (midPt && midPt.x < targetX) lo = mid + 1;
    else hi = mid;
  }
  const curr = points[lo] ?? first;
  const prev = points[Math.max(0, lo - 1)] ?? curr;
  return Math.abs(prev.x - targetX) <= Math.abs(curr.x - targetX) ? prev : curr;
}

function toDarkChartStroke(color: string, idx: number): string {
  const normalized = color.toLowerCase();
  if (normalized === "#1d4ed8" || normalized === "#2563eb") return "#22d3ee";
  if (normalized === "#0f766e" || normalized === "#047857") return "#34d399";
  if (normalized === "#b45309" || normalized === "#d97706") return "#fbbf24";
  if (normalized === "#dc2626" || normalized === "#b91c1c") return "#fb7185";
  if (normalized === "#475569" || normalized === "#334155" || normalized === "#0f172a") {
    return "#cbd5e1";
  }
  return DARK_CHART_PALETTE[idx % DARK_CHART_PALETTE.length] ?? "#22d3ee";
}

interface StaticLayersProps {
  series: ChartSeries[];
  xLabel: string;
  yLabel: string;
  maxX: number;
  maxY: number;
}

const ChartStaticLayers = memo(function ChartStaticLayers({
  series,
  xLabel,
  yLabel,
  maxX,
  maxY,
}: StaticLayersProps) {
  const toSvgX = (x: number) => PAD_LEFT + (x / maxX) * PLOT_W;
  const toSvgY = (y: number) => PAD_TOP + PLOT_H - (y / maxY) * PLOT_H;
  const yTicks = Array.from(new Set([0, 0.5, 1].map((ratio) => Math.round(ratio * maxY))));

  return (
    <>
      {yTicks.map((tickVal, idx) => {
        const yPos = toSvgY(tickVal);
        return (
          <g key={`${tickVal}-${idx}`}>
            <line
              x1={PAD_LEFT}
              y1={yPos}
              x2={CHART_WIDTH - PAD_RIGHT}
              y2={yPos}
              stroke="#64748b"
              strokeOpacity="0.82"
              strokeDasharray="3 3"
            />
            <text
              x={PAD_LEFT - 8}
              y={yPos + 4}
              textAnchor="end"
              className="fill-slate-200 text-[12px] font-medium"
            >
              {tickVal}
            </text>
          </g>
        );
      })}

      <line
        x1={PAD_LEFT}
        y1={PAD_TOP}
        x2={PAD_LEFT}
        y2={PAD_TOP + PLOT_H}
        stroke="#64748b"
        strokeWidth="1.5"
      />
      <line
        x1={PAD_LEFT}
        y1={PAD_TOP + PLOT_H}
        x2={CHART_WIDTH - PAD_RIGHT}
        y2={PAD_TOP + PLOT_H}
        stroke="#64748b"
        strokeWidth="1.5"
      />

      <text
        x={PAD_LEFT + PLOT_W / 2}
        y={CHART_HEIGHT - 8}
        textAnchor="middle"
        className="fill-slate-200 text-[12px] font-semibold"
      >
        {xLabel} (0 → {maxX})
      </text>
      <text
        x={15}
        y={PAD_TOP + PLOT_H / 2}
        textAnchor="middle"
        transform={`rotate(-90 15 ${PAD_TOP + PLOT_H / 2})`}
        className="fill-slate-200 text-[12px] font-semibold"
      >
        {yLabel}
      </text>

      {series.map((s, idx) => {
        const strokeColor = toDarkChartStroke(s.color, idx);
        const d = s.points
          .map(
            (p, pIdx) =>
              `${pIdx === 0 ? "M" : "L"}${toSvgX(p.x).toFixed(1)},${toSvgY(p.y).toFixed(1)}`,
          )
          .join(" ");
        return (
          <path
            key={s.id}
            d={d}
            fill="none"
            stroke={strokeColor}
            strokeWidth="2.5"
            strokeDasharray={s.strokeDasharray}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        );
      })}
    </>
  );
});

export const LineChart = memo(function LineChart({
  title,
  xLabel,
  yLabel,
  series,
  activeX,
}: LineChartProps) {
  const titleId = useId();
  const descId = useId();

  const { maxX, maxY, summaryText } = useMemo(() => {
    const allPoints = series.flatMap((s) => s.points);
    const activeSummary =
      activeX !== undefined
        ? series
            .map((s) => `${s.label}@${activeX}: ${findNearestPoint(s.points, activeX).y}`)
            .join(", ")
        : "";
    return {
      maxX: Math.max(1, ...allPoints.map((p) => p.x)),
      maxY: Math.max(1, ...allPoints.map((p) => p.y)),
      summaryText: [
        series
          .map((s) => {
            const lastPt = s.points[s.points.length - 1];
            return `${s.label}: final ${lastPt?.y ?? 0}`;
          })
          .join("; "),
        activeSummary ? `Current step (${activeSummary})` : "",
      ]
        .filter(Boolean)
        .join(" | "),
    };
  }, [activeX, series]);

  const toSvgX = (x: number) => PAD_LEFT + (x / maxX) * PLOT_W;
  const toSvgY = (y: number) => PAD_TOP + PLOT_H - (y / maxY) * PLOT_H;

  return (
    <div className="rounded-2xl border border-slate-600/80 bg-slate-900/95 p-4 shadow-lg">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-bold text-white">{title}</h3>
        <div className="flex flex-wrap items-center gap-3 text-xs font-medium text-slate-300">
          {series.map((s, idx) => {
            const strokeColor = toDarkChartStroke(s.color, idx);
            return (
              <span key={s.id} className="inline-flex items-center gap-1.5">
                <svg width="20" height="8" aria-hidden="true">
                  <line
                    x1="0"
                    y1="4"
                    x2="20"
                    y2="4"
                    stroke={strokeColor}
                    strokeWidth="2.5"
                    strokeDasharray={s.strokeDasharray}
                  />
                </svg>
                {s.label}
              </span>
            );
          })}
        </div>
      </div>

      <svg
        viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}
        role="img"
        aria-labelledby={titleId}
        aria-describedby={descId}
        className="h-auto w-full rounded-lg bg-[#070b14]"
      >
        <title id={titleId}>{title}</title>
        <desc id={descId}>{summaryText}</desc>

        <ChartStaticLayers
          series={series}
          xLabel={xLabel}
          yLabel={yLabel}
          maxX={maxX}
          maxY={maxY}
        />

        {activeX !== undefined ? (
          <g>
            <line
              x1={toSvgX(Math.min(maxX, Math.max(0, activeX)))}
              y1={PAD_TOP}
              x2={toSvgX(Math.min(maxX, Math.max(0, activeX)))}
              y2={PAD_TOP + PLOT_H}
              stroke="#22d3ee"
              strokeWidth="1.5"
              strokeDasharray="4 3"
            />
            {series.map((s, idx) => {
              const strokeColor = toDarkChartStroke(s.color, idx);
              const nearest = findNearestPoint(s.points, activeX);
              return (
                <circle
                  key={`dot-${s.id}`}
                  cx={toSvgX(nearest.x)}
                  cy={toSvgY(nearest.y)}
                  r="4.5"
                  fill={strokeColor}
                  stroke="#090f1d"
                  strokeWidth="1.75"
                />
              );
            })}
          </g>
        ) : null}
      </svg>
    </div>
  );
});
