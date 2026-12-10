"use client";

import { CheckCircle2, HelpCircle, Lightbulb, Trophy, XCircle } from "lucide-react";
import { useState } from "react";
import type { LabDefinition, SimulationTrace, TeacherAssignment } from "@/types/lab";

interface QuizAndChallengePanelProps {
  mode: "check" | "challenge";
  lab: LabDefinition;
  trace: SimulationTrace;
  paramsSignature?: string;
  assignment?: TeacherAssignment | null;
  onQuizScored: (score: number, total: number) => void;
  onChallengeSolved: () => void;
  onAssignmentCompleted?: (assignmentId: string) => void;
}

function ChallengeModeView({
  lab,
  trace,
  paramsSignature,
  onChallengeSolved,
}: {
  lab: LabDefinition;
  trace: SimulationTrace;
  paramsSignature?: string;
  onChallengeSolved: () => void;
}) {
  const [challengeHintStep, setChallengeHintStep] = useState(0);
  const [challengeState, setChallengeState] = useState<{
    signature: string;
    result: { passed: boolean; feedback: string; metricObserved: string };
  } | null>(null);

  const ch = lab.curriculum.challenge;
  const activeSignature = paramsSignature ?? JSON.stringify(trace.params);
  const activeChallengeResult =
    challengeState && challengeState.signature === activeSignature ? challengeState.result : null;
  const hintsExhausted = challengeHintStep >= 3;

  const handleEvaluateChallenge = () => {
    const res = ch.evaluate(trace);
    setChallengeState({ signature: activeSignature, result: res });
    if (res.passed) {
      onChallengeSolved();
    }
  };

  return (
    <section
      id="panel-challenge"
      role="tabpanel"
      aria-labelledby="tab-challenge"
      tabIndex={0}
      className="animate-mw-panel-in space-y-4 rounded-2xl border border-slate-700/80 bg-slate-900/90 p-4 shadow-xl"
    >
      <div className="flex items-start gap-2.5">
        <Trophy className="mt-0.5 h-5 w-5 shrink-0 text-amber-300" aria-hidden="true" />
        <div>
          <h2 className="text-base font-bold text-white">Stage 5: {ch.title}</h2>
          <p className="mt-1 text-sm text-slate-200">{ch.goal}</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={handleEvaluateChallenge}
          className="min-h-10 rounded-lg bg-cyan-400 px-4 py-2 text-sm font-bold text-slate-950 hover:bg-cyan-300"
        >
          Evaluate Current Configuration
        </button>
        <button
          type="button"
          aria-disabled={hintsExhausted}
          onClick={() => {
            if (!hintsExhausted) setChallengeHintStep((prev) => Math.min(3, prev + 1));
          }}
          className={`inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-slate-500 bg-slate-800 px-3 py-2 text-xs font-bold text-slate-100 hover:border-amber-400/60 hover:bg-slate-700 ${
            hintsExhausted ? "cursor-not-allowed opacity-50" : ""
          }`}
        >
          <Lightbulb className="h-4 w-4 text-amber-300" aria-hidden="true" />
          {challengeHintStep === 0
            ? "Need a Hint?"
            : challengeHintStep < 3
              ? `Next Hint (${challengeHintStep}/3)`
              : "All 3 Hints Shown"}
        </button>
      </div>

      {challengeHintStep > 0 ? (
        <div className="space-y-1.5 rounded-xl border border-amber-400/50 bg-amber-950/45 p-3 text-xs text-amber-100">
          {ch.hints.slice(0, challengeHintStep).map((hint, idx) => (
            <p key={`ch-hint-${idx}`}>
              <strong>Hint {idx + 1}:</strong> {hint}
            </p>
          ))}
        </div>
      ) : null}

      {challengeState && !activeChallengeResult ? (
        <div
          role="status"
          className="rounded-xl border border-slate-500 bg-slate-950/80 p-3 text-xs font-semibold text-slate-200"
        >
          Parameters changed since your last check — click{" "}
          <span className="text-cyan-200">Evaluate Current Configuration</span> to test your new
          setup.
        </div>
      ) : activeChallengeResult ? (
        <div
          role="status"
          className={`rounded-xl border p-3.5 text-sm ${
            activeChallengeResult.passed
              ? "border-emerald-400/50 bg-emerald-950/60 text-emerald-100"
              : "border-rose-400/50 bg-rose-950/60 text-rose-100"
          }`}
        >
          <div className="flex items-center gap-2 font-bold">
            {activeChallengeResult.passed ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-300" aria-hidden="true" />
            ) : (
              <XCircle className="h-4 w-4 text-rose-300" aria-hidden="true" />
            )}
            <span>Observed: {activeChallengeResult.metricObserved}</span>
          </div>
          <p className="mt-1">{activeChallengeResult.feedback}</p>
        </div>
      ) : null}
    </section>
  );
}

