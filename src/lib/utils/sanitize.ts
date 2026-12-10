const UNSAFE_OBJECT_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/**
 * Strips prototype-pollution keys and limits object properties to safe JSON primitives.
 */
export function sanitizePlainRecord(
  input: unknown,
  options: { maxKeys?: number; maxStringLen?: number } = {},
): Record<string, unknown> {
  const maxKeys = options.maxKeys ?? 24;
  const maxStringLen = options.maxStringLen ?? 400;
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    return {};
  }
  const clean: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
  let count = 0;
  for (const [k, v] of Object.entries(input)) {
    if (count >= maxKeys) break;
    if (UNSAFE_OBJECT_KEYS.has(k) || k.length > 40) continue;
    if (typeof v === "string") {
      clean[k] = v.slice(0, maxStringLen);
      count += 1;
    } else if (typeof v === "number" && Number.isFinite(v)) {
      clean[k] = v;
      count += 1;
    } else if (typeof v === "boolean") {
      clean[k] = v;
      count += 1;
    }
  }
  return { ...clean };
}

/**
 * Sanitizes a filename stem to safe alphanumeric characters, hyphens, and underscores.
 */
export function sanitizeFilenameSegment(raw: string, fallback = "export"): string {
  const clean = raw
    .replace(/[^a-zA-Z0-9_-]/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 48);
  return clean.length > 0 ? clean : fallback;
}
