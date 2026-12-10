import type { Metadata } from "next";
import { ConceptLibraryClient } from "@/components/dashboard/ConceptLibraryClient";

export const metadata: Metadata = {
  title: "Concept Library — Interactive Computer Science Virtual Lab",
  description:
    "Explore six guided Computer Science simulations across Sorting, Search, Pathfinding, Recursion & DP, BST/AVL Trees, and CPU Cache Replacement.",
};

export default function HomePage() {
  return <ConceptLibraryClient />;
}
