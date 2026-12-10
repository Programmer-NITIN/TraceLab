"use client";

import { Check, Copy, ExternalLink, Trash2 } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";
import { tryEncodeAssignmentToken } from "@/lib/assignments/codec";
import type { LabStage, TeacherAssignment } from "@/types/lab";

interface AssignmentLibraryListProps {
  assignments: TeacherAssignment[];
  savedIds: Set<string>;
  copiedId: string | null;
  startStage?: LabStage;
  onCopyLink: (assignment: TeacherAssignment, token: string) => void;
  onDelete: (id: string) => void;
}

export function AssignmentLibraryList({
  assignments,
  savedIds,
  copiedId,
  startStage = "experiment",
  onCopyLink,
  onDelete,
}: AssignmentLibraryListProps) {
  const encodedEntries = useMemo(
    () =>
      assignments.map((item) => ({
        item,
        encoded: tryEncodeAssignmentToken(item),
      })),
    [assignments],
  );

  return (
    <section aria-label="Available Shareable Assignments" className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2
          id="saved-assignments-heading"
          tabIndex={-1}
          className="text-sm font-bold uppercase tracking-wide text-slate-300"
        >
          Ready &amp; Saved Assignments ({encodedEntries.length})
        </h2>
        {copiedId ? (
          <span role="status" aria-live="polite" className="sr-only">
            Assignment share link copied to clipboard.
          </span>
        ) : null}
      </div>
      {encodedEntries.map(({ item, encoded }) => {
        const isCustomSaved = savedIds.has(item.id);
        return (
          <article
            key={item.id}
            className="workbench-card space-y-2 rounded-2xl border border-slate-600/80 bg-slate-900/90 p-4 shadow-lg"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="rounded-md border border-indigo-400/50 bg-indigo-950/75 px-2 py-0.5 text-[11px] font-bold text-indigo-200">
                  {item.labSlug} · {item.teacherName}
                </span>
                <h3 className="mt-1.5 text-sm font-bold text-white">{item.title}</h3>
              </div>
              {isCustomSaved ? (
                <button
                  type="button"
                  onClick={() => {
                    onDelete(item.id);
                    requestAnimationFrame(() =>
                      document.getElementById("saved-assignments-heading")?.focus(),
                    );
                  }}
                  aria-label={`Delete assignment ${item.title}`}
                  className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-lg border border-transparent text-slate-300 hover:border-rose-400/50 hover:bg-rose-950/70 hover:text-rose-200"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              ) : null}
            </div>
            <p className="text-xs text-slate-300">{item.goal}</p>
            {encoded.ok ? (
              <div className="flex flex-wrap gap-2 pt-1">
                <Link
                  href={`/labs/${item.labSlug}?stage=${startStage}&assignment=${encoded.token}`}
                  className="inline-flex min-h-9 items-center gap-1 rounded-lg bg-cyan-400 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-cyan-300"
                >
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  Open Student View
                </Link>
                <button
                  type="button"
                  onClick={() => onCopyLink(item, encoded.token)}
                  className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-slate-500 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-100 hover:border-cyan-400/60 hover:bg-slate-700"
                >
                  {copiedId === item.id ? (
                    <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  {copiedId === item.id ? "Copied Link" : "Copy Share Link"}
                </button>
              </div>
            ) : (
              <p
                role="alert"
                className="rounded-lg border border-amber-400/50 bg-amber-950/60 px-2.5 py-1.5 text-xs font-semibold text-amber-200"
              >
                {encoded.error} Shorten text fields to share via URL.
              </p>
            )}
          </article>
        );
      })}
    </section>
  );
}
