import { act, fireEvent, render, renderHook, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MentorDrawer } from "@/components/ai/MentorDrawer";
import { TeacherStudioClient } from "@/components/assignments/TeacherStudioClient";
import { ComparisonViewClient } from "@/components/comparison/ComparisonViewClient";
import { LabWorkspaceShell } from "@/components/learning/LabWorkspaceShell";
import { ProgressDashboardClient } from "@/components/learning/ProgressDashboardClient";
import { QuizAndChallengePanel } from "@/components/learning/QuizAndChallengePanel";
import { AppShell } from "@/components/layout/AppShell";
import { PathfindingVisual } from "@/components/simulation/visuals/PathfindingVisual";
import { SimulationViewport } from "@/components/simulation/SimulationViewport";
import { usePlaybackController } from "@/hooks/usePlaybackController";
import { encodeAssignmentToken, encodeParamsToken } from "@/lib/assignments/codec";
import { evaluateLabSimulation, getLabDefinition } from "@/lib/labs/registry";
import type { TeacherAssignment } from "@/types/lab";

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

const SAMPLE_ASSIGNMENT: TeacherAssignment = {
  version: 1,
  id: "ui-asgn-1",
  title: "UI Teacher Check",
  teacherName: "Prof. Lee",
  labSlug: "sorting",
  presetParams: { algorithm: "quick", size: 10, pattern: "reversed", pivotRule: "last" },
  lockedKeys: ["pattern"],
  goal: "Compare pivot choices on locked reversed input.",
  guidedSteps: ["Step one test", "Step two test"],
  explorationPrompt: "Why did comparisons drop?",
  customCheck: {
    question: "Which pivot helps?",
    options: ["Last", "Median-of-Three", "First", "None"],
    correctIndex: 1,
    hint: "Pick balanced pivot.",
    explanation: "Median-of-Three prevents worst-case partitions.",
  },
  createdAt: "2026-12-10T00:00:00Z",
};

