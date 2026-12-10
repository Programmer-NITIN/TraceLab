import { fireEvent, render, renderHook, screen, act } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ConceptLibraryClient } from "@/components/dashboard/ConceptLibraryClient";
import { GuidedStepsPanel } from "@/components/learning/GuidedStepsPanel";
import { PredictionPanel } from "@/components/learning/PredictionPanel";
import { QuizAndChallengePanel } from "@/components/learning/QuizAndChallengePanel";
import { StageStepper } from "@/components/learning/StageStepper";
import { LineChart } from "@/components/simulation/LineChart";
import { ParameterControl } from "@/components/simulation/ParameterControl";
import { RecursionDpVisual } from "@/components/simulation/visuals/RecursionDpVisual";
import { usePlaybackController } from "@/hooks/usePlaybackController";
import { SORTING_LAB } from "@/lib/cs/sorting";
import { evaluateLabSimulation } from "@/lib/labs/registry";

describe("UI Components & Hooks", () => {
  it("StageStepper supports WAI-ARIA arrow, Home, and End keyboard navigation", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <StageStepper
        activeStage="predict"
        onChange={onChange}
        completedStages={{ predict: true }}
      />,
    );

    const predictTab = screen.getByRole("tab", { name: /Predict/i });
    predictTab.focus();
    await user.keyboard("{ArrowRight}");
    expect(onChange).toHaveBeenCalledWith("experiment");

    await user.keyboard("{End}");
    expect(onChange).toHaveBeenCalledWith("challenge");

    await user.keyboard("{Home}");
    expect(onChange).toHaveBeenCalledWith("predict");
  });

  it("PredictionPanel checks hypothesis and distinguishes match vs mismatch feedback", async () => {
    const user = userEvent.setup();
    const trace = evaluateLabSimulation("sorting", {
      algorithm: "insertion",
      size: 10,
      pattern: "nearly-sorted",
    });
    const onRecorded = vi.fn();
    render(
      <PredictionPanel
        lab={SORTING_LAB as never}
        trace={trace}
        onRecorded={onRecorded}
        onProceedToExperiment={vi.fn()}
      />,
    );

    await user.click(screen.getByLabelText(/25 or fewer/i));
    await user.click(screen.getByRole("button", { name: /Check Hypothesis/i }));
    expect(onRecorded).toHaveBeenCalledWith(true);
    expect(screen.getByRole("status")).toHaveTextContent(/Spot on/i);

    await user.click(screen.getByLabelText(/More than 60/i));
    await user.click(screen.getByRole("button", { name: /Check Hypothesis/i }));
    expect(onRecorded).toHaveBeenCalledWith(false);
    expect(screen.getByRole("status")).toHaveTextContent(/Surprise/i);
  });

  it("QuizAndChallengePanel reveals 3 progressive hints and grades knowledge checks", async () => {
    const user = userEvent.setup();
    const trace = evaluateLabSimulation("sorting", SORTING_LAB.defaultParams);
    const onQuizScored = vi.fn();
    render(
      <QuizAndChallengePanel
        mode="check"
        lab={SORTING_LAB as never}
        trace={trace}
        onQuizScored={onQuizScored}
        onChallengeSolved={vi.fn()}
      />,
    );

    const hintButtons = screen.getAllByRole("button", { name: /Show Hint/i });
    const firstHint = hintButtons[0];
    if (!firstHint) throw new Error("Expected hint button");
    await user.click(firstHint);
    expect(screen.getByText(/Hint 1:/i)).toBeInTheDocument();

    // Reveal hints 2 & 3 cleanly without losing focus
    await user.click(screen.getByRole("button", { name: /Hint 1\/3/i }));
    await user.click(screen.getByRole("button", { name: /Hint 2\/3/i }));
    const exhaustedHintBtn = screen.getByRole("button", { name: /Hint 3\/3/i });
    expect(exhaustedHintBtn).toHaveAttribute("aria-disabled", "true");
    expect(document.activeElement).toBe(exhaustedHintBtn);

    // Answer all 3 sorting quiz questions cleanly
    const insertionRadios = screen.getAllByLabelText("Insertion Sort");
    const mergeRadios = screen.getAllByLabelText("Merge Sort");
    if (!insertionRadios[0] || !mergeRadios[1]) throw new Error("Missing quiz options");
    await user.click(insertionRadios[0]);
    await user.click(screen.getByLabelText(/splits into size 0/i));
    await user.click(mergeRadios[1]);
    await user.click(screen.getByRole("button", { name: /Submit Knowledge Check/i }));
    expect(onQuizScored).toHaveBeenCalledWith(3, 3);
    expect(screen.getByText(/Score: 3 \/ 3/i)).toBeInTheDocument();
  });

  it("ConceptLibraryClient filters simulations by topic, difficulty, and search text", async () => {
    const user = userEvent.setup();
    render(<ConceptLibraryClient />);
    expect(screen.getAllByRole("article").length).toBe(6);

    await user.selectOptions(screen.getByLabelText(/Difficulty/i), "Advanced");
    expect(screen.getAllByRole("article").length).toBe(2);

    await user.type(screen.getByLabelText(/Search Concepts/i), "Belady");
    expect(screen.getAllByRole("article").length).toBe(1);
    expect(screen.getByText(/CPU Cache & Page Replacement/i)).toBeInTheDocument();

    // Empty filter state and Clear Filters recovery
    await user.type(screen.getByLabelText(/Search Concepts/i), "zzz-nonexistent");
    expect(screen.getByText(/No simulations match/i)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Clear Filters/i }));
    expect(screen.getAllByRole("article").length).toBe(6);
  });

  it("GuidedStepsPanel scopes completion counter strictly to active checklist IDs and RecursionDpVisual shows clean bottom-up labels", () => {
    const lab = SORTING_LAB as never;
    const { rerender } = render(
      <GuidedStepsPanel
        lab={lab}
        completedStepIds={["sort-step-1", "sort-step-2", "assign-step-0"]}
        onToggleStep={vi.fn()}
        customSteps={["Step A", "Step B"]}
      />,
    );
    expect(screen.getByText(/1\/2 completed/i)).toBeInTheDocument();

    // Verify bottom-up DP visual never emits dp[0]=0=0 or F(6)=null
    const tabTrace = evaluateLabSimulation("recursion-dp", {
      strategy: "bottom-up-tab",
      problem: "fibonacci",
      n: 4,
    });
    const tabFrame = tabTrace.frames[tabTrace.frames.length - 1];
    if (!tabFrame || tabFrame.visualState.kind !== "recursion-dp")
      throw new Error("unexpected state");
    render(<RecursionDpVisual state={tabFrame.visualState} />);
    expect(screen.getByText("dp[0]=0")).toBeInTheDocument();
    expect(screen.queryByText(/=0=0/)).not.toBeInTheDocument();
    expect(screen.queryByText(/=null/)).not.toBeInTheDocument();

    const naiveTrace = evaluateLabSimulation("recursion-dp", {
      strategy: "naive-recursion",
      problem: "fibonacci",
      n: 4,
    });
    const activeFrame = naiveTrace.frames[1];
    if (!activeFrame || activeFrame.visualState.kind !== "recursion-dp")
      throw new Error("unexpected state");
    rerender(<RecursionDpVisual state={activeFrame.visualState} />);
    expect(screen.queryByText(/=null/)).not.toBeInTheDocument();

    // LineChart dark stroke mappers + cursor binary search edge points
    render(
      <LineChart
        title="Dark Palette Test"
        xLabel="Step"
        yLabel="Val"
        activeX={3}
        series={[
          {
            id: "a",
            label: "A",
            color: "#dc2626",
            points: [
              { x: 0, y: 1 },
              { x: 5, y: 9 },
            ],
          },
          {
            id: "b",
            label: "B",
            color: "#047857",
            points: [
              { x: 0, y: 2 },
              { x: 5, y: 4 },
            ],
          },
          {
            id: "c",
            label: "C",
            color: "#999999",
            points: [
              { x: 0, y: 0 },
              { x: 5, y: 3 },
            ],
          },
        ]}
      />,
    );
    expect(screen.getByRole("img", { name: /Dark Palette Test/i })).toBeInTheDocument();
  });

  it("usePlaybackController steps forward, backward, seeks, and resets cleanly", () => {
    const onComplete = vi.fn();
    const { result } = renderHook(() => usePlaybackController(5, { onComplete }));
    expect(result.current.stepIndex).toBe(0);

    act(() => result.current.stepForward());
    expect(result.current.stepIndex).toBe(1);

    act(() => result.current.seek(4));
    expect(result.current.stepIndex).toBe(4);
    expect(result.current.status).toBe("completed");
    expect(onComplete).toHaveBeenCalledTimes(1);

    act(() => result.current.stepBackward());
    expect(result.current.stepIndex).toBe(3);

    act(() => result.current.reset());
    expect(result.current.stepIndex).toBe(0);
    expect(result.current.status).toBe("idle");
  });

  it("ParameterControl handles number, boolean, text, warningText, and visibleWhen rules", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    const { rerender } = render(
      <div>
        <ParameterControl
          spec={{
            kind: "number",
            key: "target",
            label: "Target Value",
            description: "Numeric target to find",
            min: 1,
            max: 99,
            step: 1,
            defaultValue: 25,
            visibleWhen: { key: "mode", equals: "custom" },
          }}
          value={25}
          allParams={{ mode: "auto" }}
          onChange={onChange}
        />
        <ParameterControl
          spec={{
            kind: "boolean",
            key: "memoized",
            label: "Memoization",
            description: "Enable cache",
            defaultValue: true,
          }}
          value={true}
          allParams={{ mode: "auto" }}
          onChange={onChange}
        />
        <ParameterControl
          spec={{
            kind: "text",
            key: "customArray",
            label: "Custom Sequence",
            description: "Comma-separated ints",
            maxLength: 80,
            defaultValue: "10, 20",
          }}
          value="10, 20"
          allParams={{ mode: "auto" }}
          warningText="Provide at least 5 ints"
          onChange={onChange}
        />
      </div>,
    );

    expect(screen.queryByLabelText(/Target Value/i)).not.toBeInTheDocument();
    expect(screen.getByText(/Provide at least 5 ints/i)).toBeInTheDocument();
    await user.click(screen.getByLabelText(/Memoization/i));
    expect(onChange).toHaveBeenCalledWith("memoized", false);

    rerender(
      <ParameterControl
        spec={{
          kind: "number",
          key: "target",
          label: "Target Value",
          description: "Numeric target to find",
          min: 1,
          max: 99,
          step: 1,
          defaultValue: 25,
          visibleWhen: { key: "mode", equals: "custom" },
        }}
        value={25}
        allParams={{ mode: "custom" }}
        onChange={onChange}
      />,
    );
    const numInput = screen.getByLabelText(/Target Value/i);
    await user.clear(numInput);
    expect(screen.getByText(/Enter a value between 1 and 99/i)).toBeInTheDocument();
    await user.type(numInput, "0");
    expect(screen.getByText(/Must be an integer between 1 and 99/i)).toBeInTheDocument();
    fireEvent.blur(numInput);
    await user.clear(numInput);
    await user.type(numInput, "42");
    expect(onChange).toHaveBeenCalledWith("target", 42);
  });

  it("RecursionDpVisual renders SVG Call Tree Graph and 2D DP Grid Table for Grid Paths", () => {
    const memoTrace = evaluateLabSimulation("recursion-dp", {
      strategy: "top-down-memo",
      problem: "grid-paths",
      n: 4,
    });
    const midFrame = memoTrace.frames[Math.floor(memoTrace.frames.length / 2)];
    if (!midFrame || midFrame.visualState.kind !== "recursion-dp")
      throw new Error("unexpected state");

    const { rerender } = render(<RecursionDpVisual state={midFrame.visualState} />);
    expect(screen.getByRole("img", { name: /Recursion Call Tree/i })).toBeInTheDocument();
    expect(screen.getByText(/2D Dynamic Programming Lattice Table/i)).toBeInTheDocument();

    const tabTrace = evaluateLabSimulation("recursion-dp", {
      strategy: "bottom-up-tab",
      problem: "grid-paths",
      n: 4,
    });
    const finalTabFrame = tabTrace.frames[tabTrace.frames.length - 1];
    if (!finalTabFrame || finalTabFrame.visualState.kind !== "recursion-dp")
      throw new Error("unexpected state");
    rerender(<RecursionDpVisual state={finalTabFrame.visualState} />);
    expect(screen.getByRole("table")).toHaveTextContent("6");
  });
});
