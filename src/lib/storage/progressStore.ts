import { z } from "zod";
import { validateAssignment } from "@/lib/assignments/codec";
import { sanitizeLabParams } from "@/lib/labs/registry";
import { sanitizePlainRecord } from "@/lib/utils/sanitize";
import {
  LAB_SLUGS,
  type LabProgressEntry,
  type LabSlug,
  type TeacherAssignment,
  type TraceLabProgress,
  type UserRole,
} from "@/types/lab";

export const PROGRESS_STORAGE_KEY = "tracelab_progress_v1";
const MAX_SAVED_ASSIGNMENTS = 25;
const MAX_PROGRESS_STORAGE_CHARS = 262_144;

const labEntrySchema = z
  .object({
    predictionCompleted: z.boolean().default(false),
    predictionMatched: z.boolean().default(false),
    completedStepIds: z
      .array(
        z
          .string()
          .max(48)
          .regex(/^[a-zA-Z0-9_-]+$/),
      )
      .max(12)
      .default([]),
    runsObserved: z.number().int().min(0).max(10000).default(0),
    understandReviewed: z.boolean().default(false),
    quizBestScore: z.number().int().min(0).max(10).default(0),
    quizTotal: z.number().int().min(1).max(10).default(3),
    challengeSolved: z.boolean().default(false),
    assignmentCompletedIds: z
      .array(
        z
          .string()
          .max(48)
          .regex(/^[a-zA-Z0-9_-]+$/),
      )
      .max(50)
      .default([]),
    studentNote: z.string().max(1500).default(""),
    lastUpdatedAt: z
      .string()
      .max(40)
      .refine((v) => v === "" || !Number.isNaN(Date.parse(v)), "Invalid timestamp")
      .default(""),
  })
  .strict()
  .refine((entry) => entry.quizBestScore <= entry.quizTotal, "Best quiz score exceeds total.");

function defaultLabEntry(): LabProgressEntry {
  return {
    predictionCompleted: false,
    predictionMatched: false,
    completedStepIds: [],
    runsObserved: 0,
    understandReviewed: false,
    quizBestScore: 0,
    quizTotal: 3,
    challengeSolved: false,
    assignmentCompletedIds: [],
    studentNote: "",
    lastUpdatedAt: "",
  };
}

function buildDefaultLabsMap(): Record<LabSlug, LabProgressEntry> {
  return {
    sorting: defaultLabEntry(),
    searching: defaultLabEntry(),
    pathfinding: defaultLabEntry(),
    "recursion-dp": defaultLabEntry(),
    trees: defaultLabEntry(),
    cache: defaultLabEntry(),
  };
}

export function createDefaultProgress(): TraceLabProgress {
  return {
    version: 1,
    role: "student",
    displayName: "Learner",
    labs: buildDefaultLabsMap(),
    savedComparisons: {},
    savedAssignments: [],
  };
}

const rawProgressSchema = z
  .object({
    version: z.literal(1),
    role: z.enum(["student", "teacher", "self-learner"]).default("student"),
    displayName: z.string().trim().min(1).max(50).default("Learner"),
    labs: z.record(z.string(), labEntrySchema).default({}),
    savedComparisons: z.record(z.string(), z.unknown()).default({}),
    savedAssignments: z.array(z.unknown()).max(MAX_SAVED_ASSIGNMENTS).default([]),
  })
  .strict();

export function parseProgressPayload(raw: string | null): TraceLabProgress {
  const base = createDefaultProgress();
  if (!raw || raw.length > MAX_PROGRESS_STORAGE_CHARS) {
    return base;
  }
  try {
    const parsedJson: unknown = JSON.parse(raw);
    const result = rawProgressSchema.safeParse(parsedJson);
    if (!result.success) {
      return base;
    }

    const labs = buildDefaultLabsMap();
    for (const slug of LAB_SLUGS) {
      const candidate = result.data.labs[slug];
      if (candidate) {
        labs[slug] = { ...candidate };
      }
    }

    const savedComparisons: TraceLabProgress["savedComparisons"] = {};
    for (const slug of LAB_SLUGS) {
      const comp = result.data.savedComparisons[slug];
      if (typeof comp === "object" && comp !== null && !Array.isArray(comp)) {
        const rec = comp as { slotA?: unknown; slotB?: unknown };
        savedComparisons[slug] = {
          slotA:
            typeof rec.slotA === "object" && rec.slotA !== null && !Array.isArray(rec.slotA)
              ? sanitizeLabParams(slug, sanitizePlainRecord(rec.slotA))
              : undefined,
          slotB:
            typeof rec.slotB === "object" && rec.slotB !== null && !Array.isArray(rec.slotB)
              ? sanitizeLabParams(slug, sanitizePlainRecord(rec.slotB))
              : undefined,
        };
      }
    }

    const validAssignments: TeacherAssignment[] = [];
    for (const item of result.data.savedAssignments) {
      const validated = validateAssignment(item);
      if (validated) {
        validAssignments.push(validated);
      }
    }

    return {
      version: 1,
      role: result.data.role,
      displayName: result.data.displayName,
      labs,
      savedComparisons,
      savedAssignments: validAssignments,
    };
  } catch {
    return base;
  }
}

