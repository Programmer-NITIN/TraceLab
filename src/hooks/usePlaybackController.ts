"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePrefersReducedMotion } from "./usePrefersReducedMotion";

export type PlaybackStatus = "idle" | "playing" | "paused" | "completed";
export type PlaybackSpeed = 0.5 | 1 | 2 | 4;

export interface PlaybackController {
  stepIndex: number;
  status: PlaybackStatus;
  speed: PlaybackSpeed;
  prefersReducedMotion: boolean;
  play: () => void;
  pause: () => void;
  togglePlay: () => void;
  stepForward: () => void;
  stepBackward: () => void;
  seek: (index: number) => void;
  reset: () => void;
  setSpeed: (speed: PlaybackSpeed) => void;
}

const BASE_STEP_INTERVAL_MS = 380;

export function usePlaybackController(
  totalSteps: number,
  options?: { onComplete?: () => void; resetKey?: string },
): PlaybackController {
  const maxStep = Math.max(0, totalSteps - 1);
  const prefersReducedMotion = usePrefersReducedMotion();

  const [stepIndex, setStepIndex] = useState(0);
  const [status, setStatus] = useState<PlaybackStatus>("idle");
  const [speed, setSpeedState] = useState<PlaybackSpeed>(1);

  const stepRef = useRef(0);
  const maxStepRef = useRef(maxStep);
  const onCompleteRef = useRef(options?.onComplete);
  const prevResetKeyRef = useRef(options?.resetKey);

  useEffect(() => {
    onCompleteRef.current = options?.onComplete;
    maxStepRef.current = maxStep;
  }, [maxStep, options?.onComplete]);

  useEffect(() => {
    if (options?.resetKey !== undefined && options.resetKey !== prevResetKeyRef.current) {
      prevResetKeyRef.current = options.resetKey;
      stepRef.current = 0;
      setStepIndex(0);
      setStatus("idle");
    }
  }, [options?.resetKey]);

  const clampedStep = Math.min(stepIndex, maxStep);
  useEffect(() => {
    stepRef.current = clampedStep;
  }, [clampedStep]);

  useEffect(() => {
    if (status !== "playing") {
      return;
    }

    let rafId: number | null = null;
    let lastTime: number | null = null;
    let accumulator = 0;

    const frameLoop = (now: number) => {
      if (lastTime === null) {
        lastTime = now;
      }
      const deltaMs = Math.min(80, Math.max(0, now - lastTime));
      lastTime = now;

      const stepDuration = BASE_STEP_INTERVAL_MS / speed;
      accumulator += deltaMs;

      if (accumulator >= stepDuration) {
        const stepsToAdvance = Math.floor(accumulator / stepDuration);
        accumulator %= stepDuration;
        const nextIdx = Math.min(maxStepRef.current, stepRef.current + stepsToAdvance);
        stepRef.current = nextIdx;
        setStepIndex(nextIdx);

        if (nextIdx >= maxStepRef.current) {
          setStatus("completed");
          onCompleteRef.current?.();
          return;
        }
      }

      rafId = requestAnimationFrame(frameLoop);
    };

    rafId = requestAnimationFrame(frameLoop);
    return () => {
      if (rafId !== null && typeof cancelAnimationFrame === "function") {
        cancelAnimationFrame(rafId);
      }
    };
  }, [prefersReducedMotion, speed, status]);

  const play = useCallback(() => {
    if (maxStepRef.current === 0) {
      setStatus("completed");
      onCompleteRef.current?.();
      return;
    }
    if (stepRef.current >= maxStepRef.current) {
      stepRef.current = 0;
      setStepIndex(0);
    }
    if (prefersReducedMotion) {
      const next = Math.min(maxStepRef.current, stepRef.current + 1);
      stepRef.current = next;
      setStepIndex(next);
      const nextStatus = next >= maxStepRef.current ? "completed" : "paused";
      setStatus(nextStatus);
      if (nextStatus === "completed") {
        onCompleteRef.current?.();
      }
      return;
    }

    setStatus("playing");
  }, [prefersReducedMotion]);

  const pause = useCallback(() => {
    setStatus((prev) => (prev === "playing" ? "paused" : prev));
  }, []);

  const togglePlay = useCallback(() => {
    if (status === "playing") {
      pause();
    } else {
      play();
    }
  }, [pause, play, status]);

  const seek = useCallback((index: number) => {
    const clamped = Math.max(0, Math.min(maxStepRef.current, Math.round(index)));
    stepRef.current = clamped;
    setStepIndex(clamped);
    const nextStatus: PlaybackStatus =
      clamped >= maxStepRef.current && maxStepRef.current > 0
        ? "completed"
        : clamped === 0
          ? "idle"
          : "paused";
    setStatus(nextStatus);
    if (nextStatus === "completed") {
      onCompleteRef.current?.();
    }
  }, []);

  const stepForward = useCallback(() => {
    seek(stepRef.current + 1);
  }, [seek]);

  const stepBackward = useCallback(() => {
    seek(stepRef.current - 1);
  }, [seek]);

  const reset = useCallback(() => {
    stepRef.current = 0;
    setStepIndex(0);
    setStatus("idle");
  }, []);

  const setSpeed = useCallback((nextSpeed: PlaybackSpeed) => {
    setSpeedState(nextSpeed);
  }, []);

  return useMemo(
    () => ({
      stepIndex: clampedStep,
      status,
      speed,
      prefersReducedMotion,
      play,
      pause,
      togglePlay,
      stepForward,
      stepBackward,
      seek,
      reset,
      setSpeed,
    }),
    [
      clampedStep,
      status,
      speed,
      prefersReducedMotion,
      play,
      pause,
      togglePlay,
      stepForward,
      stepBackward,
      seek,
      reset,
      setSpeed,
    ],
  );
}
