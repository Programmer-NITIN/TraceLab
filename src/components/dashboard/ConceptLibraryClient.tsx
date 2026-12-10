"use client";

import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  GraduationCap,
  Search,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useLabProgress } from "@/hooks/useLabProgress";
import { LAB_CATALOG } from "@/lib/labs/catalog";
import { computeLabMasteryPercent, isLabMastered } from "@/lib/storage/progressStore";
import { CS_SUBJECT_AREAS, CS_TOPICS, type DifficultyLevel } from "@/types/lab";
import { ConceptThumbnail } from "./ConceptThumbnail";

const DIFFICULTIES: DifficultyLevel[] = ["Beginner", "Intermediate", "Advanced"];

const STAGGER_CLASSES = [
  "",
  "mw-delay-1",
  "mw-delay-2",
  "mw-delay-3",
  "mw-delay-4",
  "mw-delay-5",
] as const;

export function ConceptLibraryClient() {
  const progress = useLabProgress();
  const [search, setSearch] = useState("");
  const [topicFilter, setTopicFilter] = useState<string>("All");
  const [subjectFilter, setSubjectFilter] = useState<string>("All");
  const [difficultyFilter, setDifficultyFilter] = useState<string>("All");

  const filteredLabs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return LAB_CATALOG.filter((lab) => {
      if (topicFilter !== "All" && lab.topic !== topicFilter) return false;
      if (subjectFilter !== "All" && lab.subjectArea !== subjectFilter) return false;
      if (difficultyFilter !== "All" && lab.difficulty !== difficultyFilter) return false;
      if (!q) return true;
      return (
        lab.title.toLowerCase().includes(q) ||
        lab.subtitle.toLowerCase().includes(q) ||
        lab.topic.toLowerCase().includes(q) ||
        lab.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [difficultyFilter, search, subjectFilter, topicFilter]);

  const masteredCount = LAB_CATALOG.filter((lab) => isLabMastered(progress.labs[lab.slug])).length;
  const avgMastery = Math.round(
    LAB_CATALOG.reduce((sum, lab) => sum + computeLabMasteryPercent(progress.labs[lab.slug]), 0) /
      LAB_CATALOG.length,
  );
  const masteredRatioPct = Math.round((masteredCount / LAB_CATALOG.length) * 100);

  // SVG circular telemetry rings (pure SVG geometry attributes -> CSP clean)
  const outerR = 54;
  const outerC = 2 * Math.PI * outerR;
  const outerOffset = outerC - (avgMastery / 100) * outerC;

  const innerR = 42;
  const innerC = 2 * Math.PI * innerR;
  const innerOffset = innerC - (masteredRatioPct / 100) * innerC;

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
      {/* Hero Banner */}
      <section className="animate-mw-fade-up rounded-2xl border border-slate-700/80 bg-[#0d1424]/95 p-6 shadow-2xl">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="max-w-2xl space-y-3">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-400/40 bg-cyan-950/70 px-3 py-1 text-xs font-bold text-cyan-200">
              <Sparkles className="h-3.5 w-3.5 text-cyan-300" aria-hidden="true" />
              Computer Science Interactive Simulation Lab
            </span>
            <h1 className="text-2xl font-bold tracking-tight text-white sm:text-4xl">
              Stop Memorizing Big-O. Trace It, Break It, Understand Why.
            </h1>
            <p className="text-sm leading-relaxed text-slate-300 sm:text-base">
              Predict what happens before pressing run, tweak inputs like skewed data, pivot rules,
              AVL trees, or cache capacity, observe step-by-step execution, and read causal
              explanations of why metrics changed.
            </p>
            <div className="flex flex-wrap gap-2.5 pt-1">
              <Link
                href="/labs/sorting"
                className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-400 px-4 py-2 text-sm font-bold text-slate-950 shadow-lg shadow-cyan-500/20 transition-[background-color,transform] duration-150 hover:bg-cyan-300 active:scale-95"
              >
                Start First Lab
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                href="/compare"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-500 bg-slate-900 px-4 py-2 text-sm font-semibold text-slate-100 transition-colors hover:border-cyan-400/70 hover:bg-slate-800"
              >
                Compare Algorithms A vs B
              </Link>
              {progress.role === "teacher" ? (
                <Link
                  href="/assignments"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-400/50 bg-indigo-950/70 px-4 py-2 text-sm font-bold text-indigo-200 hover:bg-indigo-900/70"
                >
                  <GraduationCap className="h-4 w-4" aria-hidden="true" />
                  Create Shareable Assignment
                </Link>
              ) : null}
              {progress.role === "self-learner" ? (
                <Link
                  href="/challenges"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/50 bg-emerald-950/70 px-4 py-2 text-sm font-bold text-emerald-200 hover:bg-emerald-900/70"
                >
                  Try Self-Paced Challenges
                </Link>
              ) : null}
            </div>
          </div>

          {/* Animated SVG Telemetry Mastery Ring */}
          <div className="flex w-full items-center gap-4 rounded-2xl border border-slate-600/80 bg-[#090f1d] p-4 shadow-inner lg:w-80">
            <div
              className="relative flex h-28 w-28 shrink-0 items-center justify-center"
              role="progressbar"
              aria-valuenow={avgMastery}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuetext={`${avgMastery}% average mastery (${masteredCount} of ${LAB_CATALOG.length} labs mastered)`}
              aria-label="Average computer science lab mastery"
            >
              <svg viewBox="0 0 128 128" className="h-28 w-28 -rotate-90" aria-hidden="true">
                <circle cx="64" cy="64" r={outerR} fill="none" stroke="#64748b" strokeWidth="4" />
                <circle
                  cx="64"
                  cy="64"
                  r={outerR}
                  fill="none"
                  stroke="#22d3ee"
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray={outerC}
                  strokeDashoffset={outerOffset}
                  className="transition-[stroke-dashoffset] duration-500"
                />
                <circle cx="64" cy="64" r={innerR} fill="none" stroke="#64748b" strokeWidth="3.5" />
                <circle
                  cx="64"
                  cy="64"
                  r={innerR}
                  fill="none"
                  stroke="#34d399"
                  strokeWidth="6"
                  strokeLinecap="round"
                  strokeDasharray={innerC}
                  strokeDashoffset={innerOffset}
                  className="transition-[stroke-dashoffset] duration-500"
                />
              </svg>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="font-mono text-base font-bold text-white">
                  {masteredCount} / {LAB_CATALOG.length}
                </span>
                <span className="text-[10px] font-semibold uppercase tracking-wide text-cyan-300">
                  Mastered
                </span>
              </div>
            </div>

            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-300">
                  Your CS Mastery
                </span>
                <Link
                  href="/progress"
                  className="text-xs font-bold text-cyan-300 hover:text-cyan-200 hover:underline"
                >
                  Details
                </Link>
              </div>
              <p className="font-mono text-lg font-bold text-white">
                {masteredCount} / {LAB_CATALOG.length} Labs Mastered
              </p>
              <p className="text-xs text-slate-300">
                Overall readiness: <strong className="text-emerald-300">{avgMastery}%</strong> ·
                Guest-first local persistence
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Concept Library Filter Controls */}
      <section
        aria-label="Concept Library filters"
        className="rounded-xl border border-slate-600/80 bg-slate-900/90 p-4 shadow-lg"
      >
        <div className="grid gap-3 md:grid-cols-4">
          <div>
            <label htmlFor="library-search" className="block text-xs font-bold text-slate-200">
              Search Concepts &amp; Topics
            </label>
            <div className="relative mt-1">
              <Search
                className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-slate-400"
                aria-hidden="true"
              />
              <input
                id="library-search"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="e.g. AVL, Belady, A*, Quick Sort..."
                className="w-full rounded-lg border border-slate-500 bg-slate-950 py-1.5 pl-8 pr-3 text-sm text-slate-100 placeholder:text-slate-400 focus:border-cyan-400"
              />
            </div>
          </div>

          <div>
            <label htmlFor="filter-topic" className="block text-xs font-bold text-slate-200">
              CS Topic
            </label>
            <select
              id="filter-topic"
              value={topicFilter}
              onChange={(e) => setTopicFilter(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-500 bg-slate-950 px-2.5 py-1.5 text-sm text-slate-100"
            >
              <option value="All" className="bg-slate-950 text-slate-100">
                All CS Topics ({LAB_CATALOG.length})
              </option>
              {CS_TOPICS.map((t) => (
                <option key={t} value={t} className="bg-slate-950 text-slate-100">
                  {t}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="filter-subject" className="block text-xs font-bold text-slate-200">
              Subject Area
            </label>
            <select
              id="filter-subject"
              value={subjectFilter}
              onChange={(e) => setSubjectFilter(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-500 bg-slate-950 px-2.5 py-1.5 text-sm text-slate-100"
            >
              <option value="All" className="bg-slate-950 text-slate-100">
                All CS Subjects
              </option>
              {CS_SUBJECT_AREAS.map((s) => (
                <option key={s} value={s} className="bg-slate-950 text-slate-100">
                  {s}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="filter-difficulty" className="block text-xs font-bold text-slate-200">
              Difficulty
            </label>
            <select
              id="filter-difficulty"
              value={difficultyFilter}
              onChange={(e) => setDifficultyFilter(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-500 bg-slate-950 px-2.5 py-1.5 text-sm text-slate-100"
            >
              <option value="All" className="bg-slate-950 text-slate-100">
                All Levels
              </option>
              {DIFFICULTIES.map((d) => (
                <option key={d} value={d} className="bg-slate-950 text-slate-100">
                  {d}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {/* Animated Bento Concept Grid */}
      {filteredLabs.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-700 bg-slate-900/90 p-8 text-center">
          <p className="text-sm font-semibold text-slate-200">
            No simulations match those filters.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearch("");
              setTopicFilter("All");
              setSubjectFilter("All");
              setDifficultyFilter("All");
            }}
            className="mt-3 rounded-lg bg-cyan-400 px-3.5 py-1.5 text-xs font-bold text-slate-950 hover:bg-cyan-300"
          >
            Clear Filters
          </button>
        </div>
      ) : (
        <section
          aria-label="Available Computer Science Simulations"
          className="grid gap-4 md:grid-cols-2 lg:grid-cols-3"
        >
          {filteredLabs.map((lab, idx) => {
            const entry = progress.labs[lab.slug];
            const masteryPct = computeLabMasteryPercent(entry);
            const mastered = isLabMastered(entry);

            const diffBadge =
              lab.difficulty === "Beginner"
                ? "border-emerald-400/40 bg-emerald-950/75 text-emerald-200"
                : lab.difficulty === "Intermediate"
                  ? "border-cyan-400/40 bg-cyan-950/75 text-cyan-200"
                  : "border-violet-400/40 bg-violet-950/75 text-violet-200";

            const delayClass = STAGGER_CLASSES[idx % STAGGER_CLASSES.length] ?? "";

            return (
              <article
                key={lab.slug}
                className={`workbench-card animate-mw-fade-up ${delayClass} group flex flex-col justify-between rounded-2xl border p-4`}
              >
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold">
                    <span className="text-slate-300">{lab.topic}</span>
                    <span className={`rounded-md border px-2 py-0.5 font-bold ${diffBadge}`}>
                      {lab.difficulty}
                    </span>
                  </div>

                  <ConceptThumbnail slug={lab.slug} />

                  <div>
                    <h2 className="text-lg font-bold text-white transition-colors group-hover:text-cyan-200">
                      {lab.title}
                    </h2>
                    <p className="mt-1 text-sm text-slate-300">{lab.subtitle}</p>
                  </div>

                  <div className="rounded-lg border border-slate-800 bg-slate-950/90 px-2.5 py-1.5 font-mono text-xs text-cyan-200">
                    {lab.keyFormulaOrInvariant}
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    <span className="rounded border border-slate-700 bg-slate-800/80 px-2 py-0.5 text-[11px] font-semibold text-slate-200">
                      {lab.subjectArea}
                    </span>
                    {lab.tags.slice(0, 3).map((tag) => (
                      <span
                        key={tag}
                        className="rounded border border-slate-800 bg-slate-950/60 px-2 py-0.5 text-[11px] text-slate-300"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="mt-4 space-y-2.5 border-t border-slate-800 pt-3">
                  <div className="flex items-center justify-between text-xs text-slate-300">
                    <span className="inline-flex items-center gap-1 font-medium">
                      <Clock className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                      {lab.estimatedMinutes} min
                    </span>
                    <span className="inline-flex items-center gap-1 font-bold text-white">
                      {mastered ? (
                        <>
                          <CheckCircle2
                            className="h-3.5 w-3.5 text-emerald-400"
                            aria-hidden="true"
                          />
                          Mastered ({masteryPct}%)
                        </>
                      ) : (
                        `${masteryPct}% complete`
                      )}
                    </span>
                  </div>

                  <Link
                    href={`/labs/${lab.slug}`}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-500 bg-slate-800/90 px-3.5 py-2 text-sm font-bold text-white transition-[border-color,background-color,color] duration-150 hover:border-cyan-300 hover:bg-cyan-400 hover:text-slate-950"
                  >
                    <BookOpen className="h-4 w-4" aria-hidden="true" />
                    Launch Interactive Lab
                  </Link>
                </div>
              </article>
            );
          })}
        </section>
      )}
    </div>
  );
}
