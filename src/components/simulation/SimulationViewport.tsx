"use client";

import { Lock, Table2 } from "lucide-react";
import { memo, useEffect, useState } from "react";
import { usePlaybackController } from "@/hooks/usePlaybackController";
import type { SimulationTrace } from "@/types/lab";
import { LineChart } from "./LineChart";
import { PlaybackControls } from "./PlaybackControls";
import { LabVisualRouter } from "./visuals/LabVisualRouter";

interface SimulationViewportProps {
  trace: SimulationTrace;
  invariantLabel?: string;
  predictionLocked?: boolean;
  resetKey?: string;
  onStepChange?: (stepIndex: number) => void;
  onRunObserved?: () => void;
  onTogglePathCell?: (row: number, col: number) => void;
}

const TraceTableRow = memo(function TraceTableRow({
  row,
  rowIndex,
  isActive,
}: {
  row: Array<string | number>;
  rowIndex: number;
  isActive: boolean;
}) {
  return (
    <tr
      className={`border-b border-slate-800 ${
        isActive
          ? "bg-cyan-950/60 font-semibold text-cyan-100"
          : "bg-transparent text-slate-300 hover:bg-slate-800/40"
      }`}
    >
      {row.map((cell, cIdx) => (
        <td key={`c-${rowIndex}-${cIdx}`} className="px-2.5 py-1.5">
          {cell}
        </td>
      ))}
    </tr>
  );
});

const ExecutionTraceTable = memo(function ExecutionTraceTable({
  title,
  columns,
  rows,
  activeStep,
}: {
  title: string;
  columns: string[];
  rows: Array<Array<string | number>>;
  activeStep: number;
}) {
  return (
    <div
      tabIndex={0}
      role="region"
      aria-label="Execution trace table"
      className="max-h-72 overflow-auto rounded-2xl border border-slate-600/80 bg-slate-900/95 p-3.5 shadow-xl"
    >
      <table className="w-full border-collapse text-left text-xs">
        <caption className="mb-2 text-left text-sm font-bold text-white">
          {title} — Complete Step-by-Step Execution Log ({rows.length} steps)
        </caption>
        <thead>
          <tr className="border-b border-slate-700 bg-slate-950">
            {columns.map((col) => (
              <th key={col} scope="col" className="px-2.5 py-2 font-bold text-slate-200">
                {col}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, idx) => (
            <TraceTableRow
              key={`row-${idx}`}
              row={row}
              rowIndex={idx}
              isActive={idx === activeStep}
            />
          ))}
        </tbody>
      </table>
    </div>
  );
});