type Listener = () => void;
const listeners = new Set<Listener>();
const DEFAULT_SNAPSHOT = createDefaultProgress();
let cachedRaw: string | null | undefined = undefined;
let cachedSnapshot: TraceLabProgress = DEFAULT_SNAPSHOT;

function emitChange(): void {
  cachedRaw = undefined;
  for (const listener of listeners) {
    listener();
  }
}

function handleStorageEvent(e: StorageEvent): void {
  if (e.key === PROGRESS_STORAGE_KEY) {
    emitChange();
  }
}

export function subscribeProgress(listener: Listener): () => void {
  const shouldAttach = listeners.size === 0 && typeof window !== "undefined";
  listeners.add(listener);
  if (shouldAttach) {
    window.addEventListener("storage", handleStorageEvent);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && typeof window !== "undefined") {
      window.removeEventListener("storage", handleStorageEvent);
    }
  };
}

export function getProgressSnapshot(): TraceLabProgress {
  if (typeof window === "undefined") {
    return DEFAULT_SNAPSHOT;
  }
  const raw = window.localStorage.getItem(PROGRESS_STORAGE_KEY);
  if (raw === cachedRaw) {
    return cachedSnapshot;
  }
  cachedRaw = raw;
  cachedSnapshot = parseProgressPayload(raw);
  return cachedSnapshot;
}

export function getServerProgressSnapshot(): TraceLabProgress {
  return DEFAULT_SNAPSHOT;
}

function saveProgress(next: TraceLabProgress): void {
  if (typeof window === "undefined") return;
  try {
    let payload = next;
    let serialized = JSON.stringify(payload);
    // Prevent exceeding the parser cap when many teacher assignments + notes accumulate
    while (serialized.length > MAX_PROGRESS_STORAGE_CHARS && payload.savedAssignments.length > 0) {
      payload = {
        ...payload,
        savedAssignments: payload.savedAssignments.slice(0, payload.savedAssignments.length - 1),
      };
      serialized = JSON.stringify(payload);
    }
    if (serialized.length > MAX_PROGRESS_STORAGE_CHARS) {
      return;
    }
    window.localStorage.setItem(PROGRESS_STORAGE_KEY, serialized);
    cachedRaw = serialized;
    cachedSnapshot = payload;
    for (const listener of listeners) {
      listener();
    }
  } catch {
    // Ignore storage quota exceptions cleanly
  }
}

export function updateProfilePreferences(role: UserRole, displayName: string): void {
  const current = getProgressSnapshot();
  const cleanName = displayName.trim().slice(0, 50) || "Learner";
  saveProgress({ ...current, role, displayName: cleanName });
}

export function recordPredictionResult(slug: LabSlug, matched: boolean): void {
  const current = getProgressSnapshot();
  const entry = current.labs[slug];
  saveProgress({
    ...current,
    labs: {
      ...current.labs,
      [slug]: {
        ...entry,
        predictionCompleted: true,
        predictionMatched: entry.predictionMatched || matched,
        lastUpdatedAt: new Date().toISOString(),
      },
    },
  });
}

export function toggleGuidedStep(slug: LabSlug, stepId: string): void {
  const current = getProgressSnapshot();
  const entry = current.labs[slug];
  const exists = entry.completedStepIds.includes(stepId);
  const nextIds = exists
    ? entry.completedStepIds.filter((id) => id !== stepId)
    : [...entry.completedStepIds, stepId].slice(0, 12);
  saveProgress({
    ...current,
    labs: {
      ...current.labs,
      [slug]: {
        ...entry,
        completedStepIds: nextIds,
        lastUpdatedAt: new Date().toISOString(),
      },
    },
  });
}

