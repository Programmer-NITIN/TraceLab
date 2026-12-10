import { describe, expect, it } from "vitest";
import {
  decodeAssignmentToken,
  decodeParamsToken,
  encodeAssignmentToken,
  encodeParamsToken,
  tryEncodeAssignmentToken,
  validateAssignment,
} from "@/lib/assignments/codec";
import {
  computeLabMasteryPercent,
  createDefaultProgress,
  deleteTeacherAssignment,
  getProgressSnapshot,
  getServerProgressSnapshot,
  isLabMastered,
  parseProgressPayload,
  PROGRESS_STORAGE_KEY,
  recordAssignmentCompleted,
  recordChallengeSolved,
  recordPredictionResult,
  recordQuizScore,
  recordSimulationRun,
  recordUnderstandReviewed,
  resetAllProgress,
  saveComparisonSlot,
  saveStudentNote,
  saveTeacherAssignment,
  subscribeProgress,
  toggleGuidedStep,
  updateProfilePreferences,
} from "@/lib/storage/progressStore";
import type { TeacherAssignment } from "@/types/lab";

const VALID_ASSIGNMENT: TeacherAssignment = {
  version: 1,
  id: "test-asgn-1",
  title: "AVL Rotation Check",
  teacherName: "Prof. Verma",
  labSlug: "trees",
  presetParams: {
    mode: "avl-balanced",
    workload: "ascending-sorted",
    size: 9,
    searchMode: "last-inserted",
    customSearch: 70,
    customSequence: "10, 20, 30",
  },
  lockedKeys: ["workload"],
  goal: "Verify AVL balances sorted insertions cleanly.",
  guidedSteps: ["Insert keys with AVL enabled", "Check final height metric"],
  explorationPrompt: "How many rotations happened?",
  customCheck: {
    question: "What height did AVL achieve for 9 keys?",
    options: ["4", "9", "1", "20"],
    correctIndex: 0,
    hint: "Logarithmic height",
    explanation: "AVL balances height to O(log n).",
  },
  createdAt: "2026-12-01T00:00:00Z",
};

