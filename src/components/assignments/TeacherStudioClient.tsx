"use client";

import { GraduationCap } from "lucide-react";
import { useEffect, useMemo, useReducer, useRef, useState } from "react";
import { useLabProgress } from "@/hooks/useLabProgress";
import {
  decodeAssignmentToken,
  tryEncodeAssignmentToken,
  validateAssignment,
} from "@/lib/assignments/codec";
import { SORTING_DEFAULTS } from "@/lib/cs/sorting";
import { sanitizeLabParams } from "@/lib/labs/registry";
import { deleteTeacherAssignment, saveTeacherAssignment } from "@/lib/storage/progressStore";
import { copyToClipboard } from "@/lib/utils/browserActions";
import type { TeacherAssignment } from "@/types/lab";
import { AssignmentBuilderForm, builderReducer, type BuilderState } from "./AssignmentBuilderForm";
import { AssignmentLibraryList } from "./AssignmentLibraryList";

const SAMPLE_TEACHER_ACTIVITIES: TeacherAssignment[] = [
  {
    version: 1,
    id: "sample-quicksort-pivot",
    title: "Diagnose Quick Sort O(n²) Collapse",
    teacherName: "Prof. Sharma",
    labSlug: "sorting",
    presetParams: {
      algorithm: "quick",
      size: 12,
      pattern: "reversed",
      pivotRule: "last",
      customArray: "42, 18, 73, 9, 55, 27, 84, 14, 61, 33",
    },
    lockedKeys: ["pattern"],
    goal: "Keep Input Distribution locked to Reverse Sorted, observe Lomuto last-pivot comparisons, then switch Pivot Rule to rescue performance.",
    guidedSteps: [
      "Run Quick Sort with Last Element pivot and record comparisons.",
      "Switch Pivot Rule to Median of Three and run again.",
      "Explain why partition balance changed in Understand stage.",
    ],
    explorationPrompt:
      "Why did changing only the pivot rule cut comparisons so drastically on reversed input?",
    customCheck: {
      question: "Which pivot rule prevented O(n²) degradation on the locked Reverse Sorted array?",
      options: [
        "Always picking the last element",
        "Always picking the first element",
        "Median-of-Three pivot selection",
        "Disabling comparisons",
      ],
      correctIndex: 2,
      hint: "Median-of-Three picks the middle value among first, middle, and last elements.",
      explanation:
        "Median-of-Three picks the middle value on sorted/reversed inputs, giving balanced ~50/50 partitions.",
    },
    createdAt: "2026-12-01T10:00:00Z",
  },
  {
    version: 1,
    id: "sample-belady-lab",
    title: "Prove Belady's Anomaly on FIFO Cache",
    teacherName: "Dr. Nair",
    labSlug: "cache",
    presetParams: {
      policy: "fifo",
      capacity: 4,
      workload: "belady-anomaly",
      customStream: "1, 2, 3, 4, 1, 2, 5, 1, 2, 3, 4, 5",
    },
    lockedKeys: ["workload"],
    goal: "Compare FIFO at 3 vs 4 frames on the locked Belady stream, then prove LRU eliminates the anomaly.",
    guidedSteps: [
      "Step through FIFO at 4 frames and inspect the Belady's Anomaly alert.",
      "Lower Capacity to 3 frames and verify faults drop from 10 to 9.",
      "Switch Policy to LRU at 4 frames.",
    ],
    explorationPrompt:
      "What property does LRU satisfy that prevents more frames from causing more page faults?",
    customCheck: {
      question: "How many page faults did FIFO cause at 4 frames vs 3 frames on Belady's sequence?",
      options: [
        "4 frames had fewer faults (8 vs 9)",
        "4 frames had MORE faults (10 vs 9)",
        "Both had identical faults (9 vs 9)",
        "Zero faults occurred",
      ],
      correctIndex: 1,
      hint: "Check the Page Faults (Misses) metric card at 4 frames and 3 frames.",
      explanation:
        "FIFO violates the stack property, causing 10 faults at 4 frames vs 9 faults at 3 frames.",
    },
    createdAt: "2026-12-01T10:00:00Z",
  },
];

