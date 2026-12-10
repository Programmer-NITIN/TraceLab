import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LabWorkspaceShell } from "@/components/learning/LabWorkspaceShell";
import { getLabDefinition } from "@/lib/labs/registry";

interface LabPageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ stage?: string; p?: string; assignment?: string }>;
}

export async function generateMetadata({ params }: LabPageProps): Promise<Metadata> {
  const { slug } = await params;
  const lab = getLabDefinition(slug);
  if (!lab) {
    return { title: "Laboratory Not Found" };
  }
  return {
    title: `${lab.title} (${lab.difficulty})`,
    description: lab.subtitle,
  };
}

export default async function LabPage({ params, searchParams }: LabPageProps) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const lab = getLabDefinition(slug);
  if (!lab) {
    notFound();
  }

  return (
    <LabWorkspaceShell
      key={`${lab.slug}:${query.stage ?? ""}:${query.p ?? ""}:${query.assignment ?? ""}`}
      slug={lab.slug}
      initialStageParam={query.stage}
      initialParamsToken={query.p}
      initialAssignmentToken={query.assignment}
    />
  );
}
