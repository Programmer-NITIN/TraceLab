"use client";

import { CheckCircle2 } from "lucide-react";
import { useRef } from "react";
import { LAB_STAGES, type LabStage } from "@/types/lab";

const STAGE_LABELS: Record<LabStage, { title: string; num: string }> = {
  predict: { num: "1", title: "Predict" },
  experiment: { num: "2", title: "Experiment" },
  understand: { num: "3", title: "Understand" },
  check: { num: "4", title: "Check" },
  challenge: { num: "5", title: "Challenge" },
};

interface StageStepperProps {
  activeStage: LabStage;
  onChange: (stage: LabStage) => void;
  completedStages: Partial<Record<LabStage, boolean>>;
}

export function StageStepper({ activeStage, onChange, completedStages }: StageStepperProps) {
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const handleKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, idx: number) => {
    let nextIdx: number | null = null;
    if (event.key === "ArrowRight") nextIdx = (idx + 1) % LAB_STAGES.length;
    else if (event.key === "ArrowLeft") nextIdx = (idx - 1 + LAB_STAGES.length) % LAB_STAGES.length;
    else if (event.key === "Home") nextIdx = 0;
    else if (event.key === "End") nextIdx = LAB_STAGES.length - 1;

    if (nextIdx !== null) {
      event.preventDefault();
      const targetStage = LAB_STAGES[nextIdx];
      if (!targetStage) return;
      onChange(targetStage);
      tabRefs.current[nextIdx]?.focus();
    }
  };

  return (
    <div
      role="tablist"
      aria-label="Guided simulation stages"
      className="flex flex-wrap gap-1.5 rounded-2xl border border-slate-700/80 bg-slate-900/90 p-1.5 shadow-lg"
    >
      {LAB_STAGES.map((stage, idx) => {
        const active = activeStage === stage;
        const done = Boolean(completedStages[stage]);
        const meta = STAGE_LABELS[stage];
        return (
          <button
            key={stage}
            ref={(el) => {
              tabRefs.current[idx] = el;
            }}
            type="button"
            role="tab"
            id={`tab-${stage}`}
            aria-selected={active}
            aria-controls={active ? `panel-${stage}` : undefined}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(stage)}
            onKeyDown={(e) => handleKeyDown(e, idx)}
            className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition-[background-color,color,box-shadow] duration-150 sm:text-sm ${
              active
                ? "bg-cyan-400 text-slate-950 shadow-md shadow-cyan-500/20"
                : "text-slate-300 hover:bg-slate-800/80 hover:text-white"
            }`}
          >
            <span
              className={`inline-flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-bold ${
                active
                  ? "bg-slate-950 text-cyan-300"
                  : done
                    ? "bg-emerald-950 text-emerald-300 ring-1 ring-emerald-400/50"
                    : "bg-slate-800 text-slate-200"
              }`}
            >
              {meta.num}
            </span>
            <span>{meta.title}</span>
            {done ? (
              <>
                <CheckCircle2
                  className={`h-4 w-4 ${active ? "text-slate-950" : "text-emerald-400"}`}
                  aria-hidden="true"
                />
                <span className="sr-only">completed</span>
              </>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
