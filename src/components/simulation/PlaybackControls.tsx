"use client";

import { ChevronLeft, ChevronRight, Pause, Play, RotateCcw, SkipForward } from "lucide-react";
import type { PlaybackController, PlaybackSpeed } from "@/hooks/usePlaybackController";

interface PlaybackControlsProps {
  controller: PlaybackController;
  totalSteps: number;
}

const SPEEDS: PlaybackSpeed[] = [0.5, 1, 2, 4];

export function PlaybackControls({ controller, totalSteps }: PlaybackControlsProps) {
  const maxStep = Math.max(0, totalSteps - 1);
  const isPlaying = controller.status === "playing";
  const atStart = controller.stepIndex <= 0;
  const atEnd = controller.stepIndex >= maxStep;

  return (
    <div className="rounded-2xl border border-slate-600/80 bg-slate-900/90 p-3.5 shadow-lg">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={controller.togglePlay}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-cyan-400 px-3.5 py-2 text-xs font-bold text-slate-950 shadow-sm shadow-cyan-500/20 transition-[background-color,transform] hover:bg-cyan-300 active:scale-95 sm:text-sm"
            aria-label={
              isPlaying
                ? "Pause simulation"
                : atEnd && maxStep > 0
                  ? "Replay simulation"
                  : "Run simulation"
            }
          >
            {isPlaying ? (
              <>
                <Pause className="h-4 w-4" aria-hidden="true" />
                Pause
              </>
            ) : (
              <>
                <Play className="h-4 w-4" aria-hidden="true" />
                {atEnd && maxStep > 0 ? "Replay" : "Run"}
              </>
            )}
          </button>

          <button
            type="button"
            aria-disabled={atStart}
            onClick={() => {
              if (!atStart) controller.stepBackward();
            }}
            className={`inline-flex min-h-10 min-w-10 items-center justify-center rounded-lg border border-slate-500 bg-slate-800 p-2 text-slate-200 hover:border-cyan-400/70 hover:text-white ${
              atStart ? "cursor-not-allowed opacity-40" : ""
            }`}
            aria-label="Step backward"
            title="Step backward ([)"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            aria-disabled={atEnd}
            onClick={() => {
              if (!atEnd) controller.stepForward();
            }}
            className={`inline-flex min-h-10 min-w-10 items-center justify-center rounded-lg border border-slate-500 bg-slate-800 p-2 text-slate-200 hover:border-cyan-400/70 hover:text-white ${
              atEnd ? "cursor-not-allowed opacity-40" : ""
            }`}
            aria-label="Step forward"
            title="Step forward (])"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            aria-disabled={atEnd}
            onClick={() => {
              if (!atEnd) controller.seek(maxStep);
            }}
            className={`inline-flex min-h-10 items-center gap-1 rounded-lg border border-slate-500 bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-200 hover:border-cyan-400/70 hover:text-white ${
              atEnd ? "cursor-not-allowed opacity-40" : ""
            }`}
            aria-label="End: jump to final step"
          >
            <SkipForward className="h-3.5 w-3.5" aria-hidden="true" />
            End
          </button>

          <button
            type="button"
            onClick={controller.reset}
            className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-lg border border-slate-500 bg-slate-800 p-2 text-slate-200 hover:border-cyan-400/70 hover:text-white"
            aria-label="Reset simulation to step 0"
            title="Reset (R)"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex items-center gap-2">
          <div
            className="inline-flex gap-0.5 rounded-lg border border-slate-500 bg-slate-950 p-0.5"
            role="group"
            aria-label="Playback speed"
          >
            {SPEEDS.map((spd) => (
              <button
                key={spd}
                type="button"
                onClick={() => controller.setSpeed(spd)}
                aria-pressed={controller.speed === spd}
                className={`min-h-8 min-w-8 rounded-md px-2 py-1 text-xs font-bold ${
                  controller.speed === spd
                    ? "bg-cyan-400 text-slate-950"
                    : "text-slate-300 hover:bg-slate-800 hover:text-white"
                }`}
              >
                {spd}×
              </button>
            ))}
          </div>

          <span className="rounded-lg border border-slate-500 bg-slate-950 px-2.5 py-1.5 font-mono text-xs font-bold text-cyan-200">
            Step {controller.stepIndex} / {maxStep}
          </span>
        </div>
      </div>

      <div className="mt-2.5 flex flex-wrap items-center gap-3">
        <label htmlFor="timeline-scrubber" className="text-xs font-semibold text-slate-300">
          Timeline
        </label>
        <input
          id="timeline-scrubber"
          type="range"
          min={0}
          max={maxStep}
          step={1}
          aria-valuetext={`Step ${controller.stepIndex} of ${maxStep}`}
          value={controller.stepIndex}
          onChange={(e) => controller.seek(Number(e.target.value))}
          className="h-2 min-w-36 flex-1 cursor-pointer accent-cyan-400"
        />
        <span className="text-[11px] font-medium text-slate-400">
          Keys: <kbd className="rounded border border-slate-600 px-1 text-slate-200">Space</kbd>{" "}
          Play/Pause · <kbd className="rounded border border-slate-600 px-1 text-slate-200">[</kbd>{" "}
          <kbd className="rounded border border-slate-600 px-1 text-slate-200">]</kbd> Step ·{" "}
          <kbd className="rounded border border-slate-600 px-1 text-slate-200">R</kbd> Reset
        </span>
      </div>
    </div>
  );
}
