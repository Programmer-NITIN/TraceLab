"use client";

import { ArrowRight, CheckCircle2, HelpCircle, XCircle } from "lucide-react";
import { useState } from "react";
import type { LabDefinition, SimulationTrace } from "@/types/lab";

interface PredictionPanelProps {
  lab: LabDefinition;
  trace: SimulationTrace;
  onRecorded: (matched: boolean) => void;
  onProceedToExperiment: () => void;
}

export function PredictionPanel({
  lab,
  trace,
  onRecorded,
  onProceedToExperiment,
}: PredictionPanelProps) {
  const [selectedId, setSelectedId] = useState<string>("");
  const [submitted, setSubmitted] = useState(false);

  const actual = lab.curriculum.prediction.evaluateActual(trace);
  const matched = submitted && selectedId === actual.correctOptionId;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedId) return;
    setSubmitted(true);
    onRecorded(selectedId === actual.correctOptionId);
  };

  return (
    <section
      id="panel-predict"
      role="tabpanel"
      aria-labelledby="tab-predict"
      className="animate-mw-panel-in rounded-2xl border border-slate-600/80 bg-slate-900/90 p-4 shadow-xl"
    >
      <div className="flex items-start gap-2.5">
        <HelpCircle className="mt-0.5 h-5 w-5 shrink-0 text-cyan-300" aria-hidden="true" />
        <div>
          <h2 className="text-base font-bold text-white">Stage 1: Predict Before Running</h2>
          <p className="mt-0.5 text-sm text-slate-300">{lab.curriculum.prediction.prompt}</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="mt-3 space-y-2.5">
        <fieldset className="space-y-2">
          <legend className="sr-only">Choose your prediction</legend>
          {lab.curriculum.prediction.options.map((opt) => {
            const isChecked = selectedId === opt.id;
            return (
              <label
                key={opt.id}
                className={`flex cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2.5 text-sm font-medium transition-colors ${
                  isChecked
                    ? "border-cyan-400 bg-cyan-950/55 text-white"
                    : "border-slate-500/80 bg-slate-950/70 text-slate-200 hover:border-slate-300 hover:bg-slate-800/70"
                }`}
              >
                <input
                  type="radio"
                  name="prediction-choice"
                  value={opt.id}
                  checked={isChecked}
                  onChange={() => {
                    setSelectedId(opt.id);
                    setSubmitted(false);
                  }}
                  className="h-4 w-4 accent-cyan-400"
                />
                <span>{opt.label}</span>
              </label>
            );
          })}
        </fieldset>

        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          <button
            type="submit"
            disabled={!selectedId}
            className="rounded-lg bg-cyan-400 px-4 py-2 text-sm font-bold text-slate-950 hover:bg-cyan-300 disabled:opacity-45"
          >
            Check Hypothesis
          </button>
          <button
            type="button"
            onClick={onProceedToExperiment}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-500 bg-slate-800 px-3.5 py-2 text-sm font-semibold text-slate-100 hover:border-cyan-400/70 hover:bg-slate-700"
          >
            Go to Experiment
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </form>

      {submitted ? (
        <div
          role="status"
          className={`mt-3 rounded-xl border p-3 text-sm ${
            matched
              ? "border-emerald-400/50 bg-emerald-950/60 text-emerald-100"
              : "border-amber-400/50 bg-amber-950/60 text-amber-100"
          }`}
        >
          <div className="flex items-center gap-2 font-bold">
            {matched ? (
              <>
                <CheckCircle2 className="h-4 w-4 text-emerald-300" aria-hidden="true" />
                <span>Spot on! Your hypothesis matched the deterministic trace.</span>
              </>
            ) : (
              <>
                <XCircle className="h-4 w-4 text-amber-300" aria-hidden="true" />
                <span>Surprise! Experimentation reveals why intuition differed:</span>
              </>
            )}
          </div>
          <p className="mt-1">{actual.explanation}</p>
        </div>
      ) : null}
    </section>
  );
}
