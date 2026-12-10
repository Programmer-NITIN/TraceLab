"use client";

import { useSyncExternalStore } from "react";
import {
  getProgressSnapshot,
  getServerProgressSnapshot,
  subscribeProgress,
} from "@/lib/storage/progressStore";
import type { TraceLabProgress } from "@/types/lab";

export function useLabProgress(): TraceLabProgress {
  return useSyncExternalStore(subscribeProgress, getProgressSnapshot, getServerProgressSnapshot);
}
