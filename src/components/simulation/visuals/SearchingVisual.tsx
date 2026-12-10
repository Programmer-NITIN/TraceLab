"use client";

import { memo, useMemo } from "react";
import type { SearchingFrameState } from "@/types/lab";

export const SearchingVisual = memo(function SearchingVisual({
  state,
}: {
  state: SearchingFrameState;
}) {
  const elimSet = useMemo(() => new Set(state.eliminated), [state.eliminated]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-700/80 bg-slate-900/90 px-3 py-2 text-xs">
        <div className="font-semibold text-slate-200">
          Target Key:{" "}
          <span className="rounded-md bg-cyan-400 px-2 py-0.5 font-mono font-bold text-slate-950">
            {state.target}
          </span>
        </div>
        <div className="flex flex-wrap gap-3 font-mono text-slate-200">
          <span>
            low = <strong className="text-cyan-300">{state.low}</strong>
          </span>
          <span>
            high = <strong className="text-cyan-300">{state.high}</strong>
          </span>
          <span>
            active window ={" "}
            <strong className="text-emerald-300">{Math.max(0, state.high - state.low + 1)}</strong>
          </span>
        </div>
      </div>

      <div
        role="list"
        aria-label="Sorted search array elements"
        className="grid grid-cols-5 gap-1.5 sm:grid-cols-8 md:grid-cols-10"
      >
        {state.array.map((val, idx) => {
          const isFound = state.foundIndex === idx;
          const isProbe = state.probe === idx;
          const isElim = elimSet.has(idx);
          const inWindow = idx >= state.low && idx <= state.high;

          let cardClass = "border-slate-500 bg-slate-900 text-slate-200";
          let indexClass = "text-slate-400";
          let badge = inWindow ? "IN" : "";
          let statusDesc = inWindow ? "in active search window" : "outside window";
          if (isFound) {
            cardClass =
              "border-emerald-200 bg-emerald-400 text-slate-950 ring-2 ring-emerald-300/60";
            indexClass = "text-slate-950";
            badge = "MATCH";
            statusDesc = "matched target";
          } else if (isProbe) {
            cardClass = "border-cyan-200 bg-cyan-400 text-slate-950 ring-2 ring-cyan-300/60";
            indexClass = "text-slate-950";
            badge = "PROBE";
            statusDesc = "current probe";
          } else if (isElim) {
            cardClass = "border-slate-600 bg-slate-950/75 text-slate-400 line-through";
            indexClass = "text-slate-400";
            badge = "×";
            statusDesc = "eliminated";
          } else if (inWindow) {
            cardClass = "border-cyan-400/75 bg-cyan-950/55 text-cyan-100";
            indexClass = "text-cyan-300";
          }

          return (
            <div
              key={`cell-${idx}`}
              role="listitem"
              aria-label={`Index ${idx}, value ${val}, ${statusDesc}`}
              className={`flex flex-col items-center justify-between rounded-lg border px-1.5 py-2 text-center ${cardClass}`}
            >
              <span
                aria-hidden="true"
                className={`font-mono text-[10px] font-semibold ${indexClass}`}
              >
                [{idx}]
              </span>
              <span aria-hidden="true" className="my-0.5 font-mono text-sm font-bold">
                {val}
              </span>
              <span aria-hidden="true" className="font-mono text-[10px] font-bold">
                {badge || "·"}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
});
