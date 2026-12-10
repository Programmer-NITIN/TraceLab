import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { TeacherStudioClient } from "@/components/assignments/TeacherStudioClient";
import { ComparisonViewClient } from "@/components/comparison/ComparisonViewClient";
import { AppShell } from "@/components/layout/AppShell";
import { ChallengesHubClient } from "@/components/learning/ChallengesHubClient";
import { GuidedStepsPanel } from "@/components/learning/GuidedStepsPanel";
import { LabWorkspaceShell } from "@/components/learning/LabWorkspaceShell";
import { ProgressDashboardClient } from "@/components/learning/ProgressDashboardClient";
import { UnderstandPanel } from "@/components/learning/UnderstandPanel";
import { SimulationViewport } from "@/components/simulation/SimulationViewport";
import { ALL_LABS, evaluateLabSimulation, getLabDefinition } from "@/lib/labs/registry";
import { explainSimulationDelta } from "@/lib/learning/explainDelta";

describe("Visualizers, Workspaces & Secondary Views", () => {
  it("renders SimulationViewport across all 6 CS visualizers and accessible text trace", async () => {
    const user = userEvent.setup();
    const onTogglePathCell = vi.fn();

    for (const lab of ALL_LABS) {
      const trace = evaluateLabSimulation(lab.slug, lab.defaultParams);
      const { unmount } = render(
        <SimulationViewport
          trace={trace}
          onTogglePathCell={lab.slug === "pathfinding" ? onTogglePathCell : undefined}
        />,
      );
      expect(screen.getByText(/Step 0 \//i)).toBeInTheDocument();
      await waitFor(() =>
        expect(screen.queryByText(/Loading interactive visualizer/i)).not.toBeInTheDocument(),
      );
      await user.click(screen.getByRole("button", { name: /End: jump to final step/i }));
      await user.click(screen.getByRole("button", { name: /Accessible Text Trace/i }));
      expect(screen.getAllByRole("table").length).toBeGreaterThanOrEqual(1);
      expect(screen.getByText(/Complete Step-by-Step Execution Log/i)).toBeInTheDocument();

      if (lab.slug === "pathfinding") {
        const tile = await screen.findByRole("button", { name: /row 0 col 0/i });
        await user.click(tile);
        expect(onTogglePathCell).toHaveBeenCalledWith(0, 0);
      }
      unmount();
    }
  });

  it("renders LabWorkspaceShell wrapped in AppShell and interacts with Mentor Drawer", async () => {
    const user = userEvent.setup();
    render(
      <AppShell>
        <LabWorkspaceShell slug="sorting" />
      </AppShell>,
    );

    expect(screen.getByRole("heading", { name: /Sorting Algorithms/i })).toBeInTheDocument();
    // Default stage="predict" activates Stage 1 Shield initially; switching to Experiment unlocks Trace Table
    await user.click(screen.getByRole("tab", { name: /Experiment/i }));
    expect(
      await screen.findByRole("button", { name: /Accessible Text Trace/i }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Open navigation menu/i }));
    expect(screen.getByRole("dialog", { name: /Mobile navigation/i })).toBeInTheDocument();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog", { name: /Mobile navigation/i })).not.toBeInTheDocument();
    await waitFor(() =>
      expect(document.activeElement).toBe(
        screen.getByRole("button", { name: /Open navigation menu/i }),
      ),
    );

    await user.click(screen.getByRole("button", { name: /^Ask CS Mentor$/i }));
    const mentorDialog = await screen.findByRole("dialog", { name: /CS Lab Mentor/i });
    expect(mentorDialog).toBeInTheDocument();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog", { name: /CS Lab Mentor/i })).not.toBeInTheDocument();
  });

  it("renders GuidedStepsPanel, UnderstandPanel, ComparisonViewClient, TeacherStudioClient, ChallengesHub, and ProgressDashboard", async () => {
    const user = userEvent.setup();
    const lab = getLabDefinition("cache");
    if (!lab) throw new Error("Missing cache lab");
    const t1 = evaluateLabSimulation("cache", {
      policy: "fifo",
      capacity: 3,
      workload: "belady-anomaly",
    });
    const t2 = evaluateLabSimulation("cache", {
      policy: "fifo",
      capacity: 4,
      workload: "belady-anomaly",
    });
    const delta = explainSimulationDelta(t1, t2);

    const { unmount: u1 } = render(
      <GuidedStepsPanel lab={lab} completedStepIds={["cache-step-1"]} onToggleStep={vi.fn()} />,
    );
    await user.click(screen.getByText(/Why does FIFO suffer/i));
    expect(screen.getByText(/Stack Inclusion Property/i)).toBeInTheDocument();
    u1();

    const { unmount: u2 } = render(<UnderstandPanel lab={lab} trace={t2} delta={delta} />);
    expect(screen.getByText(/Why Did the Result Change/i)).toBeInTheDocument();
    u2();

    const { unmount: u3 } = render(<ComparisonViewClient initialSlug="cache" />);
    expect(
      screen.getByRole("heading", { name: /Side-by-Side Variable Comparator/i }),
    ).toBeInTheDocument();
    u3();

    const { unmount: u4 } = render(<TeacherStudioClient />);
    await user.click(
      screen.getByRole("button", { name: /Save & Generate Shareable Assignment Link/i }),
    );
    expect(screen.getByRole("status")).toHaveTextContent(/Created/i);
    u4();

    const { unmount: u5 } = render(<ChallengesHubClient />);
    expect(screen.getByText(/Break Worst Cases/i)).toBeInTheDocument();
    u5();

    render(<ProgressDashboardClient />);
    await user.click(screen.getByRole("button", { name: /Reset Progress/i }));
    await user.click(screen.getByRole("button", { name: /Yes, Reset/i }));
    expect(screen.getByText(/0 \/ 6/i)).toBeInTheDocument();
  });
});
