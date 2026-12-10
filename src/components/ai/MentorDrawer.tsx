"use client";

import { Bot, Languages, Lock, Send, Sparkles, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import type { MentorLanguage, MentorMode, MentorResponse } from "@/lib/ai/schema";
import { trapFocusKeyDown } from "@/lib/utils/focusTrap";
import {
  getActiveLabShortTitle,
  type ActiveLabContextData,
  type MentorDrawerDraft,
} from "./MentorContext";

interface MentorDrawerProps {
  activeLab: ActiveLabContextData;
  draft?: MentorDrawerDraft;
  onDraftChange?: (updater: (prev: MentorDrawerDraft) => MentorDrawerDraft) => void;
  isOpen: boolean;
  onClose: () => void;
}

const MODE_BUTTONS: Array<{ mode: MentorMode; label: string; requiresUnlocked?: boolean }> = [
  { mode: "explain-step", label: "Explain Current Step", requiresUnlocked: true },
  { mode: "why-changed", label: "Why Result Changed", requiresUnlocked: true },
  { mode: "hint", label: "Hint Without Spoiler" },
  { mode: "misconception", label: "Common Misconception" },
  { mode: "real-world", label: "Real-World CS Use" },
];

export function MentorDrawer({
  activeLab,
  draft,
  onDraftChange,
  isOpen,
  onClose,
}: MentorDrawerProps) {
  const [localDraft, setLocalDraft] = useState<MentorDrawerDraft>({
    language: "en",
    question: "",
    result: null,
    error: null,
  });
  const activeDraft = draft ?? localDraft;
  const updateDraft = useCallback(
    (updater: (prev: MentorDrawerDraft) => MentorDrawerDraft) => {
      if (onDraftChange) {
        onDraftChange(updater);
      } else {
        setLocalDraft(updater);
      }
    },
    [onDraftChange],
  );

  const [loading, setLoading] = useState(false);

  const drawerRef = useRef<HTMLDivElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const onCloseRef = useRef(onClose);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  const shortTitle = getActiveLabShortTitle(activeLab.slug);
  const isPredictionLocked = Boolean(activeLab.predictionLocked);

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeButtonRef.current?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onCloseRef.current();
        return;
      }
      if (drawerRef.current) {
        trapFocusKeyDown(event, drawerRef.current);
      }
    };

    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener("keydown", onKeyDown);
      abortRef.current?.abort();
    };
  }, [isOpen]);

  const askMentor = useCallback(
    async (mode: MentorMode, customQuestion?: string) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setLoading(true);
      updateDraft((prev) => ({ ...prev, error: null }));
      try {
        const res = await fetch("/api/mentor", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            slug: activeLab.slug,
            params: activeLab.params,
            previousParams: activeLab.previousParams,
            stepIndex: activeLab.stepIndex,
            mode,
            language: activeDraft.language,
            question: customQuestion,
            predictionLocked: isPredictionLocked,
          }),
        });
        const data = (await res.json()) as MentorResponse & { error?: string };
        if (abortRef.current !== controller) return;
        if (!res.ok) {
          updateDraft((prev) => ({
            ...prev,
            error: data.error ?? "Unable to fetch mentor explanation.",
          }));
          return;
        }
        updateDraft((prev) => ({ ...prev, result: data }));
      } catch (err) {
        if ((err as Error).name !== "AbortError" && abortRef.current === controller) {
          updateDraft((prev) => ({
            ...prev,
            error: "Network error while contacting CS Lab Mentor.",
          }));
        }
      } finally {
        if (abortRef.current === controller) {
          setLoading(false);
        }
      }
    },
    [activeDraft.language, activeLab, isPredictionLocked, updateDraft],
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    const trimmed = activeDraft.question.trim();
    if (!trimmed) return;
    void askMentor("custom-question", trimmed);
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/75 backdrop-blur-xs">
      <div className="flex-1" onClick={() => onCloseRef.current()} aria-hidden="true" />
      <aside
        ref={drawerRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="mentor-drawer-title"
        aria-busy={loading}
        className="animate-mw-drawer-in flex h-full w-full max-w-md flex-col border-l border-slate-600 bg-[#0d1424] shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-slate-800 bg-[#090f1d] px-4 py-3">
          <div className="flex items-center gap-2">
            <Bot className="h-5 w-5 text-cyan-300" aria-hidden="true" />
            <div>
              <h2 id="mentor-drawer-title" className="text-base font-bold text-white">
                CS Lab Mentor
              </h2>
              <p className="text-xs text-slate-400">
                {shortTitle} · Step {isPredictionLocked ? 0 : activeLab.stepIndex}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                updateDraft((prev) => ({
                  ...prev,
                  language: (prev.language === "en" ? "hi" : "en") as MentorLanguage,
                }))
              }
              className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-slate-500 bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-slate-100 hover:border-cyan-400/70 hover:bg-slate-800"
              aria-label={
                activeDraft.language === "en"
                  ? "EN / हिं — Switch mentor language to Hindi"
                  : "हिं / EN — Switch mentor language to English"
              }
            >
              <Languages className="h-3.5 w-3.5 text-cyan-300" aria-hidden="true" />
              {activeDraft.language === "en" ? "EN / हिं" : "हिं / EN"}
            </button>
            <button
              ref={closeButtonRef}
              type="button"
              onClick={() => onCloseRef.current()}
              className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-lg border border-transparent text-slate-300 hover:border-slate-500 hover:bg-slate-800 hover:text-white"
              aria-label="Close CS Lab Mentor"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-4">
          <div className="rounded-xl border border-cyan-400/45 bg-cyan-950/35 p-3 text-xs text-slate-200">
            <p className="font-semibold text-cyan-200">Grounded in Live Execution Trace</p>
            <p className="mt-1">
              {isPredictionLocked
                ? "Hypothesis Shield is active — hints and misconceptions stay spoiler-free until you predict."
                : `The server recomputes your exact inputs at Step ${activeLab.stepIndex} before explaining — zero guessed complexity numbers.`}
            </p>
          </div>

          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-300">
              Guided Prompts
            </p>
            <div className="flex flex-wrap gap-2">
              {MODE_BUTTONS.map((btn) => {
                const lockedByShield = isPredictionLocked && Boolean(btn.requiresUnlocked);
                const isBlocked = loading || lockedByShield;
                return (
                  <button
                    key={btn.mode}
                    type="button"
                    aria-disabled={isBlocked}
                    title={lockedByShield ? "Submit your Stage 1 prediction to unlock" : undefined}
                    onClick={() => {
                      if (!isBlocked) void askMentor(btn.mode);
                    }}
                    className={`inline-flex min-h-9 items-center gap-1 rounded-lg border border-slate-500 bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-slate-100 hover:border-cyan-400/70 hover:bg-slate-800 ${
                      isBlocked ? "cursor-not-allowed opacity-50" : ""
                    }`}
                  >
                    {lockedByShield ? (
                      <Lock className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
                    ) : (
                      <Sparkles className="h-3.5 w-3.5 text-cyan-300" aria-hidden="true" />
                    )}
                    {btn.label}
                  </button>
                );
              })}
            </div>
          </div>

          {activeDraft.error ? (
            <div
              role="alert"
              className="rounded-xl border border-rose-400/50 bg-rose-950/60 p-3 text-sm text-rose-100"
            >
              {activeDraft.error}
            </div>
          ) : null}

          <div aria-live="polite" aria-atomic="true">
            {loading ? (
              <div
                role="status"
                className="rounded-xl border border-slate-600 bg-slate-900 p-4 text-sm text-slate-200"
              >
                Recomputing deterministic trace and preparing explanation...
              </div>
            ) : activeDraft.result ? (
              <div className="space-y-3 rounded-xl border border-slate-600 bg-slate-900 p-4 shadow-md">
                <div className="flex items-center justify-between text-xs text-slate-300">
                  <span className="rounded-md border border-slate-600 bg-slate-950 px-2 py-0.5 font-semibold text-cyan-200">
                    {activeDraft.result.source === "gemini"
                      ? "Gemini AI (Verified)"
                      : "Deterministic CS Engine"}
                  </span>
                  <span>Step {activeDraft.result.stepIndex}</span>
                </div>
                {activeDraft.result.guardNote ? (
                  <p className="rounded-lg border border-amber-400/50 bg-amber-950/60 px-2.5 py-1 text-xs font-medium text-amber-100">
                    {activeDraft.result.guardNote}
                  </p>
                ) : null}
                <p className="whitespace-pre-line text-sm leading-relaxed text-slate-100">
                  {activeDraft.result.reply}
                </p>
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-slate-600 p-4 text-sm text-slate-300">
                Pick a guided prompt above or ask a custom question below about your active
                simulation.
              </div>
            )}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="border-t border-slate-800 bg-[#090f1d] p-3">
          <label htmlFor="mentor-question-input" className="sr-only">
            Ask a Computer Science question
          </label>
          <div className="flex gap-2">
            <input
              id="mentor-question-input"
              type="text"
              value={activeDraft.question}
              onChange={(e) => updateDraft((prev) => ({ ...prev, question: e.target.value }))}
              maxLength={400}
              placeholder={
                activeDraft.language === "hi"
                  ? "अपना CS प्रश्न पूछें..."
                  : "Ask why this step or metric happened..."
              }
              className="flex-1 rounded-lg border border-slate-500 bg-slate-950 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-400 focus:border-cyan-400"
            />
            <button
              type="submit"
              disabled={!activeDraft.question.trim()}
              aria-disabled={loading || !activeDraft.question.trim()}
              className={`inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-cyan-400 px-3.5 py-2 text-sm font-bold text-slate-950 hover:bg-cyan-300 disabled:opacity-45 ${
                loading ? "cursor-wait opacity-60" : ""
              }`}
              aria-label="Ask CS question"
            >
              <Send className="h-4 w-4" aria-hidden="true" />
              Ask
            </button>
          </div>
        </form>
      </aside>
    </div>
  );
}
