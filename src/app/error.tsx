"use client";

import Link from "next/link";
import { useEffect } from "react";

export default function GlobalErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("TraceLab route error boundary caught:", error.message);
  }, [error]);

  return (
    <div className="mx-auto max-w-xl px-4 py-16 text-center">
      <div className="rounded-2xl border border-slate-700 bg-slate-900/90 p-8 shadow-2xl">
        <h1 className="text-2xl font-bold text-white">Something went wrong loading this lab</h1>
        <p className="mt-2 text-sm text-slate-300">
          Your local progress and simulation configurations are safe. Try reloading or returning to
          the Concept Library.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <button
            type="button"
            onClick={reset}
            className="rounded-lg bg-cyan-400 px-4 py-2 text-sm font-bold text-slate-950 hover:bg-cyan-300"
          >
            Try Again
          </button>
          <Link
            href="/"
            className="rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-sm font-semibold text-slate-100 hover:border-cyan-400/50 hover:bg-slate-700"
          >
            Back to Concept Library
          </Link>
        </div>
      </div>
    </div>
  );
}