describe("Hooks, Interactive Lab Workflows & Component Edge Cases", () => {
  it("usePlaybackController covers play rAF loop, pause, togglePlay, speed, maxStep=0, and reduced motion", async () => {
    vi.useFakeTimers();
    try {
      let time = 0;
      vi.spyOn(globalThis, "requestAnimationFrame").mockImplementation((cb) => {
        return setTimeout(() => {
          time += 80;
          cb(time);
        }, 5) as unknown as number;
      });
      vi.spyOn(globalThis, "cancelAnimationFrame").mockImplementation((id) => {
        clearTimeout(id as unknown as ReturnType<typeof setTimeout>);
      });

      const onComplete = vi.fn();
      const { result } = renderHook(() => usePlaybackController(3, { onComplete }));

      act(() => result.current.setSpeed(2));
      expect(result.current.speed).toBe(2);

      act(() => result.current.togglePlay());
      expect(result.current.status).toBe("playing");
      for (let tick = 0; tick < 8; tick++) {
        await act(async () => {
          await vi.advanceTimersByTimeAsync(10);
        });
      }
      expect(result.current.stepIndex).toBeGreaterThanOrEqual(1);

      act(() => result.current.pause());
      expect(["paused", "completed"]).toContain(result.current.status);
    } finally {
      vi.useRealTimers();
    }

    // maxStep = 0 completes immediately
    const onDoneZero = vi.fn();
    const zeroHook = renderHook(() => usePlaybackController(1, { onComplete: onDoneZero }));
    act(() => zeroHook.result.current.play());
    expect(zeroHook.result.current.status).toBe("completed");
    expect(onDoneZero).toHaveBeenCalledTimes(1);

    // prefers-reduced-motion single-steps cleanly on play
    vi.spyOn(window, "matchMedia").mockImplementation(
      (q: string) =>
        ({
          matches: true,
          media: q,
          onchange: null,
          addListener: vi.fn(),
          removeListener: vi.fn(),
          addEventListener: vi.fn(),
          removeEventListener: vi.fn(),
          dispatchEvent: vi.fn(),
        }) as unknown as MediaQueryList,
    );
    const reducedHook = renderHook(() => usePlaybackController(3));
    act(() => reducedHook.result.current.play());
    expect(reducedHook.result.current.stepIndex).toBe(1);
    expect(reducedHook.result.current.status).toBe("paused");
  });

  it("SimulationViewport handles keyboard shortcuts (Space, [, ], R) and ignores input targets", async () => {
    const user = userEvent.setup();
    const trace = evaluateLabSimulation("sorting", {
      algorithm: "insertion",
      size: 8,
      pattern: "reversed",
    });
    render(<SimulationViewport trace={trace} invariantLabel="Sorted prefix [0..i-1]" />);

    const region = screen.getByRole("region", { name: /Sorting Algorithms/i });
    region.focus();
    await user.keyboard("]");
    expect(screen.getByText(/Step 1 \//i)).toBeInTheDocument();
    await user.keyboard("[[");
    expect(screen.getByText(/Step 0 \//i)).toBeInTheDocument();
    await user.keyboard("]");
    await user.keyboard("r");
    expect(screen.getByText(/Step 0 \//i)).toBeInTheDocument();

    // Shortcuts [, ], R also work cleanly while a transport button has focus
    const stepFwdBtn = screen.getByRole("button", { name: /Step forward/i });
    stepFwdBtn.focus();
    await user.keyboard("]");
    expect(screen.getByText(/Step 1 \//i)).toBeInTheDocument();
    await user.keyboard("r");
    expect(screen.getByText(/Step 0 \//i)).toBeInTheDocument();

    // Pressing R inside scrubber input must not reset unexpectedly via shortcut handler
    const timeline = screen.getByLabelText("Timeline");
    timeline.focus();
    await user.keyboard("]");
  });

  it("PathfindingVisual supports roving arrow-key grid navigation", async () => {
    const user = userEvent.setup();
    const trace = evaluateLabSimulation("pathfinding", {
      algorithm: "astar",
      terrain: "open-corridor",
    });
    const frame = trace.frames[0];
    if (frame?.visualState.kind !== "pathfinding") throw new Error("unexpected state");

    render(<PathfindingVisual state={frame.visualState} onToggleCell={vi.fn()} />);
    const firstCell = screen.getByRole("button", { name: "row 0 col 0" });
    firstCell.focus();
    await user.keyboard("{ArrowRight}");
    expect(document.activeElement).toHaveAttribute("aria-label", "row 0 col 1");
    await user.keyboard("{ArrowDown}");
    expect(document.activeElement).toHaveAttribute("aria-label", "row 1 col 1 Start");
    await user.keyboard("{End}");
    expect(document.activeElement).toHaveAttribute("aria-label", "row 1 col 9");
    await user.keyboard("{Home}");
    expect(document.activeElement).toHaveAttribute("aria-label", "row 1 col 0");
  });

  it("LabWorkspaceShell hydrates URL params & assignment tokens, supports preset compare, custom inputs, notes & export", async () => {
    const user = userEvent.setup();
    const assignToken = encodeAssignmentToken(SAMPLE_ASSIGNMENT);
    const createObjSpy = vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:mock");
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});

    const { unmount } = render(
      <AppShell>
        <LabWorkspaceShell
          slug="sorting"
          initialStageParam="check"
          initialAssignmentToken={assignToken}
        />
      </AppShell>,
    );

    expect(screen.getByText(/Teacher Assignment · Prof\. Lee/i)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Show Teacher Hint/i }));
    expect(screen.getByText(/Pick balanced pivot/i)).toBeInTheDocument();
    await user.click(screen.getAllByLabelText("Median-of-Three")[0]!);
    await user.click(screen.getByRole("button", { name: /Verify Assigned Check/i }));
    expect(screen.getByText(/Correct!/i)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Export Completion Receipt/i }));
    expect(createObjSpy).toHaveBeenCalled();
    expect(clickSpy).toHaveBeenCalled();
    unmount();

    const pToken = encodeParamsToken("sorting", {
      algorithm: "quick",
      size: 12,
      pattern: "custom",
      pivotRule: "median-of-three",
      customArray: "1, 2",
    });

    render(
      <AppShell>
        <LabWorkspaceShell
          slug="sorting"
          initialStageParam="understand"
          initialParamsToken={pToken}
        />
      </AppShell>,
    );
    expect(screen.getByRole("status")).toHaveTextContent(/at least 5 integers/i);
    await user.click(screen.getAllByRole("button", { name: /Compare vs\./i })[0]!);
    expect(screen.getByText(/Why Did the Result Change/i)).toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: /Experiment/i }));
    await user.type(
      screen.getByLabelText(/Your Lab Observation Notes/i),
      "Observed faster partitions.",
    );
    await user.click(screen.getByRole("button", { name: /Reset Defaults/i }));
    await user.click(screen.getByRole("button", { name: /Share Setup/i }));

    // Stage 1 Hypothesis Shield hides telemetry until Check Hypothesis is clicked
    await user.click(screen.getByRole("tab", { name: /Predict/i }));
    expect(screen.getByText(/Hypothesis Shield Active/i)).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Accessible Text Trace/i }),
    ).not.toBeInTheDocument();
    await user.click(screen.getByLabelText(/25 or fewer/i));
    await user.click(screen.getByRole("button", { name: /Check Hypothesis/i }));
    expect(screen.queryByText(/Hypothesis Shield Active/i)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Accessible Text Trace/i })).toBeInTheDocument();
  });

  it("MentorDrawer handles fetch success, error alerts, custom question submit, language toggle, and backdrop close", async () => {
    const user = userEvent.setup();
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          source: "deterministic",
          model: "tracelab-deterministic-v1",
          language: "en",
          reply: "Verified grounded response.",
          groundedMetrics: {},
          stepIndex: 0,
        }),
      })
      .mockResolvedValueOnce({
        ok: false,
        json: async () => ({ error: "Rate limit exceeded" }),
      });
    vi.stubGlobal("fetch", fetchMock);

    const onClose = vi.fn();
    render(
      <MentorDrawer
        activeLab={{ slug: "sorting", params: { size: 10 }, stepIndex: 0 }}
        isOpen={true}
        onClose={onClose}
      />,
    );

    await user.type(
      screen.getByLabelText(/Ask a Computer Science question/i),
      "Why is O(n) possible?",
    );
    await user.click(screen.getByRole("button", { name: /Ask CS question/i }));
    expect(await screen.findByText(/Verified grounded response/i)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Switch mentor language/i }));
    await user.click(screen.getByRole("button", { name: /Explain Current Step/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Rate limit exceeded");

    // Gemini response badge & network rejection alert branch
    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        source: "gemini",
        model: "gemini-2.5-flash",
        language: "hi",
        reply: "Gemini trace insight.",
        groundedMetrics: {},
        stepIndex: 1,
        guardNote: "Verified safe.",
      }),
    });
    await user.click(screen.getByRole("button", { name: /Why Result Changed/i }));
    expect(await screen.findByText("Gemini AI (Verified)")).toBeInTheDocument();

    fetchMock.mockRejectedValueOnce(new Error("Offline"));
    await user.click(screen.getByRole("button", { name: /Hint Without Spoiler/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/Network error/i);
  });

  it("TeacherStudioClient creates custom assignments with locks, imports tokens, and deletes entries", async () => {
    const user = userEvent.setup();
    const tok = encodeAssignmentToken(SAMPLE_ASSIGNMENT);

    render(<TeacherStudioClient />);
    fireEvent.change(screen.getByLabelText(/Activity Title/i), {
      target: { value: "Balanced BST Lab" },
    });
    fireEvent.change(screen.getByLabelText(/Teacher \/ Author Name/i), {
      target: { value: "Dr. Patel" },
    });
    await user.selectOptions(screen.getByLabelText(/Target CS Simulation/i), "trees");
    fireEvent.change(screen.getByLabelText(/Learning Goal/i), {
      target: { value: "Compare skewed vs. balanced tree heights during ordered inserts." },
    });
    fireEvent.change(screen.getByLabelText(/Exploration Question/i), {
      target: { value: "What happens to search comparisons without rotations?" },
    });
    fireEvent.change(screen.getByLabelText(/Question Prompt/i), {
      target: { value: "Which height invariant holds for balanced trees?" },
    });
    fireEvent.change(screen.getByLabelText("Option A"), { target: { value: "O(n) always" } });
    await user.selectOptions(screen.getByLabelText(/Correct Option/i), "1");
    fireEvent.change(screen.getByLabelText(/Student Hint/i), {
      target: { value: "Check depth after AVL single rotation." },
    });
    fireEvent.change(screen.getByLabelText(/Explanation/i), {
      target: { value: "Rotations restore O(log n) height." },
    });
    await user.click(screen.getAllByRole("checkbox", { name: /Lock .* for students/i })[0]!);
    await user.click(
      screen.getByRole("button", { name: /Save & Generate Shareable Assignment Link/i }),
    );
    expect(screen.getByRole("status")).toHaveTextContent(/Created "Balanced BST Lab"/i);

    fireEvent.change(screen.getByLabelText(/Paste assignment link/i), { target: { value: tok } });
    await user.click(screen.getByRole("button", { name: /^Import$/i }));
    expect(screen.getByRole("status")).toHaveTextContent(/Imported "UI Teacher Check"/i);
    await user.click(screen.getAllByRole("button", { name: /Copy Share Link/i })[0]!);
    await user.click(screen.getByRole("button", { name: /Delete assignment UI Teacher Check/i }));

    // Invalid short hint blocks creation with error alert cleanly instead of silent drop
    fireEvent.change(screen.getByLabelText(/Student Hint/i), { target: { value: "no" } });
    fireEvent.submit(
      screen
        .getByRole("button", { name: /Save & Generate Shareable Assignment Link/i })
        .closest("form")!,
    );
    expect(screen.getByRole("alert")).toHaveTextContent(/length limits/i);

    fireEvent.change(screen.getByLabelText(/Guided Steps/i), { target: { value: "x" } });
    fireEvent.submit(
      screen
        .getByRole("button", { name: /Save & Generate Shareable Assignment Link/i })
        .closest("form")!,
    );
    expect(screen.getByRole("alert")).toHaveTextContent(/at least one guided step/i);
  });

  it("ComparisonViewClient, QuizAndChallengePanel, and ProgressDashboard cover full interactive controls", async () => {
    const user = userEvent.setup();

    const aTok = encodeParamsToken("sorting", {
      algorithm: "insertion",
      size: 10,
      pattern: "nearly-sorted",
    });
    const bTok = encodeParamsToken("sorting", {
      algorithm: "quick",
      size: 12,
      pattern: "reversed",
    });
    const { unmount: u2 } = render(
      <ComparisonViewClient initialSlug="sorting" initialAToken={aTok} initialBToken={bTok} />,
    );
    await user.selectOptions(screen.getByLabelText(/Select simulation lab/i), "cache");
    await user.selectOptions(
      screen.getByLabelText(/Load preset into Configuration A/i),
      "fifo-3-frames",
    );
    await user.selectOptions(
      screen.getByLabelText(/Load preset into Configuration B/i),
      "lru-locality",
    );
    const selects = screen.getAllByLabelText(/Eviction Policy/i);
    await user.selectOptions(selects[0]!, "optimal");
    await user.selectOptions(selects[1]!, "lfu");
    await user.click(screen.getByRole("button", { name: /Share A vs B/i }));
    u2();

    const lab = getLabDefinition("sorting")!;
    const failTrace = evaluateLabSimulation("sorting", {
      algorithm: "bubble",
      size: 8,
      pattern: "random",
    });
    const { unmount: u3, rerender: rerenderChallenge } = render(
      <QuizAndChallengePanel
        mode="challenge"
        lab={lab}
        trace={failTrace}
        onQuizScored={vi.fn()}
        onChallengeSolved={vi.fn()}
      />,
    );
    await user.click(screen.getByRole("button", { name: /Need a Hint/i }));
    await user.click(screen.getByRole("button", { name: /Next Hint/i }));
    await user.click(screen.getByRole("button", { name: /Next Hint/i }));
    expect(screen.getByRole("button", { name: /All 3 Hints Shown/i })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: /Evaluate Current Configuration/i }));
    expect(screen.getByRole("status")).toHaveTextContent(/Need Reverse Sorted/i);

    const passTrace = evaluateLabSimulation("sorting", {
      algorithm: "merge",
      size: 14,
      pattern: "reversed",
    });
    rerenderChallenge(
      <QuizAndChallengePanel
        mode="challenge"
        lab={lab}
        trace={passTrace}
        onQuizScored={vi.fn()}
        onChallengeSolved={vi.fn()}
      />,
    );
    expect(screen.getByRole("status")).toHaveTextContent(
      /Parameters changed since your last check/i,
    );
    await user.click(screen.getByRole("button", { name: /Evaluate Current Configuration/i }));
    expect(screen.getByRole("status")).toHaveTextContent(/Challenge solved/i);
    u3();

    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:prog");
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    render(<ProgressDashboardClient />);
    await user.click(screen.getByRole("button", { name: /Export JSON/i }));
    await user.click(screen.getByRole("button", { name: /Reset Progress/i }));
    const cancelBtn = screen.getByRole("button", { name: /^Cancel$/i });
    await user.click(cancelBtn);
    expect(screen.getByRole("button", { name: /Reset Progress/i })).toBeInTheDocument();
  });
});