const INITIAL_BUILDER_STATE: BuilderState = {
  labSlug: "sorting",
  title: "Guided CS Lab Investigation",
  teacherName: "Instructor",
  presetParams: { ...SORTING_DEFAULTS },
  lockedKeys: [],
  goal: "Experiment with the configured parameters, record the primary metric, and explain why changing inputs alters complexity.",
  stepsText:
    "Run the baseline configuration to the final step.\nChange one parameter and compare results.\nExplain the causal mechanism.",
  explorationPrompt: "Which parameter had the largest effect on operation count, and why?",
  checkQuestion: "What caused the primary operation count to change between runs?",
  options: [
    "Input structure / algorithm invariant changed work per step",
    "Random UI animation frame rate",
    "Browser window width",
    "Increasing font size",
  ],
  correctIndex: 0,
  checkHint: "Think about algorithmic complexity and invariants.",
  checkExplanation:
    "Operation count depends strictly on the algorithm's invariant and the structure of the input.",
};

export function TeacherStudioClient() {
  const progress = useLabProgress();
  const [state, dispatch] = useReducer(builderReducer, INITIAL_BUILDER_STATE);
  const [importCode, setImportCode] = useState("");
  const [importError, setImportError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [startStage, setStartStage] = useState<"predict" | "experiment">("experiment");

  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  const handleCreateAssignment = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const steps = state.stepsText
      .split("\n")
      .map((s) => s.trim())
      .filter((s) => s.length >= 4)
      .slice(0, 5);

    if (steps.length === 0) {
      setFormError("Please enter at least one guided step with 4 or more characters.");
      return;
    }

    const assignment: TeacherAssignment = {
      version: 1,
      id: `asgn-${Date.now().toString(36)}`,
      title: state.title.trim(),
      teacherName: state.teacherName.trim(),
      labSlug: state.labSlug,
      presetParams: sanitizeLabParams(state.labSlug, state.presetParams),
      lockedKeys: state.lockedKeys,
      goal: state.goal.trim(),
      guidedSteps: steps,
      explorationPrompt: state.explorationPrompt.trim(),
      customCheck: {
        question: state.checkQuestion.trim(),
        options: [
          state.options[0].trim(),
          state.options[1].trim(),
          state.options[2].trim(),
          state.options[3].trim(),
        ],
        correctIndex: state.correctIndex,
        hint: state.checkHint.trim(),
        explanation: state.checkExplanation.trim(),
      },
      createdAt: new Date().toISOString(),
    };

    const valid = validateAssignment(assignment);
    if (!valid) {
      setFormError(
        "Please ensure all fields (title, goal, hints ≥ 4 chars, explanation ≥ 4 chars) meet length limits.",
      );
      return;
    }
    const encoded = tryEncodeAssignmentToken(valid);
    if (!encoded.ok) {
      setFormError(encoded.error);
      return;
    }

    saveTeacherAssignment(valid);
    setStatusMessage(`Created "${valid.title}"! Copy its shareable link below.`);
  };

  const allAssignments = useMemo(
    () => [...progress.savedAssignments, ...SAMPLE_TEACHER_ACTIVITIES],
    [progress.savedAssignments],
  );
  const savedIds = useMemo(
    () => new Set(progress.savedAssignments.map((a) => a.id)),
    [progress.savedAssignments],
  );

  const handleCopyShareLink = async (assignment: TeacherAssignment, token: string) => {
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    const url = `${origin}/labs/${assignment.labSlug}?stage=${startStage}&assignment=${token}`;
    const ok = await copyToClipboard(url);
    if (ok) {
      setCopiedId(assignment.id);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopiedId(null), 2000);
    } else {
      setStatusMessage("Share link ready — use Open Student View to inspect URL.");
    }
  };

  const handleLoadToken = (e: React.FormEvent) => {
    e.preventDefault();
    setImportError(null);
    let rawToken = importCode.trim();
    if (rawToken.includes("assignment=")) {
      const idx = rawToken.indexOf("assignment=");
      rawToken = rawToken.slice(idx + "assignment=".length).split("&")[0] ?? "";
    }
    const decoded = decodeAssignmentToken(rawToken);
    if (!decoded) {
      setImportError("Invalid or malformed assignment code/URL.");
      return;
    }
    saveTeacherAssignment(decoded);
    setImportCode("");
    setStatusMessage(`Imported "${decoded.title}" into your assignments list.`);
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
      <section className="animate-mw-fade-up rounded-2xl border border-slate-700/80 bg-slate-900/90 p-5 shadow-xl">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-indigo-300">
              <GraduationCap className="h-4 w-4" aria-hidden="true" />
              Teacher Studio &amp; Shareable Assignments
            </div>
            <h1 className="mt-1 text-2xl font-bold text-white">
              Author Custom Guided Labs &amp; Shareable Links
            </h1>
            <p className="mt-1 text-sm text-slate-300">
              Configure starting lab variables, lock control inputs, define guided steps and custom
              checks, and share a zero-login link directly with students.
            </p>
          </div>
        </div>
      </section>

      {formError ? (
        <div
          role="alert"
          className="rounded-xl border border-rose-400/50 bg-rose-950/60 px-4 py-3 text-sm font-semibold text-rose-100"
        >
          {formError}
        </div>
      ) : null}

      {statusMessage ? (
        <div
          role="status"
          className="rounded-xl border border-emerald-400/50 bg-emerald-950/60 px-4 py-3 text-sm font-semibold text-emerald-100"
        >
          {statusMessage}
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-12">
        <AssignmentBuilderForm
          state={state}
          dispatch={dispatch}
          sanitizeParams={sanitizeLabParams}
          onSubmit={handleCreateAssignment}
        />

        <div className="space-y-4 lg:col-span-5">
          <form
            onSubmit={handleLoadToken}
            className="space-y-2.5 rounded-2xl border border-slate-700/80 bg-slate-900/90 p-4 shadow-xl"
          >
            <h2 className="text-sm font-bold text-white">Import Shared Assignment Link / Code</h2>
            <label htmlFor="import-assignment-code" className="sr-only">
              Paste assignment link or token
            </label>
            <div className="flex gap-2">
              <input
                id="import-assignment-code"
                type="text"
                value={importCode}
                onChange={(e) => setImportCode(e.target.value)}
                placeholder="Paste /labs/...?assignment=... link or code"
                className="flex-1 rounded-lg border border-slate-500 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-400 focus:border-cyan-400"
              />
              <button
                type="submit"
                disabled={!importCode.trim()}
                className="rounded-lg bg-cyan-400 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-cyan-300 disabled:opacity-45"
              >
                Import
              </button>
            </div>
            {importError ? (
              <p role="alert" className="text-xs font-semibold text-rose-300">
                {importError}
              </p>
            ) : null}
          </form>

          <div className="rounded-xl border border-slate-700/80 bg-slate-950/75 p-3">
            <label htmlFor="assignment-start-stage" className="block text-xs font-bold text-white">
              Student Starting Stage (Share Links)
            </label>
            <select
              id="assignment-start-stage"
              value={startStage}
              onChange={(e) =>
                setStartStage(e.target.value === "predict" ? "predict" : "experiment")
              }
              className="mt-1.5 w-full rounded-lg border border-slate-500 bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-slate-100"
            >
              <option value="experiment" className="bg-slate-950 text-slate-100">
                Stage 2: Experiment (Immediate Trace Access)
              </option>
              <option value="predict" className="bg-slate-950 text-slate-100">
                Stage 1: Predict (Require Hypothesis Shield First)
              </option>
            </select>
          </div>

          <AssignmentLibraryList
            assignments={allAssignments}
            savedIds={savedIds}
            copiedId={copiedId}
            startStage={startStage}
            onCopyLink={(a, tok) => void handleCopyShareLink(a, tok)}
            onDelete={deleteTeacherAssignment}
          />
        </div>
      </div>
    </div>
  );
}
