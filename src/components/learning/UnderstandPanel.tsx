"use client";

import { ArrowRightLeft, BookOpenCheck, Lightbulb, ShieldAlert, Sparkles } from "lucide-react";
import { useRef } from "react";
import { formatMetricDeltaBadge } from "@/lib/learning/explainDelta";
import type { DifferentialExplanation, LabDefinition, SimulationTrace } from "@/types/lab";

interface UnderstandPanelProps {
  lab: LabDefinition;
  trace: SimulationTrace;
  delta: DifferentialExplanation;
  onCompareWithPreset?: (presetParams: Record<string, unknown>) => void;
}

export function UnderstandPanel({ lab, trace, delta, onCompareWithPreset }: UnderstandPanelProps) {
  const panelRef = useRef<HTMLElement | null>(null);

  return (
    <section
      ref={panelRef}
      id="panel-understand"
      role="tabpanel"
      aria-labelledby="tab-understand"
      tabIndex={0}
      className="animate-mw-panel-in space-y-4 rounded-2xl border border-slate-600/80 bg-slate-900/90 p-4 shadow-xl"
    >
      {/* Differential Causal Explanation Card */}
      <div className="rounded-xl border border-cyan-400/40 bg-cyan-950/35 p-4">
        <div className="flex items-center gap-2">
          <ArrowRightLeft className="h-5 w-5 text-cyan-300" aria-hidden="true" />
          <h2 className="text-base font-bold text-white">
            Why Did the Result Change? ({delta.headline})
          </h2>
        </div>
        <p className="mt-1.5 text-sm font-medium text-slate-100">{delta.causalExplanation}</p>

        {!delta.hasComparison && onCompareWithPreset && lab.presets.length > 0 ? (
          <div className="mt-3 space-y-1.5">
            <p className="text-xs font-bold text-cyan-200">
              One-Click Comparison: Apply an alternative preset to see exact metric deltas:
            </p>
            <div className="flex flex-wrap gap-2">
              {lab.presets.slice(0, 3).map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    onCompareWithPreset(preset.params);
                    requestAnimationFrame(() => panelRef.current?.focus());
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-cyan-400/40 bg-slate-950 px-2.5 py-1.5 text-xs font-bold text-cyan-200 hover:bg-cyan-400 hover:text-slate-950"
                >
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  Compare vs. {preset.label}
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {delta.metricDeltas.length > 0 && delta.hasComparison ? (
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {delta.metricDeltas.map((m) => {
              const badge = formatMetricDeltaBadge(m);
              return (
                <div
                  key={m.key}
                  className="rounded-lg border border-slate-600/80 bg-slate-950/85 p-2.5 text-xs"
                >
                  <p className="font-bold text-slate-300">{m.label}</p>
                  <p className="mt-0.5 font-mono font-bold text-white">
                    {m.before} → {m.after}
                  </p>
                  <p className={`font-mono text-[11px] font-bold ${badge.colorClass}`}>
                    {badge.text}
                  </p>
                </div>
              );
            })}
          </div>
        ) : null}

        <ul className="mt-3 list-disc space-y-1 pl-5 text-xs text-slate-200 sm:text-sm">
          {delta.mechanisms.map((note, idx) => (
            <li key={`mech-${idx}`}>{note}</li>
          ))}
        </ul>
      </div>

      {/* Complexity Bounds Table */}
      <div className="rounded-xl border border-slate-700/80 bg-slate-950/75 p-3.5">
        <h3 className="text-sm font-bold text-white">Complexity Profile</h3>
        <div className="mt-2 grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
          <div className="rounded-lg border border-slate-800 bg-slate-900 p-2.5">
            <span className="font-semibold text-slate-300">Best Case</span>
            <p className="mt-0.5 font-mono font-bold text-emerald-300">
              {trace.complexitySummary.bestCase}
            </p>
          </div>
          <div className="rounded-lg border border-slate-800 bg-slate-900 p-2.5">
            <span className="font-semibold text-slate-300">Average Case</span>
            <p className="mt-0.5 font-mono font-bold text-cyan-300">
              {trace.complexitySummary.averageCase}
            </p>
          </div>
          <div className="rounded-lg border border-slate-800 bg-slate-900 p-2.5">
            <span className="font-semibold text-slate-300">Worst Case</span>
            <p className="mt-0.5 font-mono font-bold text-amber-300">
              {trace.complexitySummary.worstCase}
            </p>
          </div>
          <div className="rounded-lg border border-slate-800 bg-slate-900 p-2.5">
            <span className="font-semibold text-slate-300">Auxiliary Space</span>
            <p className="mt-0.5 font-mono font-bold text-slate-100">
              {trace.complexitySummary.spaceComplexity}
            </p>
          </div>
        </div>
      </div>

      {/* Invariants & Misconceptions */}
      <div className="grid gap-3 md:grid-cols-2">
        <div className="rounded-xl border border-emerald-400/35 bg-emerald-950/25 p-3.5">
          <div className="flex items-center gap-1.5 text-sm font-bold text-emerald-200">
            <BookOpenCheck className="h-4 w-4 text-emerald-300" aria-hidden="true" />
            Core Algorithmic Invariants
          </div>
          <ul className="mt-2 list-disc space-y-1.5 pl-4 text-xs text-slate-200">
            {lab.curriculum.invariants.map((inv, idx) => (
              <li key={`inv-${idx}`}>{inv}</li>
            ))}
          </ul>
        </div>

        <div className="rounded-xl border border-amber-400/35 bg-amber-950/25 p-3.5">
          <div className="flex items-center gap-1.5 text-sm font-bold text-amber-200">
            <ShieldAlert className="h-4 w-4 text-amber-300" aria-hidden="true" />
            Common Memorization Traps
          </div>
          <ul className="mt-2 list-disc space-y-1.5 pl-4 text-xs text-slate-200">
            {lab.curriculum.misconceptions.map((m, idx) => (
              <li key={`mis-${idx}`}>{m}</li>
            ))}
          </ul>
        </div>
      </div>

      <div className="rounded-xl border border-slate-700/80 bg-slate-950/75 p-3.5 text-xs text-slate-200">
        <div className="flex items-center gap-1.5 font-bold text-white">
          <Lightbulb className="h-4 w-4 text-cyan-300" aria-hidden="true" />
          Where Engineers Use This
        </div>
        <p className="mt-1">{lab.curriculum.realWorldApplication}</p>
      </div>
    </section>
  );
}