export function saveStudentNote(slug: LabSlug, note: string): void {
  const current = getProgressSnapshot();
  const entry = current.labs[slug];
  const cleanNote = note.slice(0, 1500);
  if (entry.studentNote === cleanNote) return;
  saveProgress({
    ...current,
    labs: {
      ...current.labs,
      [slug]: {
        ...entry,
        studentNote: cleanNote,
        lastUpdatedAt: new Date().toISOString(),
      },
    },
  });
}

export function recordSimulationRun(slug: LabSlug): void {
  const current = getProgressSnapshot();
  const entry = current.labs[slug];
  saveProgress({
    ...current,
    labs: {
      ...current.labs,
      [slug]: {
        ...entry,
        runsObserved: Math.min(10000, entry.runsObserved + 1),
        lastUpdatedAt: new Date().toISOString(),
      },
    },
  });
}

export function recordUnderstandReviewed(slug: LabSlug): void {
  const current = getProgressSnapshot();
  const entry = current.labs[slug];
  if (entry.understandReviewed) return;
  saveProgress({
    ...current,
    labs: {
      ...current.labs,
      [slug]: {
        ...entry,
        understandReviewed: true,
        lastUpdatedAt: new Date().toISOString(),
      },
    },
  });
}

export function recordQuizScore(slug: LabSlug, score: number, total: number): void {
  const current = getProgressSnapshot();
  const entry = current.labs[slug];
  saveProgress({
    ...current,
    labs: {
      ...current.labs,
      [slug]: {
        ...entry,
        quizBestScore: Math.max(entry.quizBestScore, score),
        quizTotal: Math.max(1, total),
        lastUpdatedAt: new Date().toISOString(),
      },
    },
  });
}

export function recordChallengeSolved(slug: LabSlug): void {
  const current = getProgressSnapshot();
  const entry = current.labs[slug];
  saveProgress({
    ...current,
    labs: {
      ...current.labs,
      [slug]: {
        ...entry,
        challengeSolved: true,
        lastUpdatedAt: new Date().toISOString(),
      },
    },
  });
}

export function recordAssignmentCompleted(slug: LabSlug, assignmentId: string): void {
  const current = getProgressSnapshot();
  const entry = current.labs[slug];
  if (entry.assignmentCompletedIds.includes(assignmentId)) return;
  saveProgress({
    ...current,
    labs: {
      ...current.labs,
      [slug]: {
        ...entry,
        assignmentCompletedIds: [...entry.assignmentCompletedIds, assignmentId].slice(0, 50),
        lastUpdatedAt: new Date().toISOString(),
      },
    },
  });
}

export function saveComparisonSlot(
  slug: LabSlug,
  slot: "slotA" | "slotB",
  params: Record<string, unknown>,
): void {
  const current = getProgressSnapshot();
  const existing = current.savedComparisons[slug] ?? {};
  const sanitized = sanitizeLabParams(slug, sanitizePlainRecord(params));
  saveProgress({
    ...current,
    savedComparisons: {
      ...current.savedComparisons,
      [slug]: {
        ...existing,
        [slot]: sanitized,
      },
    },
  });
}

export function saveTeacherAssignment(assignment: TeacherAssignment): void {
  const valid = validateAssignment(assignment);
  if (!valid) return;
  const current = getProgressSnapshot();
  const filtered = current.savedAssignments.filter((a) => a.id !== valid.id);
  saveProgress({
    ...current,
    savedAssignments: [valid, ...filtered].slice(0, MAX_SAVED_ASSIGNMENTS),
  });
}

export function deleteTeacherAssignment(id: string): void {
  const current = getProgressSnapshot();
  saveProgress({
    ...current,
    savedAssignments: current.savedAssignments.filter((a) => a.id !== id),
  });
}

export function resetAllProgress(): void {
  saveProgress(createDefaultProgress());
}

/**
 * Genuine mastery formula: requires active hypothesis, observation, and passing knowledge/challenge check.
 */
export function isLabMastered(entry: LabProgressEntry): boolean {
  return (
    entry.predictionCompleted &&
    entry.runsObserved > 0 &&
    (entry.quizBestScore >= 2 || entry.challengeSolved)
  );
}

export function computeLabMasteryPercent(entry: LabProgressEntry): number {
  let points = 0;
  if (entry.predictionCompleted) points += 20;
  if (entry.runsObserved > 0) points += 20;
  if (entry.completedStepIds.length >= 2) points += 15;
  if (entry.understandReviewed) points += 15;
  if (entry.quizBestScore >= 2) points += 15;
  if (entry.challengeSolved) points += 15;
  return Math.min(100, points);
}
