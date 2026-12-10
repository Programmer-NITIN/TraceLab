import type { Metadata } from "next";
import { ChallengesHubClient } from "@/components/learning/ChallengesHubClient";

export const metadata: Metadata = {
  title: "CS Challenges Hub",
  description:
    "Test your intuition against deterministic Computer Science parameter challenges across sorting, search, pathfinding, DP, AVL trees, and caching.",
};

export default function ChallengesPage() {
  return <ChallengesHubClient />;
}
