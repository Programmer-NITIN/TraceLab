import { act, fireEvent, render, renderHook, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useMentor } from "@/components/ai/MentorContext";
import { MentorDrawer } from "@/components/ai/MentorDrawer";
import { TeacherStudioClient } from "@/components/assignments/TeacherStudioClient";
import { ComparisonViewClient } from "@/components/comparison/ComparisonViewClient";
import { AppShell } from "@/components/layout/AppShell";
import { LabWorkspaceShell } from "@/components/learning/LabWorkspaceShell";
import { ProgressDashboardClient } from "@/components/learning/ProgressDashboardClient";
import { QuizAndChallengePanel } from "@/components/learning/QuizAndChallengePanel";
import { ParameterControl } from "@/components/simulation/ParameterControl";
import { PlaybackControls } from "@/components/simulation/PlaybackControls";
import { SimulationViewport } from "@/components/simulation/SimulationViewport";
import { PathfindingVisual } from "@/components/simulation/visuals/PathfindingVisual";
import { SortingVisual } from "@/components/simulation/visuals/SortingVisual";
import { TreesVisual } from "@/components/simulation/visuals/TreesVisual";
import { usePlaybackController } from "@/hooks/usePlaybackController";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";
import { encodeAssignmentToken, encodeParamsToken } from "@/lib/assignments/codec";
import { evaluateLabSimulation, getLabDefinition } from "@/lib/labs/registry";
import { updateProfilePreferences } from "@/lib/storage/progressStore";
import { copyToClipboard } from "@/lib/utils/browserActions";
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

  it("usePrefersReducedMotion & copyToClipboard handle missing browser APIs cleanly", async () => {
    const originalMatchMedia = window.matchMedia;
    Object.defineProperty(window, "matchMedia", { value: undefined, configurable: true });
    const { result } = renderHook(() => usePrefersReducedMotion());
    expect(result.current).toBe(false);
    Object.defineProperty(window, "matchMedia", { value: originalMatchMedia, configurable: true });

    const origClipboard = Object.getOwnPropertyDescriptor(navigator, "clipboard");
    try {
      Object.defineProperty(navigator, "clipboard", { value: undefined, configurable: true });
      expect(await copyToClipboard("hello")).toBe(false);
      Object.defineProperty(navigator, "clipboard", {
        value: { writeText: vi.fn().mockRejectedValueOnce(new Error("denied")) },
        configurable: true,
      });
      expect(await copyToClipboard("hello")).toBe(false);
    } finally {
      if (origClipboard) {
        Object.defineProperty(navigator, "clipboard", origClipboard);
      }
    }
  });

  it("SimulationViewport & PlaybackControls support keyboard shortcuts, aria-valuetext, focus retention, and speed controls", async () => {
    const user = userEvent.setup();
    const trace = evaluateLabSimulation("sorting", {
      algorithm: "insertion",
      size: 8,
      pattern: "reversed",
    });
    const { unmount } = render(
      <SimulationViewport trace={trace} invariantLabel="Sorted prefix [0..i-1]" />,
    );

    const region = screen.getByRole("region", { name: /Sorting Algorithms/i });
    region.focus();
    await user.keyboard("]");
    expect(screen.getByText(/Step 1 \//i)).toBeInTheDocument();
    await user.keyboard("[[");
    expect(screen.getByText(/Step 0 \//i)).toBeInTheDocument();
    await user.keyboard("]");
    await user.keyboard("r");
    expect(screen.getByText(/Step 0 \//i)).toBeInTheDocument();

    const stepFwdBtn = screen.getByRole("button", { name: /Step forward/i });
    stepFwdBtn.focus();
    await user.keyboard("]");
    expect(screen.getByText(/Step 1 \//i)).toBeInTheDocument();
    await user.keyboard("r");
    expect(screen.getByText(/Step 0 \//i)).toBeInTheDocument();

    // Shortcuts must not trigger when typing/scrubbing inside range/input targets
    const timeline = screen.getByLabelText("Timeline");
    expect(timeline).toHaveAttribute("aria-valuetext", expect.stringMatching(/^Step 0 of /));
    timeline.focus();
    await user.keyboard("]");
    expect(screen.getByText(/Step 0 \//i)).toBeInTheDocument();
    fireEvent.change(timeline, { target: { value: "2" } });
    expect(timeline).toHaveAttribute("aria-valuetext", expect.stringMatching(/^Step 2 of /));
    await user.click(screen.getByRole("button", { name: "4×" }));
    expect(screen.getByRole("button", { name: "4×" })).toHaveAttribute("aria-pressed", "true");

    // End keeps focus cleanly on aria-disabled button instead of dropping to body
    const endBtn = screen.getByRole("button", { name: /End: jump to final step/i });
    endBtn.focus();
    await user.click(endBtn);
    expect(endBtn).toHaveAttribute("aria-disabled", "true");
    expect(document.activeElement).toBe(endBtn);
    unmount();

    const mockCtrl = {
      stepIndex: 0,
      status: "idle" as const,
      speed: 1 as const,
      prefersReducedMotion: false,
      play: vi.fn(),
      pause: vi.fn(),
      togglePlay: vi.fn(),
      stepForward: vi.fn(),
      stepBackward: vi.fn(),
      seek: vi.fn(),
      reset: vi.fn(),
      setSpeed: vi.fn(),
    };
    render(<PlaybackControls controller={mockCtrl} totalSteps={5} />);
    await user.click(screen.getByRole("button", { name: /Step backward/i }));
    expect(mockCtrl.stepBackward).not.toHaveBeenCalled();
  });

  it("PathfindingVisual, TreesVisual & SortingVisual cover arrows, rotations, pivot/swap tags, and cell guards", async () => {
    const user = userEvent.setup();
    const trace = evaluateLabSimulation("pathfinding", {
      algorithm: "astar",
      terrain: "open-corridor",
    });
    const frame = trace.frames[2];
    if (!frame || frame.visualState.kind !== "pathfinding") throw new Error("unexpected state");

    render(<PathfindingVisual state={frame.visualState} onToggleCell={vi.fn()} />);
    const firstCell = screen.getByRole("button", { name: "row 0 col 0" });
    firstCell.focus();
    await user.keyboard("{ArrowRight}");
    expect(document.activeElement).toHaveAttribute(
      "aria-label",
      expect.stringMatching(/^row 0 col 1/),
    );
    await user.keyboard("{ArrowDown}");
    expect(document.activeElement).toHaveAttribute(
      "aria-label",
      expect.stringMatching(/^row 1 col 1/),
    );
    await user.keyboard("{ArrowLeft}");
    expect(document.activeElement).toHaveAttribute(
      "aria-label",
      expect.stringMatching(/^row 1 col 0/),
    );
    await user.keyboard("{ArrowUp}");
    expect(document.activeElement).toHaveAttribute(
      "aria-label",
      expect.stringMatching(/^row 0 col 0/),
    );
    await user.keyboard("{End}");
    expect(document.activeElement).toHaveAttribute(
      "aria-label",
      expect.stringMatching(/^row 0 col 9/),
    );
    await user.keyboard("{Home}");
    expect(document.activeElement).toHaveAttribute(
      "aria-label",
      expect.stringMatching(/^row 0 col 0/),
    );

    // TreesVisual renders rotated, inserted, active, found state indicators
    const treeTrace = evaluateLabSimulation("trees", {
      mode: "avl-balanced",
      workload: "zigzag-rotations",
      size: 7,
      searchMode: "last-inserted",
    });
    const rotatedFrame = treeTrace.frames.find(
      (f) =>
        f.visualState.kind === "trees" && f.visualState.nodes.some((n) => n.state === "rotated"),
    );
    const insertedFrame = treeTrace.frames.find(
      (f) =>
        f.visualState.kind === "trees" && f.visualState.nodes.some((n) => n.state === "inserted"),
    );
    const activeFrame = treeTrace.frames.find(
      (f) =>
        f.visualState.kind === "trees" && f.visualState.nodes.some((n) => n.state === "active"),
    );
    const foundFrame = treeTrace.frames.find(
      (f) => f.visualState.kind === "trees" && f.visualState.nodes.some((n) => n.state === "found"),
    );
    expect(rotatedFrame).toBeDefined();
    expect(insertedFrame).toBeDefined();
    expect(activeFrame).toBeDefined();
    expect(foundFrame).toBeDefined();
    if (rotatedFrame?.visualState.kind === "trees") {
      const { rerender } = render(<TreesVisual state={rotatedFrame.visualState} />);
      expect(screen.getByText(/↻ AVL Rotated/i)).toBeInTheDocument();
      if (insertedFrame?.visualState.kind === "trees") {
        rerender(<TreesVisual state={insertedFrame.visualState} />);
      }
      if (activeFrame?.visualState.kind === "trees") {
        rerender(<TreesVisual state={activeFrame.visualState} />);
      }
      if (foundFrame?.visualState.kind === "trees") {
        rerender(<TreesVisual state={foundFrame.visualState} />);
        expect(screen.getByRole("img", { name: /Binary Search Tree/i })).toBeInTheDocument();
      }
    }

    // SortingVisual swap & pivot states
    const quickTrace = evaluateLabSimulation("sorting", {
      algorithm: "quick",
      size: 6,
      pattern: "reversed",
      pivotRule: "last",
    });
    const swapFrame = quickTrace.frames.find(
      (f) => f.visualState.kind === "sorting" && f.visualState.swapping.length > 0,
    );
    if (swapFrame?.visualState.kind === "sorting") {
      render(<SortingVisual state={swapFrame.visualState} />);
      expect(screen.getByRole("img", { name: /Sorting Array/i })).toBeInTheDocument();
    }
  });

  it("LabWorkspaceShell covers role banners, URL tokens, custom list warnings, pathfinding edit, reset, share & shield", async () => {
    const user = userEvent.setup();
    const assignToken = encodeAssignmentToken(SAMPLE_ASSIGNMENT);
    const createObjSpy = vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:mock");
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});

    updateProfilePreferences("teacher", "Prof. Verma");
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
    const medRadio = screen.getAllByLabelText("Median-of-Three")[0];
    if (!medRadio) throw new Error("Missing Median-of-Three radio");
    await user.click(medRadio);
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

    vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue(undefined);
    updateProfilePreferences("self-learner", "Asha");
    const { unmount: unmountLab } = render(
      <AppShell>
        <LabWorkspaceShell
          slug="sorting"
          initialStageParam="understand"
          initialParamsToken={pToken}
        />
      </AppShell>,
    );
    expect(screen.getByText(/Self-Learner Mode/i)).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent(/at least 5 integers/i);
    const cmpButtons = screen.getAllByRole("button", { name: /Compare vs\./i });
    if (!cmpButtons[0]) throw new Error("Missing preset compare button");
    await user.click(cmpButtons[0]);
    expect(screen.getByText(/Why Did the Result Change/i)).toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: /Experiment/i }));
    await user.type(
      screen.getByLabelText(/Your Lab Observation Notes/i),
      "Observed faster partitions.",
    );
    await user.click(screen.getByRole("button", { name: /Reset Defaults/i }));
    expect(screen.getByRole("combobox", { name: /^Sorting Algorithm$/i })).toHaveValue("insertion");
    await user.click(screen.getByRole("button", { name: /Share Setup/i }));
    expect(await screen.findByRole("button", { name: /Link copied!/i })).toBeInTheDocument();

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
    unmountLab();

    // Verify custom list warnings on searching, trees, cache + teacher banner
    updateProfilePreferences("teacher", "Prof. Rao");
    for (const [s, selectLabel, customLabel] of [
      ["searching", /^Value Distribution$/i, /Custom Values/i],
      ["trees", /^Insertion Sequence$/i, /Custom Sequence/i],
      ["cache", /^Memory Access Workload$/i, /Custom Page Stream/i],
    ] as const) {
      const { unmount: uExtra } = render(
        <AppShell>
          <LabWorkspaceShell slug={s} initialStageParam="experiment" />
        </AppShell>,
      );
      expect(screen.getByText(/Teacher Mode Active/i)).toBeInTheDocument();
      await user.selectOptions(screen.getByRole("combobox", { name: selectLabel }), "custom");
      const customBox = screen.getByRole("textbox", { name: customLabel });
      await user.clear(customBox);
      await user.type(customBox, "1");
      expect(screen.getByRole("status")).toBeInTheDocument();
      uExtra();
    }
  });

  it("MentorContext & MentorDrawer enforce Hypothesis Shield, fetch states, range ARIA and useMentor guard", async () => {
    const user = userEvent.setup();
    const { result: thrown } = renderHook(() => {
      try {
        return useMentor();
      } catch (e) {
        return e as Error;
      }
    });
    expect((thrown.current as Error).message).toContain("MentorProvider");

    render(
      <ParameterControl
        spec={{
          kind: "range",
          key: "capacity",
          label: "Cache Capacity",
          description: "Frame slots",
          min: 2,
          max: 6,
          step: 1,
          unit: "frames",
          defaultValue: 3,
        }}
        value={4}
        allParams={{}}
        onChange={vi.fn()}
      />,
    );
    const slider = screen.getByRole("slider", { name: /Cache Capacity/i });
    expect(slider).toHaveAttribute("aria-valuetext", "4 frames");
    expect(slider).toHaveAttribute("aria-describedby", expect.stringContaining("-desc"));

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
    const { rerender } = render(
      <MentorDrawer
        activeLab={{
          slug: "sorting",
          params: { size: 10 },
          stepIndex: 0,
          predictionLocked: true,
        }}
        isOpen={true}
        onClose={onClose}
      />,
    );

    // Hypothesis Shield locks spoiler buttons inside drawer
    expect(screen.getByRole("button", { name: /Explain Current Step/i })).toHaveAttribute(
      "aria-disabled",
      "true",
    );
    expect(screen.getByRole("button", { name: /Why Result Changed/i })).toHaveAttribute(
      "aria-disabled",
      "true",
    );

    rerender(
      <MentorDrawer
        activeLab={{
          slug: "sorting",
          params: { size: 10 },
          stepIndex: 0,
          predictionLocked: false,
        }}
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

  it("TeacherStudioClient creates custom assignments with locks & startStage, imports tokens, and deletes entries", async () => {
    const user = userEvent.setup();
    const tok = encodeAssignmentToken(SAMPLE_ASSIGNMENT);
    vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue(undefined);

    render(<TeacherStudioClient />);
    fireEvent.change(screen.getByLabelText(/Activity Title/i), {
      target: { value: "Balanced BST Lab" },
    });
    fireEvent.change(screen.getByLabelText(/Teacher \/ Author Name/i), {
      target: { value: "Dr. Patel" },
    });
    await user.selectOptions(screen.getByLabelText(/Target CS Simulation/i), "trees");
    await user.selectOptions(screen.getByLabelText(/Student Starting Stage/i), "predict");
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
    await user.selectOptions(
      screen.getByRole("combobox", { name: /Tree Balancing Mode/i }),
      "avl-balanced",
    );
    const lockBoxes = screen.getAllByRole("checkbox", { name: /Lock .* for students/i });
    if (!lockBoxes[0]) throw new Error("Missing parameter lock checkbox");
    await user.click(lockBoxes[0]);
    await user.click(lockBoxes[0]);
    await user.click(lockBoxes[0]);
    await user.click(
      screen.getByRole("button", { name: /Save & Generate Shareable Assignment Link/i }),
    );
    expect(screen.getByRole("status")).toHaveTextContent(/Created "Balanced BST Lab"/i);

    fireEvent.change(screen.getByLabelText(/Paste assignment link/i), {
      target: { value: `https://tracelab.local/labs/sorting?stage=predict&assignment=${tok}` },
    });
    await user.click(screen.getByRole("button", { name: /^Import$/i }));
    expect(screen.getByRole("status")).toHaveTextContent(/Imported "UI Teacher Check"/i);

    const copyBtns = screen.getAllByRole("button", { name: /Copy Share Link/i });
    if (!copyBtns[0]) throw new Error("Missing copy button");
    await user.click(copyBtns[0]);
    expect(await screen.findByText("Copied Link")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Delete assignment UI Teacher Check/i }));
    expect(screen.queryByRole("heading", { name: "UI Teacher Check" })).not.toBeInTheDocument();
    await waitFor(() => expect(document.activeElement?.id).toBe("saved-assignments-heading"));

    // Invalid short hint blocks creation with error alert cleanly instead of silent drop
    fireEvent.change(screen.getByLabelText(/Student Hint/i), { target: { value: "no" } });
    const form = screen
      .getByRole("button", { name: /Save & Generate Shareable Assignment Link/i })
      .closest("form");
    if (!form) throw new Error("Missing assignment form");
    fireEvent.submit(form);
    expect(screen.getByRole("alert")).toHaveTextContent(/length limits/i);

    fireEvent.change(screen.getByLabelText(/Guided Steps/i), { target: { value: "x" } });
    fireEvent.submit(form);
    expect(screen.getByRole("alert")).toHaveTextContent(/at least one guided step/i);
  });

  it("ComparisonViewClient, QuizAndChallengePanel, and ProgressDashboard cover full interactive controls", async () => {
    const user = userEvent.setup();
    vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue(undefined);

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
    if (!selects[0] || !selects[1]) throw new Error("Missing eviction selects");
    await user.selectOptions(selects[0], "optimal");
    await user.selectOptions(selects[1], "lfu");
    expect(screen.getByRole("cell", { name: "Hit Rate" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Share A vs B/i }));
    expect(await screen.findByText("Comparison Copied")).toBeInTheDocument();
    u2();

    const lab = getLabDefinition("sorting");
    if (!lab) throw new Error("Missing sorting lab");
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
    const exhaustedBtn = screen.getByRole("button", { name: /All 3 Hints Shown/i });
    expect(exhaustedBtn).toHaveAttribute("aria-disabled", "true");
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
    await user.clear(screen.getByLabelText(/Learner Display Name/i));
    await user.type(screen.getByLabelText(/Learner Display Name/i), "Meera K.");
    await user.click(screen.getByRole("button", { name: /Save Name/i }));
    expect(screen.getByText(/Saved name "Meera K\."/i)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Export JSON/i }));
    await user.click(screen.getByRole("button", { name: /Reset Progress/i }));
    const cancelBtn = screen.getByRole("button", { name: /^Cancel$/i });
    await user.click(cancelBtn);
    expect(screen.getByRole("button", { name: /Reset Progress/i })).toBeInTheDocument();
  });
});
