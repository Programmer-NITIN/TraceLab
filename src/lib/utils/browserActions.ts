"use client";

import { sanitizeFilenameSegment } from "@/lib/utils/sanitize";

/**
 * Copies text to the browser clipboard safely and reports whether clipboard access succeeded.
 */
export async function copyToClipboard(text: string): Promise<boolean> {
  if (typeof navigator === "undefined" || !navigator.clipboard?.writeText) {
    return false;
  }
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/**
 * Triggers a client-side JSON file download and defers object URL revocation for WebKit/Safari compatibility.
 */
export function downloadJsonFile(filenameStem: string, payload: unknown): void {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return;
  }
  const safeStem = sanitizeFilenameSegment(filenameStem, "tracelab-export");
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${safeStem}.json`;
  link.click();
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
}
