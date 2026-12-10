"use client";

import dynamic from "next/dynamic";
import type { LabVisualState } from "@/types/lab";

const VisualLoading = () => (
  <div
    role="status"
    className="flex h-52 items-center justify-center rounded-xl border border-slate-700 bg-slate-900/70 text-xs font-semibold text-slate-300"
  >
    Loading interactive visualizer...
  </div>
);

const CacheVisual = dynamic(() => import("./CacheVisual").then((m) => m.CacheVisual), {
  loading: VisualLoading,
});
const PathfindingVisual = dynamic(
  () => import("./PathfindingVisual").then((m) => m.PathfindingVisual),
  { loading: VisualLoading },
);
const RecursionDpVisual = dynamic(
  () => import("./RecursionDpVisual").then((m) => m.RecursionDpVisual),
  { loading: VisualLoading },
);
const SearchingVisual = dynamic(() => import("./SearchingVisual").then((m) => m.SearchingVisual), {
  loading: VisualLoading,
});
const SortingVisual = dynamic(() => import("./SortingVisual").then((m) => m.SortingVisual), {
  loading: VisualLoading,
});
const TreesVisual = dynamic(() => import("./TreesVisual").then((m) => m.TreesVisual), {
  loading: VisualLoading,
});

interface LabVisualRouterProps {
  visualState: LabVisualState;
  onTogglePathCell?: (row: number, col: number) => void;
}

export function LabVisualRouter({ visualState, onTogglePathCell }: LabVisualRouterProps) {
  switch (visualState.kind) {
    case "sorting":
      return <SortingVisual state={visualState} />;
    case "searching":
      return <SearchingVisual state={visualState} />;
    case "pathfinding":
      return <PathfindingVisual state={visualState} onToggleCell={onTogglePathCell} />;
    case "recursion-dp":
      return <RecursionDpVisual state={visualState} />;
    case "trees":
      return <TreesVisual state={visualState} />;
    case "cache":
      return <CacheVisual state={visualState} />;
  }
}
