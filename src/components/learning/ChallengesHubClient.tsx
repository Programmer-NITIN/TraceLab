"use client";

import { ArrowRight, CheckCircle2, Trophy } from "lucide-react";
import Link from "next/link";
import { useLabProgress } from "@/hooks/useLabProgress";
import { LAB_CATALOG } from "@/lib/labs/catalog";

export function ChallengesHubClient() {
  const progress = useLabProgress();
  const solvedCount = LAB_CATALOG.filter((lab) => progress.labs[lab.slug].challengeSolved).length;

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
      <section className="animate-mw-fade-up flex flex-col justify-between gap-4 rounded-2xl border border-slate-600/80 bg-slate-900/90 p-5 shadow-xl sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-amber-300">
            <Trophy className="h-4 w-4" aria-hidden="true" />
            CS Hands-On Challenge Mode
          </div>
          <h1 className="mt-1 text-2xl font-bold text-white">
            Break Worst Cases &amp; Prove CS Invariants
          </h1>
          <p className="mt-1 text-sm text-slate-300">
            Every challenge is verified deterministically against the simulation engine — not
            multiple-choice memorization.
          </p>
        </div>

        <div className="rounded-xl border border-amber-400/50 bg-amber-950/60 px-5 py-3 text-center">
          <p className="text-xs font-bold uppercase text-amber-200">Challenges Solved</p>
          <p className="mt-0.5 font-mono text-2xl font-bold text-white">
            {solvedCount} / {LAB_CATALOG.length}
          </p>
        </div>
      </section>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {LAB_CATALOG.map((lab, idx) => {
          const solved = progress.labs[lab.slug].challengeSolved;
          return (
            <article
              key={lab.slug}
              className={`workbench-card animate-mw-fade-up flex flex-col justify-between rounded-2xl border p-4 ${
                idx < 5 ? `mw-delay-${idx + 1}` : ""
              } ${
                solved
                  ? "border-emerald-400/60 bg-emerald-950/35"
                  : "border-slate-600/80 bg-slate-900/90"
              }`}
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-slate-300">{lab.shortTitle}</span>
                  {solved ? (
                    <span className="inline-flex items-center gap-1 rounded-md border border-emerald-400/50 bg-emerald-950/80 px-2 py-0.5 text-emerald-200">
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Solved
                    </span>
                  ) : (
                    <span className="rounded-md border border-slate-500 bg-slate-800 px-2 py-0.5 text-slate-300">
                      Open
                    </span>
                  )}
                </div>
                <h2 className="text-base font-bold text-white">{lab.challenge.title}</h2>
                <p className="text-sm text-slate-300">{lab.challenge.goal}</p>
              </div>

              <Link
                href={`/labs/${lab.slug}?stage=challenge`}
                className="mt-4 inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-500 bg-slate-800 px-3.5 py-2 text-sm font-bold text-white transition-[border-color,background-color,color] hover:border-cyan-300 hover:bg-cyan-400 hover:text-slate-950"
              >
                Attempt Challenge
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </article>
          );
        })}
      </div>
    </div>
  );
}
