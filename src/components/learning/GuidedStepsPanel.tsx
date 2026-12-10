"use client";

import { CheckSquare, ChevronDown, ChevronUp, Compass, NotebookPen, Square } from "lucide-react";
import { useState } from "react";
import type { LabDefinition } from "@/types/lab";

interface GuidedStepsPanelProps {
  lab: LabDefinition;
  completedStepIds: string[];
  onToggleStep: (stepId: string) => void;
  studentNote?: string;
  onSaveNote?: (note: string) => void;
  customGoal?: string;
  customSteps?: string[];
  customExplorationPrompt?: string;
}

export function GuidedStepsPanel({
  lab,
  completedStepIds,
  onToggleStep,
  studentNote = "",
  onSaveNote,
  customGoal,
  customSteps,
  customExplorationPrompt,
}: GuidedStepsPanelProps) {
  const [openQuestionId, setOpenQuestionId] = useState<string | null>(null);
  const completedSet = new Set(completedStepIds);
  const activeStepIds = customSteps
    ? customSteps.map((_, idx) => `assign-step-${idx}`)
    : lab.curriculum.guidedSteps.map((s) => s.id);
  const completedActiveCount = activeStepIds.filter((id) => completedSet.has(id)).length;

  return (
    <section
      id="panel-experiment"
      role="tabpanel"
      aria-labelledby="tab-experiment"
      tabIndex={0}
      className="animate-mw-panel-in space-y-4 rounded-2xl border border-slate-700/80 bg-slate-900/90 p-4 shadow-xl"
    >
      <div>
        <div className="flex items-center gap-2">
          <Compass className="h-5 w-5 text-cyan-300" aria-hidden="true" />
          <h2 className="text-base font-bold text-white">Guided Experiment Goal</h2>
        </div>
        <p className="mt-1 text-sm text-slate-200">{customGoal ?? lab.curriculum.goal}</p>
      </div>

      <div className="space-y-2">
        <h3 className="text-xs font-bold uppercase tracking-wide text-slate-300">
          Steps to Try ({completedActiveCount}/{activeStepIds.length} completed)
        </h3>
        {customSteps ? (
          <ul className="space-y-2">
            {customSteps.map((stepText, idx) => {
              const id = `assign-step-${idx}`;
              const checked = completedStepIds.includes(id);
              return (
                <li key={id}>
                  <button
                    type="button"
                    onClick={() => onToggleStep(id)}
                    aria-pressed={checked}
                    className={`flex w-full items-start gap-2.5 rounded-xl border p-3 text-left text-sm transition-colors ${
                      checked
                        ? "border-emerald-400/50 bg-emerald-950/45 text-white"
                        : "border-slate-700/80 bg-slate-950/75 text-slate-200 hover:border-slate-500 hover:bg-slate-800/75"
                    }`}
                  >
                    {checked ? (
                      <CheckSquare
                        className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300"
                        aria-hidden="true"
                      />
                    ) : (
                      <Square
                        className="mt-0.5 h-4 w-4 shrink-0 text-slate-400"
                        aria-hidden="true"
                      />
                    )}
                    <span>{stepText}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <ul className="space-y-2">
            {lab.curriculum.guidedSteps.map((step) => {
              const checked = completedStepIds.includes(step.id);
              return (
                <li key={step.id}>
                  <button
                    type="button"
                    onClick={() => onToggleStep(step.id)}
                    aria-pressed={checked}
                    className={`flex w-full items-start gap-2.5 rounded-xl border p-3 text-left transition-colors ${
                      checked
                        ? "border-emerald-400/50 bg-emerald-950/45"
                        : "border-slate-700/80 bg-slate-950/75 hover:border-slate-500 hover:bg-slate-800/75"
                    }`}
                  >
                    {checked ? (
                      <CheckSquare
                        className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300"
                        aria-hidden="true"
                      />
                    ) : (
                      <Square
                        className="mt-0.5 h-4 w-4 shrink-0 text-slate-400"
                        aria-hidden="true"
                      />
                    )}
                    <div className="space-y-0.5">
                      <p className="text-sm font-bold text-white">{step.title}</p>
                      <p className="text-xs text-slate-300">{step.instruction}</p>
                      <p className="text-xs font-medium text-cyan-300">
                        Observe: {step.observationPrompt}
                      </p>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="space-y-2 border-t border-slate-800 pt-3">
        <h3 className="text-xs font-bold uppercase tracking-wide text-slate-300">
          Exploration Questions
        </h3>
        {customExplorationPrompt ? (
          <div className="rounded-xl border border-cyan-400/40 bg-cyan-950/40 p-3 text-sm text-cyan-100">
            {customExplorationPrompt}
          </div>
        ) : null}
        {lab.curriculum.explorationQuestions.map((q) => {
          const isOpen = openQuestionId === q.id;
          return (
            <div key={q.id} className="rounded-xl border border-slate-700/80 bg-slate-950/75">
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => setOpenQuestionId(isOpen ? null : q.id)}
                className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left text-xs font-bold text-slate-100 hover:text-cyan-200 sm:text-sm"
              >
                <span>{q.question}</span>
                {isOpen ? (
                  <ChevronUp className="h-4 w-4 shrink-0 text-slate-300" aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-4 w-4 shrink-0 text-slate-300" aria-hidden="true" />
                )}
              </button>
              {isOpen ? (
                <div className="space-y-1.5 border-t border-slate-800 bg-slate-900/90 px-3 py-2.5 text-xs text-slate-200">
                  <p>
                    <strong className="text-amber-300">Hint:</strong> {q.hint}
                  </p>
                  <p>
                    <strong className="text-emerald-300">Why:</strong> {q.modelAnswer}
                  </p>
                </div>
              ) : null}
            </div>
          );
        })}
      </div>

      {onSaveNote ? (
        <div className="space-y-1.5 border-t border-slate-800 pt-3">
          <label
            htmlFor={`lab-note-${lab.slug}`}
            className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-200"
          >
            <NotebookPen className="h-3.5 w-3.5 text-cyan-300" aria-hidden="true" />
            Your Lab Observation Notes (Saved Locally &amp; Exported in Report)
          </label>
          <textarea
            id={`lab-note-${lab.slug}`}
            rows={2}
            maxLength={1500}
            value={studentNote}
            onChange={(e) => onSaveNote(e.target.value)}
            placeholder="Write what changed when you tweaked the inputs..."
            className="w-full rounded-lg border border-slate-500 bg-slate-950 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-400 focus:border-cyan-400"
          />
        </div>
      ) : null}
    </section>
  );
}
