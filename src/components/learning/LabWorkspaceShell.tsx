"use client";

import {
  ArrowLeft,
  Bot,
  Check,
  Copy,
  Download,
  GitCompare,
  GraduationCap,
  RotateCcw,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useMentor } from "@/components/ai/MentorContext";
import { ParameterControl } from "@/components/simulation/ParameterControl";
import { SimulationViewport } from "@/components/simulation/SimulationViewport";
import { useLabProgress } from "@/hooks/useLabProgress";
import {
  decodeAssignmentToken,
  decodeParamsToken,
  encodeParamsToken,
} from "@/lib/assignments/codec";
import { coordKey, getTerrainTopology } from "@/lib/cs/pathfinding/engine";
import { pathfindingParamsSchema } from "@/lib/cs/pathfinding/schema";
import { evaluateLabSimulation, getLabDefinition, sanitizeLabParams } from "@/lib/labs/registry";
import { explainSimulationDelta } from "@/lib/learning/explainDelta";
import {
  recordAssignmentCompleted,
  recordChallengeSolved,
  recordPredictionResult,
  recordQuizScore,
  recordSimulationRun,
  recordUnderstandReviewed,
  saveComparisonSlot,
  saveStudentNote,
  toggleGuidedStep,
} from "@/lib/storage/progressStore";
import { copyToClipboard, downloadJsonFile } from "@/lib/utils/browserActions";
import { LAB_STAGES, type LabSlug, type LabStage } from "@/types/lab";
import { GuidedStepsPanel } from "./GuidedStepsPanel";
import { PredictionPanel } from "./PredictionPanel";
import { QuizAndChallengePanel } from "./QuizAndChallengePanel";
import { StageStepper } from "./StageStepper";
import { UnderstandPanel } from "./UnderstandPanel";

interface LabWorkspaceShellProps {
  slug: LabSlug;
  initialStageParam?: string;
  initialParamsToken?: string;
  initialAssignmentToken?: string;
}

function parseStage(raw?: string): LabStage {
  if (raw && (LAB_STAGES as readonly string[]).includes(raw)) {
    return raw as LabStage;
  }
  return "predict";
}

function getCustomListKey(slug: LabSlug): string | null {
  switch (slug) {
    case "sorting":
    case "searching":
      return "customArray";
    case "trees":
      return "customSequence";
    case "cache":
      return "customStream";
    default:
      return null;
  }
}