export function SimulationViewport({
  trace,
  invariantLabel,
  predictionLocked = false,
  resetKey,
  onStepChange,
  onRunObserved,
  onTogglePathCell,
}: SimulationViewportProps) {
  const [showTable, setShowTable] = useState(false);

  const controller = usePlaybackController(trace.frames.length, {
    onComplete: onRunObserved,
    resetKey,
  });

  const displayStepIndex = predictionLocked ? 0 : controller.stepIndex;

  useEffect(() => {
    onStepChange?.(displayStepIndex);
  }, [displayStepIndex, onStepChange]);

  const currentFrame = trace.frames[displayStepIndex] ?? trace.frames[0];
  const politeAnnouncement = controller.status === "playing" ? "" : (currentFrame?.narration ?? "");

  const handleViewportKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (predictionLocked) return;
    const tag = (event.target as HTMLElement).tagName;
    if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA") {
      return;
    }
    if (event.key === " " && tag !== "BUTTON" && tag !== "A") {
      event.preventDefault();
      controller.togglePlay();
    } else if (event.key === "[") {
      event.preventDefault();
      controller.stepBackward();
    } else if (event.key === "]") {
      event.preventDefault();
      controller.stepForward();
    } else if (event.key.toLowerCase() === "r") {
      event.preventDefault();
      controller.reset();
    }
  };

  return (
    <div
      role="region"
      tabIndex={0}
      onKeyDown={handleViewportKeyDown}
      aria-label={`${trace.title} interactive simulation stage. Shortcuts: Space play or pause, [ and ] step backward or forward, R reset.`}
      className="space-y-3 rounded-2xl"
    >
      {/* Live Oscilloscope Visual Stage */}
      <h2 className="sr-only">Simulation Visualization and Live Telemetry</h2>
      <div className="rounded-2xl border border-slate-600/80 bg-slate-900/95 p-4 shadow-xl">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-md border border-cyan-400/50 bg-cyan-950/80 px-2.5 py-0.5 font-mono text-xs font-bold text-cyan-200">
              {currentFrame?.phaseLabel ?? "Ready"}
            </span>
            <span className="text-xs font-medium text-slate-300">
              {trace.complexitySummary.theoreticalLabel}
            </span>
            {currentFrame?.formulaBadge ? (
              <span className="rounded-md border border-slate-600 bg-slate-950 px-2 py-0.5 font-mono text-[11px] font-semibold text-emerald-300">
                {currentFrame.formulaBadge}
              </span>
            ) : null}
          </div>
          {!predictionLocked ? (
            <button
              type="button"
              onClick={() => setShowTable((prev) => !prev)}
              aria-expanded={showTable}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-500 bg-slate-800 px-2.5 py-1 text-xs font-semibold text-slate-200 hover:border-cyan-400/70 hover:text-white"
            >
              <Table2 className="h-3.5 w-3.5" aria-hidden="true" />
              {showTable ? "Hide Text Trace" : "Accessible Text Trace"}
            </button>
          ) : null}
        </div>

        {invariantLabel ? (
          <p className="mb-2.5 rounded-lg border border-slate-700 bg-slate-950/90 px-3 py-1.5 font-mono text-xs font-medium text-slate-200">
            Invariant: <span className="text-cyan-200">{invariantLabel}</span>
          </p>
        ) : null}

        {trace.inputWarning ? (
          <div
            role="status"
            className="mb-3 rounded-lg border border-amber-400/50 bg-amber-950/60 px-3 py-2 text-xs font-semibold text-amber-200"
          >
            {trace.inputWarning}
          </div>
        ) : null}

        <div className="oscilloscope-stage rounded-xl border border-slate-700 p-3">
          {currentFrame ? (
            <LabVisualRouter
              visualState={currentFrame.visualState}
              onTogglePathCell={onTogglePathCell}
            />
          ) : null}
        </div>

        {/* Terminal-Style Step Console Caption Bar */}
        <div className="mt-3 rounded-xl border border-slate-600/80 bg-[#050811] px-3.5 py-2.5 text-xs text-slate-100 shadow-inner sm:text-sm">
          <span className="mr-2 font-mono font-bold text-cyan-300">[Step {displayStepIndex}]</span>
          <span>{currentFrame?.narration}</span>
        </div>
        <div className="sr-only" aria-live="polite" aria-atomic="true">
          {politeAnnouncement}
        </div>
      </div>

      {predictionLocked ? (
        <div
          role="note"
          className="flex items-start gap-2.5 rounded-2xl border border-cyan-400/50 bg-cyan-950/40 px-4 py-3 text-xs text-cyan-100 sm:text-sm"
        >
          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-cyan-300" aria-hidden="true" />
          <p>
            <strong>Hypothesis Shield Active:</strong> Outcome metrics, playback trace, and
            complexity graphs remain hidden until you click <strong>Check Hypothesis</strong> below
            (or open <strong>Stage 2: Experiment</strong>).
          </p>
        </div>
      ) : (
        <>
          {/* Transport & Timeline Scrubber */}
          <PlaybackControls controller={controller} totalSteps={trace.frames.length} />

          {/* Summary Telemetry Cards */}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {trace.summaryMetrics.map((metric) => {
              const toneRing =
                metric.tone === "success"
                  ? "border-emerald-400/50 bg-emerald-950/35"
                  : metric.tone === "warning"
                    ? "border-amber-400/50 bg-amber-950/35"
                    : metric.tone === "danger"
                      ? "border-rose-400/50 bg-rose-950/35"
                      : metric.tone === "primary"
                        ? "border-cyan-400/50 bg-cyan-950/35"
                        : "border-slate-600/80 bg-slate-900/90";

              return (
                <div key={metric.key} className={`rounded-xl border p-3 shadow-md ${toneRing}`}>
                  <p className="text-[11px] font-bold uppercase tracking-wide text-slate-300">
                    {metric.label}
                  </p>
                  <p className="mt-1 font-mono text-lg font-bold text-white">
                    {metric.value}
                    {metric.unit ? (
                      <span className="ml-1 text-xs font-medium text-slate-300">{metric.unit}</span>
                    ) : null}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-300">{metric.description}</p>
                </div>
              );
            })}
          </div>

          {/* Synchronized Live Complexity Chart */}
          <LineChart
            title={trace.chartTitle}
            xLabel={trace.chartXLabel}
            yLabel={trace.chartYLabel}
            series={trace.chartSeries}
            activeX={displayStepIndex}
          />

          {/* Accessible Tabular Step Trace (All steps, memoized rows) */}
          {showTable ? (
            <ExecutionTraceTable
              title={trace.title}
              columns={trace.tableColumns}
              rows={trace.tableRows}
              activeStep={displayStepIndex}
            />
          ) : null}
        </>
      )}
    </div>
  );
}
