import type { Metadata } from "next";
import { ComparisonViewClient } from "@/components/comparison/ComparisonViewClient";

export const metadata: Metadata = {
  title: "Compare A vs. B — Side-by-Side Variable Analysis",
  description:
    "Compare two Computer Science simulation setups side by side to isolate variable changes and causal Big-O metric differences.",
};

interface ComparePageProps {
  searchParams: Promise<{ slug?: string; a?: string; b?: string }>;
}

export default async function ComparePage({ searchParams }: ComparePageProps) {
  const query = await searchParams;
  return (
    <ComparisonViewClient
      key={`${query.slug ?? ""}:${query.a ?? ""}:${query.b ?? ""}`}
      initialSlug={query.slug}
      initialAToken={query.a}
      initialBToken={query.b}
    />
  );
}