function TeacherAssignedCheckBox({
  assignment,
  onAssignmentCompleted,
}: {
  assignment: TeacherAssignment;
  onAssignmentCompleted?: (assignmentId: string) => void;
}) {
  const [customAnswer, setCustomAnswer] = useState<number | null>(null);
  const [customChecked, setCustomChecked] = useState(false);
  const [showCustomHint, setShowCustomHint] = useState(false);

  return (
    <div className="space-y-2.5 rounded-xl border border-indigo-400/45 bg-indigo-950/45 p-3.5">
      <p className="text-xs font-bold uppercase tracking-wide text-indigo-200">
        Teacher Assigned Question ({assignment.teacherName})
      </p>
      <fieldset className="space-y-1.5">
        <legend className="mb-1.5 text-sm font-bold text-white">
          {assignment.customCheck.question}
        </legend>
        {assignment.customCheck.options.map((opt, idx) => (
          <label
            key={`assign-opt-${idx}`}
            className="flex cursor-pointer items-center gap-2 rounded-lg border border-indigo-400/35 bg-slate-950/80 px-3 py-2 text-xs font-medium text-slate-100 hover:border-indigo-300"
          >
            <input
              type="radio"
              name="assignment-check"
              checked={customAnswer === idx}
              onChange={() => {
                setCustomAnswer(idx);
                setCustomChecked(false);
              }}
              className="h-4 w-4 accent-indigo-400"
            />
            <span>{opt}</span>
          </label>
        ))}
      </fieldset>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={customAnswer === null}
          onClick={() => {
            setCustomChecked(true);
            if (customAnswer === assignment.customCheck.correctIndex) {
              onAssignmentCompleted?.(assignment.id);
            }
          }}
          className="min-h-9 rounded-lg bg-indigo-400 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-indigo-300 disabled:opacity-45"
        >
          Verify Assigned Check
        </button>
        <button
          type="button"
          onClick={() => setShowCustomHint((prev) => !prev)}
          className="min-h-9 rounded-lg border border-indigo-400/40 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-indigo-200 hover:bg-slate-800"
        >
          {showCustomHint ? "Hide Hint" : "Show Teacher Hint"}
        </button>
      </div>
      {showCustomHint ? (
        <p className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-slate-200">
          <strong className="text-amber-300">Hint:</strong> {assignment.customCheck.hint}
        </p>
      ) : null}
      {customChecked ? (
        <div
          role="status"
          className={`rounded-lg border p-2.5 text-xs font-medium ${
            customAnswer === assignment.customCheck.correctIndex
              ? "border-emerald-400/50 bg-emerald-950/60 text-emerald-100"
              : "border-rose-400/50 bg-rose-950/60 text-rose-100"
          }`}
        >
          {customAnswer === assignment.customCheck.correctIndex ? "Correct! " : "Not quite — "}
          {assignment.customCheck.explanation}
        </div>
      ) : null}
    </div>
  );
}

