"use client";

import { BarChart3, CheckCircle2, Download, RotateCcw } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import { useLabProgress } from "@/hooks/useLabProgress";
import { LAB_CATALOG } from "@/lib/labs/catalog";
import {
  computeLabMasteryPercent,
  isLabMastered,
  resetAllProgress,
  updateProfilePreferences,
} from "@/lib/storage/progressStore";
import { downloadJsonFile } from "@/lib/utils/browserActions";

export function ProgressDashboardClient() {
  const progress = useLabProgress();
  const [confirmReset, setConfirmReset] = useState(false);
  const [nameSavedMsg, setNameSavedMsg] = useState<string | null>(null);
  const [nameDraft, setNameDraft] = useState<string | null>(null);
  const resetBtnRef = useRef<HTMLButtonElement | null>(null);
  const cancelBtnRef = useRef<HTMLButtonElement | null>(null);

  const masteredCount = LAB_CATALOG.filter((l) => isLabMastered(progress.labs[l.slug])).length;
  const totalRuns = LAB_CATALOG.reduce((sum, l) => sum + progress.labs[l.slug].runsObserved, 0);
  const avgMastery = Math.round(
    LAB_CATALOG.reduce((sum, l) => sum + computeLabMasteryPercent(progress.labs[l.slug]), 0) /
      LAB_CATALOG.length,
  );

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
      <section className="animate-mw-fade-up flex flex-col justify-between gap-4 rounded-2xl border border-slate-600/80 bg-slate-900/90 p-5 shadow-xl sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-cyan-300">
            <BarChart3 className="h-4 w-4" aria-hidden="true" />
            Mastery &amp; Learning Progress
          </div>
          <h1 className="mt-1 text-2xl font-bold text-white">CS Concept Understanding Tracker</h1>
          <p className="mt-1 text-sm text-slate-300">
            Mastery requires completing a hypothesis prediction, running the simulation, and passing
            either the Knowledge Check (≥ 2/3) or Challenge mode.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const clean = (nameDraft ?? progress.displayName).trim() || "Learner";
              updateProfilePreferences(progress.role, clean);
              setNameDraft(null);
              setNameSavedMsg(`Saved name "${clean}" for completion receipts.`);
            }}
            className="flex items-center gap-1.5"
          >
            <label htmlFor="profile-display-name" className="sr-only">
              Learner Display Name
            </label>
            <input
              id="profile-display-name"
              type="text"
              maxLength={50}
              value={nameDraft ?? progress.displayName}
              onChange={(e) => setNameDraft(e.target.value)}
              placeholder="Display Name"
              className="w-36 rounded-lg border border-slate-500 bg-slate-950 px-2.5 py-2 text-xs font-semibold text-slate-100 placeholder:text-slate-400"
            />
            <button
              type="submit"
              className="min-h-9 rounded-lg border border-slate-500 bg-slate-800 px-2.5 py-2 text-xs font-bold text-slate-100 hover:border-cyan-400/70 hover:bg-slate-700"
            >
              Save Name
            </button>
          </form>

          <button
            type="button"
            onClick={() => downloadJsonFile("tracelab-progress", progress)}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-500 bg-slate-800 px-3 py-2 text-xs font-bold text-slate-100 hover:border-cyan-400/70 hover:bg-slate-700"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Export JSON
          </button>

          {!confirmReset ? (
            <button
              ref={resetBtnRef}
              type="button"
              onClick={() => {
                setConfirmReset(true);
                requestAnimationFrame(() => cancelBtnRef.current?.focus());
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-400/55 bg-rose-950/60 px-3 py-2 text-xs font-bold text-rose-200 hover:bg-rose-900/70"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Reset Progress
            </button>
          ) : (
            <div
              role="group"
              aria-label="Confirm progress reset"
              className="flex items-center gap-1.5 rounded-lg border border-rose-400/65 bg-rose-950/80 px-2.5 py-1.5"
            >
              <span className="text-xs font-bold text-rose-100">Confirm reset?</span>
              <button
                type="button"
                onClick={() => {
                  resetAllProgress();
                  setConfirmReset(false);
                  requestAnimationFrame(() => resetBtnRef.current?.focus());
                }}
                className="rounded bg-rose-500 px-2.5 py-1 text-xs font-bold text-slate-950 hover:bg-rose-400"
              >
                Yes, Reset
              </button>
              <button
                ref={cancelBtnRef}
                type="button"
                onClick={() => {
                  setConfirmReset(false);
                  requestAnimationFrame(() => resetBtnRef.current?.focus());
                }}
                className="rounded border border-slate-500 bg-slate-800 px-2.5 py-1 text-xs font-semibold text-slate-100 hover:bg-slate-700"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </section>

      {nameSavedMsg ? (
        <p
          role="status"
          className="rounded-xl border border-emerald-400/45 bg-emerald-950/55 px-4 py-2 text-xs font-semibold text-emerald-100"
        >
          {nameSavedMsg}
        </p>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-600/80 bg-slate-900/90 p-4 shadow-md">
          <p className="text-xs font-bold uppercase text-slate-300">Labs Mastered</p>
          <p className="mt-1 font-mono text-2xl font-bold text-white">
            {masteredCount} / {LAB_CATALOG.length}
          </p>
        </div>
        <div className="rounded-xl border border-cyan-500/45 bg-slate-900/90 p-4 shadow-md">
          <p className="text-xs font-bold uppercase text-slate-300">Average Mastery Score</p>
          <p className="mt-1 font-mono text-2xl font-bold text-cyan-300">{avgMastery}%</p>
        </div>
        <div className="rounded-xl border border-emerald-500/45 bg-slate-900/90 p-4 shadow-md">
          <p className="text-xs font-bold uppercase text-slate-300">Completed Simulation Runs</p>
          <p className="mt-1 font-mono text-2xl font-bold text-emerald-300">{totalRuns}</p>
        </div>
      </div>

      <div
        tabIndex={0}
        role="region"
        aria-label="Per-lab CS concept progress table"
        className="overflow-x-auto rounded-2xl border border-slate-600/80 bg-slate-900/90 p-4 shadow-xl"
      >
        <table className="w-full border-collapse text-left text-xs sm:text-sm">
          <caption className="mb-3 text-left text-sm font-bold text-white">
            Per-Lab Computer Science Concept Progress
          </caption>
          <thead>
            <tr className="border-b border-slate-700 bg-slate-950/90">
              <th scope="col" className="px-3 py-2.5 font-bold text-slate-200">
                Laboratory
              </th>
              <th scope="col" className="px-3 py-2.5 font-bold text-slate-200">
                Predict
              </th>
              <th scope="col" className="px-3 py-2.5 font-bold text-slate-200">
                Runs
              </th>
              <th scope="col" className="px-3 py-2.5 font-bold text-slate-200">
                Guided Steps
              </th>
              <th scope="col" className="px-3 py-2.5 font-bold text-slate-200">
                Quiz
              </th>
              <th scope="col" className="px-3 py-2.5 font-bold text-slate-200">
                Challenge
              </th>
              <th scope="col" className="px-3 py-2.5 font-bold text-slate-200">
                Mastery
              </th>
            </tr>
          </thead>
          <tbody>
            {LAB_CATALOG.map((lab) => {
              const e = progress.labs[lab.slug];
              const pct = computeLabMasteryPercent(e);
              const mastered = isLabMastered(e);
              return (
                <tr key={lab.slug} className="border-b border-slate-800 hover:bg-slate-800/45">
                  <td className="px-3 py-2.5 font-semibold text-slate-100">
                    <Link
                      href={`/labs/${lab.slug}`}
                      className="text-cyan-300 hover:text-cyan-200 hover:underline"
                    >
                      {lab.title}
                    </Link>
                  </td>
                  <td className="px-3 py-2.5 text-slate-300">
                    {e.predictionCompleted ? "Done" : "Pending"}
                  </td>
                  <td className="px-3 py-2.5 font-mono text-slate-200">{e.runsObserved}</td>
                  <td className="px-3 py-2.5 font-mono text-slate-200">
                    {Math.min(
                      lab.guidedStepCount,
                      e.completedStepIds.filter((id) => !id.startsWith("assign-step-")).length,
                    )}{" "}
                    / {lab.guidedStepCount}
                  </td>
                  <td className="px-3 py-2.5 font-mono text-slate-200">
                    {e.quizBestScore} / {e.quizTotal}
                  </td>
                  <td className="px-3 py-2.5">
                    {e.challengeSolved ? (
                      <span className="inline-flex items-center gap-1 font-bold text-emerald-300">
                        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                        Solved
                      </span>
                    ) : (
                      <span className="text-slate-400">Open</span>
                    )}
                  </td>
                  <td className="px-3 py-2.5 font-mono font-bold text-white">
                    {pct}% {mastered ? "★" : ""}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