export function LabWorkspaceShell({
  slug,
  initialStageParam,
  initialParamsToken,
  initialAssignmentToken,
}: LabWorkspaceShellProps) {
  const lab = getLabDefinition(slug) ?? getLabDefinition("sorting");

  const assignment = useMemo(
    () => (initialAssignmentToken ? decodeAssignmentToken(initialAssignmentToken) : null),
    [initialAssignmentToken],
  );

  const initialParams = useMemo(() => {
    if (!lab) return {};
    if (assignment && assignment.labSlug === lab.slug) {
      return sanitizeLabParams(lab.slug, assignment.presetParams);
    }
    if (initialParamsToken) {
      const decoded = decodeParamsToken(lab.slug, initialParamsToken);
      if (decoded) return decoded;
    }
    return { ...lab.defaultParams };
  }, [assignment, initialParamsToken, lab]);

  const [stage, setStage] = useState<LabStage>(() => parseStage(initialStageParam));
  const [params, setParams] = useState<Record<string, unknown>>(initialParams);
  const [previousParams, setPreviousParams] = useState<Record<string, unknown> | null>(null);
  const [previousTrace, setPreviousTrace] = useState<ReturnType<
    typeof evaluateLabSimulation
  > | null>(null);
  const [unlockedParamsSignature, setUnlockedParamsSignature] = useState<string | null>(null);
  const [copiedMsg, setCopiedMsg] = useState<string | null>(null);

  const paramsRef = useRef(params);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latestTraceRef = useRef<ReturnType<typeof evaluateLabSimulation> | null>(null);

  useEffect(() => {
    paramsRef.current = params;
  }, [params]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  const progress = useLabProgress();
  const labProgress = progress.labs[slug];
  const { setActiveLabMeta, clearActiveLabMeta, setActiveStepIndex, openMentor } = useMentor();

  useEffect(() => {
    return () => {
      clearActiveLabMeta();
    };
  }, [clearActiveLabMeta]);

  const trace = useMemo(() => evaluateLabSimulation(slug, params), [slug, params]);

  useEffect(() => {
    latestTraceRef.current = trace;
  }, [trace]);

  const paramsSignature = useMemo(() => JSON.stringify(trace.params), [trace.params]);
  const isPredictionLocked = stage === "predict" && unlockedParamsSignature !== paramsSignature;

  // Compute causal delta lazily only when viewing Understand tab without re-evaluating prior run
  const delta = useMemo(() => {
    if (stage !== "understand") {
      return explainSimulationDelta(null, trace);
    }
    return explainSimulationDelta(previousTrace, trace);
  }, [previousTrace, stage, trace]);

  useEffect(() => {
    setActiveLabMeta({
      slug,
      params,
      previousParams: previousParams ?? undefined,
      predictionLocked: isPredictionLocked,
    });
  }, [slug, params, previousParams, isPredictionLocked, setActiveLabMeta]);

  useEffect(() => {
    if (stage === "understand") {
      recordUnderstandReviewed(slug);
    }
  }, [slug, stage]);

  const lockedSet = useMemo(
    () => new Set(assignment && assignment.labSlug === slug ? assignment.lockedKeys : []),
    [assignment, slug],
  );

  const commitParams = useCallback(
    (nextRaw: Record<string, unknown>) => {
      const prev = paramsRef.current;
      const sanitized = sanitizeLabParams(slug, nextRaw);
      paramsRef.current = sanitized;
      setPreviousTrace(latestTraceRef.current);
      setPreviousParams(prev);
      setParams(sanitized);
    },
    [slug],
  );

  const handleParamChange = useCallback(
    (key: string, nextValue: unknown) => {
      if (lockedSet.has(key)) return;
      commitParams({ ...paramsRef.current, [key]: nextValue });
    },
    [commitParams, lockedSet],
  );

  const handleApplyPreset = useCallback(
    (presetParams: Record<string, unknown>) => {
      if (lockedSet.size > 0) return;
      commitParams(presetParams);
    },
    [commitParams, lockedSet.size],
  );

  const handleTogglePathCell = useCallback(
    (row: number, col: number) => {
      if (slug !== "pathfinding" || lockedSet.has("terrain")) return;
      const parsed = pathfindingParamsSchema.safeParse(paramsRef.current);
      if (!parsed.success) return;
      const { walls, weights } = getTerrainTopology(parsed.data);
      const key = coordKey(row, col);

      if (walls.has(key)) {
        walls.delete(key);
        weights.set(key, 5);
      } else if (weights.has(key)) {
        weights.delete(key);
      } else {
        walls.add(key);
      }

      commitParams({
        ...paramsRef.current,
        terrain: "custom",
        customWalls: [...walls].sort().join(";"),
        customWeights: [...weights.keys()].sort().join(";"),
      });
    },
    [commitParams, lockedSet, slug],
  );

  const handleCopyShareLink = async () => {
    if (typeof window === "undefined") return;
    const token = encodeParamsToken(slug, params);
    const url = `${window.location.origin}/labs/${slug}?stage=${stage}&p=${token}`;
    const ok = await copyToClipboard(url);
    setCopiedMsg(ok ? "Link copied!" : "Copy URL from address bar");
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    copyTimerRef.current = setTimeout(() => setCopiedMsg(null), 2200);
  };

  const handleExportLabReport = () => {
    const report = {
      exportedAt: new Date().toISOString(),
      labSlug: slug,
      labTitle: lab?.title ?? slug,
      learnerRole: progress.role,
      learnerName: progress.displayName,
      assignment:
        assignment && assignment.labSlug === slug
          ? { id: assignment.id, title: assignment.title, teacherName: assignment.teacherName }
          : null,
      configuredParams: params,
      finalOutcome: trace.finalOutcomeSummary,
      complexity: trace.complexitySummary,
      runsObserved: labProgress.runsObserved,
      predictionMatched: labProgress.predictionMatched,
      completedGuidedSteps: labProgress.completedStepIds,
      quizBestScore: `${labProgress.quizBestScore}/${labProgress.quizTotal}`,
      challengeSolved: labProgress.challengeSolved,
      studentNote: labProgress.studentNote,
    };
    const stem =
      assignment && assignment.labSlug === slug
        ? `tracelab-receipt-${assignment.id}`
        : `tracelab-report-${slug}`;
    downloadJsonFile(stem, report);
  };

  const handleRunObserved = useCallback(() => {
    recordSimulationRun(slug);
  }, [slug]);

  const handleRecordPrediction = useCallback(
    (matched: boolean) => {
      setUnlockedParamsSignature(paramsSignature);
      recordPredictionResult(slug, matched);
    },
    [paramsSignature, slug],
  );

  const handleProceedToExperiment = useCallback(() => {
    setStage("experiment");
    requestAnimationFrame(() => document.getElementById("panel-experiment")?.focus());
  }, []);

  const handleToggleStep = useCallback((stepId: string) => toggleGuidedStep(slug, stepId), [slug]);
  const handleSaveNote = useCallback((note: string) => saveStudentNote(slug, note), [slug]);
  const handleQuizScored = useCallback(
    (score: number, total: number) => recordQuizScore(slug, score, total),
    [slug],
  );
  const handleChallengeSolved = useCallback(() => recordChallengeSolved(slug), [slug]);
  const handleAssignmentDone = useCallback(
    (id: string) => recordAssignmentCompleted(slug, id),
    [slug],
  );

  const completedStages = useMemo<Partial<Record<LabStage, boolean>>>(
    () => ({
      predict: labProgress.predictionCompleted,
      experiment: labProgress.runsObserved > 0,
      understand: labProgress.understandReviewed,
      check: labProgress.quizBestScore >= 2,
      challenge: labProgress.challengeSolved,
    }),
    [
      labProgress.challengeSolved,
      labProgress.predictionCompleted,
      labProgress.quizBestScore,
      labProgress.runsObserved,
      labProgress.understandReviewed,
    ],
  );

  if (!lab) return null;

  const customListParamKey = getCustomListKey(slug);

  return (
    <div className="mx-auto max-w-7xl space-y-4 px-4 py-5 sm:px-6">
      {/* Header Banner */}
      <div className="animate-mw-fade-up flex flex-col justify-between gap-3 rounded-2xl border border-slate-700/80 bg-slate-900/90 p-4 shadow-xl lg:flex-row lg:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-400">
            <Link
              href="/"
              className="inline-flex items-center gap-1 text-cyan-300 hover:text-cyan-200 hover:underline"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Concept Library
            </Link>
            <span>·</span>
            <span className="text-slate-300">{lab.topic}</span>
            <span>·</span>
            <span className="rounded-md border border-slate-700 bg-slate-800 px-2 py-0.5 text-cyan-200">
              {lab.difficulty}
            </span>
          </div>
          <h1 className="mt-1 text-xl font-bold text-white sm:text-2xl">{lab.title}</h1>
          <p className="mt-0.5 text-sm text-slate-300">{lab.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleCopyShareLink()}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-500 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-100 hover:border-cyan-400/70 hover:bg-slate-700"
          >
            {copiedMsg ? (
              <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
            ) : (
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            {copiedMsg ?? "Share Setup"}
          </button>
          {copiedMsg ? (
            <span role="status" aria-live="polite" className="sr-only">
              {copiedMsg}
            </span>
          ) : null}

          <button
            type="button"
            onClick={handleExportLabReport}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-500 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-100 hover:border-cyan-400/70 hover:bg-slate-700"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Export Report
          </button>

          <Link
            href={`/compare?slug=${lab.slug}`}
            onClick={() => saveComparisonSlot(lab.slug, "slotA", params)}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-500 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-100 hover:border-cyan-400/70 hover:bg-slate-700"
          >
            <GitCompare className="h-3.5 w-3.5" aria-hidden="true" />
            Compare A vs B
          </Link>

          <button
            type="button"
            onClick={(e) => openMentor(e.currentTarget)}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-cyan-400 px-3 py-1.5 text-xs font-bold text-slate-950 shadow-sm shadow-cyan-500/20 hover:bg-cyan-300"
          >
            <Bot className="h-3.5 w-3.5" aria-hidden="true" />
            Ask CS Mentor
          </button>
        </div>
      </div>

      {/* Role-Specific / Teacher Assignment Banner */}
      {assignment && assignment.labSlug === lab.slug ? (
        <div className="flex flex-col justify-between gap-3 rounded-2xl border border-indigo-400/50 bg-indigo-950/60 p-4 shadow-md sm:flex-row sm:items-center">
          <div className="space-y-0.5">
            <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-indigo-200">
              <GraduationCap className="h-4 w-4" aria-hidden="true" />
              Teacher Assignment · {assignment.teacherName}
            </div>
            <p className="text-sm font-bold text-white">{assignment.title}</p>
            <p className="text-xs text-slate-200">{assignment.goal}</p>
          </div>
          <button
            type="button"
            onClick={handleExportLabReport}
            className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-lg bg-indigo-400 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-indigo-300"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Export Completion Receipt
          </button>
        </div>
      ) : progress.role === "teacher" ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-indigo-400/40 bg-indigo-950/45 px-4 py-2.5 text-xs text-indigo-100">
          <span>
            <strong>Teacher Mode Active:</strong> Turn this simulation into a locked student
            activity with custom checks.
          </span>
          <Link
            href="/assignments"
            className="font-bold text-indigo-200 underline hover:text-white"
          >
            Open Teacher Studio
          </Link>
        </div>
      ) : progress.role === "self-learner" ? (
        <div className="rounded-xl border border-emerald-400/40 bg-emerald-950/45 px-4 py-2 text-xs text-emerald-100">
          <strong>Self-Learner Mode:</strong> Predict outcomes first, test your own custom inputs,
          and save reflection notes in Stage 2.
        </div>
      ) : null}

      {/* 5-Stage Guided Navigation */}
      <StageStepper activeStage={stage} onChange={setStage} completedStages={completedStages} />

      {/* Natural DOM & Visual Left-to-Right Order */}
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-8">
          <SimulationViewport
            trace={trace}
            invariantLabel={lab.keyFormulaOrInvariant}
            predictionLocked={isPredictionLocked}
            resetKey={`${slug}:${paramsSignature}`}
            onStepChange={setActiveStepIndex}
            onRunObserved={handleRunObserved}
            onTogglePathCell={
              lab.slug === "pathfinding" && !lockedSet.has("terrain")
                ? handleTogglePathCell
                : undefined
            }
          />

          {stage === "predict" ? (
            <PredictionPanel
              key={`${lab.slug}:${paramsSignature}`}
              lab={lab}
              trace={trace}
              onRecorded={handleRecordPrediction}
              onProceedToExperiment={handleProceedToExperiment}
            />
          ) : null}

          {stage === "experiment" ? (
            <GuidedStepsPanel
              lab={lab}
              completedStepIds={labProgress.completedStepIds}
              onToggleStep={handleToggleStep}
              studentNote={labProgress.studentNote}
              onSaveNote={handleSaveNote}
              customGoal={assignment?.labSlug === lab.slug ? assignment.goal : undefined}
              customSteps={assignment?.labSlug === lab.slug ? assignment.guidedSteps : undefined}
              customExplorationPrompt={
                assignment?.labSlug === lab.slug ? assignment.explorationPrompt : undefined
              }
            />
          ) : null}

          {stage === "understand" ? (
            <UnderstandPanel
              lab={lab}
              trace={trace}
              delta={delta}
              onCompareWithPreset={lockedSet.size === 0 ? handleApplyPreset : undefined}
            />
          ) : null}

          {stage === "check" || stage === "challenge" ? (
            <QuizAndChallengePanel
              key={lab.slug}
              mode={stage}
              lab={lab}
              trace={trace}
              paramsSignature={paramsSignature}
              assignment={assignment?.labSlug === lab.slug ? assignment : null}
              onQuizScored={handleQuizScored}
              onChallengeSolved={handleChallengeSolved}
              onAssignmentCompleted={handleAssignmentDone}
            />
          ) : null}
        </div>

        {/* Interactive Controls & Presets Column */}
        <aside aria-label="Experiment variables and presets" className="space-y-4 lg:col-span-4">
          <div className="rounded-2xl border border-slate-600/80 bg-slate-900/90 p-4 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
              <h2 className="text-sm font-bold text-white">Experiment Inputs</h2>
              <button
                type="button"
                onClick={() => handleApplyPreset(lab.defaultParams)}
                disabled={lockedSet.size > 0}
                className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-slate-500 bg-slate-800 px-2.5 py-1 text-xs font-semibold text-slate-200 hover:border-cyan-400/70 hover:text-white disabled:opacity-40"
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                Reset Defaults
              </button>
            </div>

            <div className="mt-3 space-y-2.5">
              {lab.parameters.map((spec) => (
                <ParameterControl
                  key={spec.key}
                  spec={spec}
                  value={params[spec.key]}
                  allParams={params}
                  locked={lockedSet.has(spec.key)}
                  warningText={spec.key === customListParamKey ? trace.inputWarning : undefined}
                  onChange={handleParamChange}
                />
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-600/80 bg-slate-900/90 p-4 shadow-xl">
            <h2 className="text-sm font-bold text-white">Curated Experiments (Presets)</h2>
            <p className="mt-0.5 text-xs text-slate-300">
              Load contrasting edge cases in one click to observe how behavior shifts.
            </p>
            <div className="mt-3 space-y-2">
              {lab.presets.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  disabled={lockedSet.size > 0}
                  onClick={() => handleApplyPreset(preset.params)}
                  className="w-full rounded-xl border border-slate-600/75 bg-slate-950/80 p-3 text-left transition-[border-color,background-color] duration-150 hover:border-cyan-400/70 hover:bg-slate-800/80 disabled:opacity-40"
                >
                  <p className="text-xs font-bold text-cyan-200">{preset.label}</p>
                  <p className="mt-0.5 text-[11px] text-slate-300">{preset.description}</p>
                </button>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
