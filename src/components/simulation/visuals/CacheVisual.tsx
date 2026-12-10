"use client";

import { memo } from "react";
import type { CacheFrameState } from "@/types/lab";

export const CacheVisual = memo(function CacheVisual({ state }: { state: CacheFrameState }) {
  return (
    <div className="space-y-3">
      {state.outcome !== "init" && state.beladyWarning ? (
        <div
          role="status"
          className="rounded-xl border border-rose-400/55 bg-rose-950/75 px-3 py-2 text-xs font-semibold text-rose-100"
        >
          {state.beladyWarning}
        </div>
      ) : null}

      <div>
        <p className="mb-1.5 text-xs font-bold text-slate-200">CPU Page Reference Stream</p>
        <div className="flex flex-wrap gap-1.5">
          {state.stream.map((page, idx) => {
            const isCurrent = idx === state.currentIndex;
            const isPast = idx < state.currentIndex;
            let cls = "border-slate-500 bg-slate-900 text-slate-200";
            let subCls = "text-slate-400";
            if (isCurrent) {
              cls =
                state.outcome === "hit"
                  ? "border-emerald-200 bg-emerald-400 text-slate-950 ring-2 ring-emerald-300/60"
                  : "border-rose-200 bg-rose-400 text-slate-950 ring-2 ring-rose-300/60";
              subCls = "text-slate-950";
            } else if (isPast) {
              cls = "border-slate-600 bg-slate-950 text-slate-400";
              subCls = "text-slate-400";
            }
            return (
              <span
                key={`req-${idx}`}
                className={`inline-flex min-w-8 flex-col items-center rounded-md border px-2 py-1 font-mono text-xs font-bold ${cls}`}
              >
                <span>{page}</span>
                <span className={`text-[10px] font-semibold ${subCls}`}>
                  #{idx + 1}
                  {isCurrent ? (state.outcome === "hit" ? " HIT" : " MISS") : ""}
                </span>
              </span>
            );
          })}
        </div>
      </div>

      <div>
        <div className="mb-1.5 flex items-center justify-between text-xs">
          <span className="font-bold text-slate-200">
            Cache Memory Frames ({state.slots.length} / {state.capacity} occupied)
          </span>
          {state.outcome !== "init" ? (
            <span
              className={`rounded-md border px-2 py-0.5 font-mono font-bold ${
                state.outcome === "hit"
                  ? "border-emerald-400/50 bg-emerald-950/75 text-emerald-200"
                  : "border-rose-400/50 bg-rose-950/75 text-rose-200"
              }`}
            >
              {state.outcome === "hit"
                ? `HIT (Page ${state.currentPage})`
                : state.evictedPage !== null
                  ? `MISS → Evicted Page ${state.evictedPage}`
                  : `MISS → Loaded Page ${state.currentPage}`}
            </span>
          ) : null}
        </div>

        <div className="grid gap-2 sm:grid-cols-2 md:grid-cols-3">
          {Array.from({ length: state.capacity }).map((_, slotIdx) => {
            const slot = state.slots[slotIdx];
            if (!slot) {
              return (
                <div
                  key={`empty-${slotIdx}`}
                  className="flex h-20 items-center justify-center rounded-xl border border-dashed border-slate-500 bg-slate-900/60 text-xs font-medium text-slate-300"
                >
                  Frame {slotIdx + 1}: Empty
                </div>
              );
            }
            const isJustAccessed = slot.page === state.currentPage;
            return (
              <div
                key={`slot-${slotIdx}`}
                className={`rounded-xl border p-2.5 ${
                  isJustAccessed
                    ? "border-cyan-400 bg-cyan-950/50 ring-1 ring-cyan-400/50"
                    : "border-slate-500 bg-slate-900/90"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-slate-300">
                    Frame {slotIdx + 1}
                  </span>
                  <span className="rounded-md bg-cyan-400 px-2 py-0.5 font-mono text-sm font-bold text-slate-950">
                    Page {slot.page}
                  </span>
                </div>
                <div className="mt-2 grid grid-cols-3 gap-1 font-mono text-[10px] text-slate-200">
                  <span>In: #{slot.insertedAt + 1}</span>
                  <span>Used: #{slot.lastUsedAt + 1}</span>
                  <span>Freq: {slot.frequency}×</span>
                </div>
                <p className="mt-1 font-mono text-[10px] text-slate-300">
                  Next use: {slot.nextUse !== null ? `#${slot.nextUse + 1}` : "Never"}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Step-by-Step Cache Frame Matrix Table */}
      {state.timeline.length > 0 ? (
        <div
          tabIndex={0}
          role="region"
          aria-label="Page replacement frame matrix table"
          className="overflow-x-auto rounded-xl border border-slate-700/80 bg-slate-900/95 p-2.5"
        >
          <table className="w-full border-collapse text-center font-mono text-xs">
            <caption className="mb-1.5 text-left font-sans text-xs font-bold text-white">
              Page Replacement Frame Matrix Across Requests (#1–#{state.timeline.length})
            </caption>
            <thead>
              <tr className="border-b border-slate-700 bg-slate-950">
                <th scope="col" className="px-2 py-1 text-left font-sans text-slate-200">
                  Slot / Request
                </th>
                {state.timeline.map((step) => (
                  <th
                    key={`hdr-${step.requestIndex}`}
                    scope="col"
                    className="px-2 py-1 text-cyan-200"
                  >
                    P{step.page}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: state.capacity }).map((_, frameRow) => (
                <tr key={`f-row-${frameRow}`} className="border-b border-slate-800">
                  <th
                    scope="row"
                    className="bg-slate-950/75 px-2 py-1 text-left font-sans text-slate-200"
                  >
                    Frame {frameRow + 1}
                  </th>
                  {state.timeline.map((step) => (
                    <td
                      key={`f-cell-${frameRow}-${step.requestIndex}`}
                      className="px-2 py-1 text-slate-100"
                    >
                      {step.framesAfter[frameRow] ?? "·"}
                    </td>
                  ))}
                </tr>
              ))}
              <tr className="bg-slate-950/80 font-bold">
                <th scope="row" className="px-2 py-1 text-left font-sans text-slate-200">
                  Outcome
                </th>
                {state.timeline.map((step) => (
                  <td
                    key={`f-out-${step.requestIndex}`}
                    className={`px-2 py-1 ${
                      step.outcome === "hit" ? "text-emerald-300" : "text-rose-300"
                    }`}
                  >
                    {step.outcome === "hit" ? "HIT" : "MISS"}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      ) : null}
    </div>
  );
});