export function QuizAndChallengePanel({
  mode,
  lab,
  trace,
  paramsSignature,
  assignment,
  onQuizScored,
  onChallengeSolved,
  onAssignmentCompleted,
}: QuizAndChallengePanelProps) {
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [hintLevels, setHintLevels] = useState<Record<string, number>>({});
  const [quizSubmitted, setQuizSubmitted] = useState(false);

  if (mode === "challenge") {
    return (
      <ChallengeModeView
        lab={lab}
        trace={trace}
        paramsSignature={paramsSignature}
        onChallengeSolved={onChallengeSolved}
      />
    );
  }

  const questions = lab.curriculum.quiz;

  const handleQuizSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setQuizSubmitted(true);
    let score = 0;
    for (const q of questions) {
      if (answers[q.id] === q.correctIndex) score += 1;
    }
    onQuizScored(score, questions.length);
  };

  const revealNextHint = (qId: string) => {
    setHintLevels((prev) => ({
      ...prev,
      [qId]: Math.min(3, (prev[qId] ?? 0) + 1),
    }));
  };

  return (
    <section
      id="panel-check"
      role="tabpanel"
      aria-labelledby="tab-check"
      tabIndex={0}
      className="animate-mw-panel-in space-y-4 rounded-2xl border border-slate-700/80 bg-slate-900/90 p-4 shadow-xl"
    >
      <div className="flex items-center gap-2">
        <HelpCircle className="h-5 w-5 text-cyan-300" aria-hidden="true" />
        <h2 className="text-base font-bold text-white">Stage 4: Knowledge Check</h2>
      </div>

      {assignment ? (
        <TeacherAssignedCheckBox
          assignment={assignment}
          onAssignmentCompleted={onAssignmentCompleted}
        />
      ) : null}

      <form onSubmit={handleQuizSubmit} className="space-y-4">
        {questions.map((q, qIdx) => {
          const picked = answers[q.id];
          const revealedHints = hintLevels[q.id] ?? 0;
          const hintsDone = revealedHints >= 3;
          const isCorrect = quizSubmitted && picked === q.correctIndex;

          return (
            <fieldset
              key={q.id}
              className="space-y-2 rounded-xl border border-slate-600/80 bg-slate-950/70 p-3.5"
            >
              <legend className="text-sm font-bold text-white">
                {qIdx + 1}. {q.question}
              </legend>

              <div className="space-y-1.5">
                {q.options.map((opt, oIdx) => (
                  <label
                    key={`${q.id}-${oIdx}`}
                    className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium transition-colors sm:text-sm ${
                      picked === oIdx
                        ? "border-cyan-400 bg-cyan-950/55 text-white"
                        : "border-slate-500/80 bg-slate-900/90 text-slate-200 hover:border-slate-300"
                    }`}
                  >
                    <input
                      type="radio"
                      name={`quiz-${q.id}`}
                      checked={picked === oIdx}
                      onChange={() => {
                        setAnswers((prev) => ({ ...prev, [q.id]: oIdx }));
                        setQuizSubmitted(false);
                      }}
                      className="h-4 w-4 accent-cyan-400"
                    />
                    <span>{opt}</span>
                  </label>
                ))}
              </div>

              <div className="flex items-center justify-between pt-1">
                <button
                  type="button"
                  aria-disabled={hintsDone}
                  onClick={() => {
                    if (!hintsDone) revealNextHint(q.id);
                  }}
                  className={`inline-flex min-h-9 items-center gap-1 rounded-lg border border-slate-500 bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:border-amber-400/60 hover:text-white ${
                    hintsDone ? "cursor-not-allowed opacity-50" : ""
                  }`}
                >
                  <Lightbulb className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
                  {revealedHints === 0 ? "Show Hint" : `Hint ${revealedHints}/3`}
                </button>
              </div>

              {revealedHints > 0 ? (
                <div className="space-y-1 rounded-lg border border-amber-400/40 bg-amber-950/45 p-2.5 text-xs text-amber-100">
                  {q.hints.slice(0, revealedHints).map((h, hIdx) => (
                    <p key={`${q.id}-h-${hIdx}`}>
                      <strong>Hint {hIdx + 1}:</strong> {h}
                    </p>
                  ))}
                </div>
              ) : null}

              {quizSubmitted ? (
                <div
                  role="status"
                  className={`rounded-lg border p-2.5 text-xs ${
                    isCorrect
                      ? "border-emerald-400/50 bg-emerald-950/60 text-emerald-100"
                      : "border-rose-400/50 bg-rose-950/60 text-rose-100"
                  }`}
                >
                  <p className="font-bold">{isCorrect ? "Correct!" : "Review why:"}</p>
                  <p className="mt-0.5">{q.explanation}</p>
                </div>
              ) : null}
            </fieldset>
          );
        })}

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={Object.keys(answers).length < questions.length}
            className="min-h-10 rounded-lg bg-cyan-400 px-4 py-2 text-sm font-bold text-slate-950 hover:bg-cyan-300 disabled:opacity-45"
          >
            Submit Knowledge Check
          </button>
          {quizSubmitted ? (
            <span className="text-sm font-bold text-cyan-200" role="status">
              Score: {questions.filter((q) => answers[q.id] === q.correctIndex).length} /{" "}
              {questions.length}
            </span>
          ) : null}
        </div>
      </form>
    </section>
  );
}