describe("Assignments Codec & Progress Persistence Store", () => {
  it("encodes and decodes teacher assignments and rejects tampered/oversized tokens", () => {
    const token = encodeAssignmentToken(VALID_ASSIGNMENT);
    const decoded = decodeAssignmentToken(token);
    expect(decoded?.title).toBe("AVL Rotation Check");
    expect(decoded?.labSlug).toBe("trees");

    expect(decodeAssignmentToken("invalid!!token")).toBeNull();
    expect(decodeAssignmentToken("a".repeat(9000))).toBeNull();

    const pTok = encodeParamsToken("cache", {
      policy: "lru",
      capacity: 4,
      workload: "locality-loop",
      customStream: "1,2,3,4",
    });
    const pDecoded = decodeParamsToken("cache", pTok);
    expect(pDecoded?.policy).toBe("lru");
    expect(decodeParamsToken("cache", "not-valid-b64!")).toBeNull();
    const arrayTok = Buffer.from("[1,2,3]").toString("base64url");
    expect(decodeParamsToken("cache", arrayTok)).toBeNull();

    // Multi-byte UTF-8 oversized assignment degrades gracefully without throwing in UI lists
    const oversizedUnicode: TeacherAssignment = {
      ...VALID_ASSIGNMENT,
      goal: "हिंदी ".repeat(66).trim().slice(0, 395),
      guidedSteps: Array.from({ length: 5 }, (_, i) =>
        `${i + 1} ${"परीक्षण ".repeat(28).trim()}`.slice(0, 220),
      ),
      explorationPrompt: "विस्तृत ".repeat(35).trim().slice(0, 295),
      customCheck: {
        question: "प्रश्न ".repeat(35).trim().slice(0, 255),
        options: [
          "विकल्प ".repeat(18).trim().slice(0, 138),
          "विकल्प ".repeat(18).trim().slice(0, 138),
          "विकल्प ".repeat(18).trim().slice(0, 138),
          "विकल्प ".repeat(18).trim().slice(0, 138),
        ],
        correctIndex: 0,
        hint: "संकेत ".repeat(30).trim().slice(0, 218),
        explanation: "व्याख्या ".repeat(35).trim().slice(0, 295),
      },
    };
    const oversizedResult = tryEncodeAssignmentToken(oversizedUnicode);
    expect(oversizedResult.ok).toBe(false);
    expect(validateAssignment({ ...VALID_ASSIGNMENT, teacherName: "x" })).toBeNull();
  });

  it("hydrates valid persisted JSON, sanitizes comparisons, and recovers from corrupt payloads", () => {
    expect(parseProgressPayload(null).version).toBe(1);
    expect(parseProgressPayload("{broken-json")).toEqual(createDefaultProgress());
    expect(parseProgressPayload("x".repeat(270_000))).toEqual(createDefaultProgress());
    expect(getServerProgressSnapshot().version).toBe(1);

    // Reject impossible quiz scores above quizTotal
    expect(
      parseProgressPayload(
        JSON.stringify({
          version: 1,
          labs: { sorting: { quizBestScore: 8, quizTotal: 3 } },
        }),
      ).labs.sorting.quizBestScore,
    ).toBe(0);

    // Large legitimate assignment library (> 65 KB) must persist cleanly without truncation wipe
    for (let idx = 0; idx < 25; idx++) {
      saveTeacherAssignment({
        ...VALID_ASSIGNMENT,
        id: `bulk-asgn-${idx}`,
        title: `Assignment #${idx}: ${"Algorithmic Tradeoffs ".repeat(3)}`,
        goal: "Measure asymptotic scaling across large ordered sequences cleanly "
          .repeat(5)
          .slice(0, 380),
      });
    }
    const afterBulk = parseProgressPayload(window.localStorage.getItem(PROGRESS_STORAGE_KEY));
    expect(afterBulk.savedAssignments.length).toBeGreaterThanOrEqual(20);
    resetAllProgress();

    const payload = {
      version: 1,
      role: "teacher",
      displayName: "Dr. Patel",
      labs: {
        sorting: {
          predictionCompleted: true,
          predictionMatched: true,
          completedStepIds: ["sort-step-1"],
          runsObserved: 2,
          understandReviewed: true,
          quizBestScore: 3,
          quizTotal: 3,
          challengeSolved: true,
          assignmentCompletedIds: [],
          studentNote: "Median-of-three keeps quick sort balanced.",
          lastUpdatedAt: "2026-12-10T00:00:00Z",
        },
      },
      savedComparisons: {
        sorting: {
          slotA: { algorithm: "quick", size: 9999 },
          slotB: { algorithm: "merge", size: 14 },
        },
      },
      savedAssignments: [VALID_ASSIGNMENT],
    };

    const hydrated = parseProgressPayload(JSON.stringify(payload));
    expect(hydrated.role).toBe("teacher");
    expect(hydrated.labs.sorting.studentNote).toContain("Median-of-three");
    expect(hydrated.savedComparisons.sorting?.slotA?.size).toBe(10); // sanitized fallback for 9999
    expect(hydrated.savedComparisons.sorting?.slotB?.size).toBe(14);
    expect(hydrated.savedAssignments.length).toBe(1);
  });

  it("persists progression, toggles steps, notes, StorageEvent sync, and reset", () => {
    let notified = 0;
    const unsub = subscribeProgress(() => {
      notified += 1;
    });

    updateProfilePreferences("teacher", "Dr. Rao");
    recordPredictionResult("sorting", true);
    toggleGuidedStep("sorting", "sort-step-1");
    toggleGuidedStep("sorting", "sort-step-2");
    toggleGuidedStep("sorting", "sort-step-1"); // uncheck branch
    saveStudentNote("sorting", "Insertion sort shines on nearly sorted arrays.");
    recordSimulationRun("sorting");
    recordUnderstandReviewed("sorting");
    recordQuizScore("sorting", 3, 3);
    recordChallengeSolved("sorting");
    saveComparisonSlot("sorting", "slotA", { algorithm: "merge" });
    saveTeacherAssignment(VALID_ASSIGNMENT);
    recordAssignmentCompleted("trees", VALID_ASSIGNMENT.id);

    window.dispatchEvent(new StorageEvent("storage", { key: PROGRESS_STORAGE_KEY }));
    expect(notified).toBeGreaterThan(3);

    const snap = getProgressSnapshot();
    expect(snap.role).toBe("teacher");
    expect(snap.displayName).toBe("Dr. Rao");
    expect(snap.labs.sorting.completedStepIds).toEqual(["sort-step-2"]);
    expect(snap.labs.sorting.studentNote).toContain("Insertion sort");
    expect(isLabMastered(snap.labs.sorting)).toBe(true);
    expect(computeLabMasteryPercent(snap.labs.sorting)).toBe(85); // 1 step left out of 2

    deleteTeacherAssignment(VALID_ASSIGNMENT.id);
    expect(getProgressSnapshot().savedAssignments.length).toBe(0);

    resetAllProgress();
    const afterReset = getProgressSnapshot();
    expect(isLabMastered(afterReset.labs.sorting)).toBe(false);
    expect(afterReset.labs.sorting.runsObserved).toBe(0);
    unsub();
  });
});
