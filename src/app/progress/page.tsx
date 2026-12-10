import type { Metadata } from "next";
import { ProgressDashboardClient } from "@/components/learning/ProgressDashboardClient";

export const metadata: Metadata = {
  title: "Mastery & Learning Progress",
  description:
    "Track your completed Computer Science predictions, guided steps, knowledge checks, and deterministic challenges.",
};

export default function ProgressPage() {
  return <ProgressDashboardClient />;
}
