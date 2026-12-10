import { CACHE_LAB } from "@/lib/cs/cache";
import { PATHFINDING_LAB } from "@/lib/cs/pathfinding";
import { RECURSION_DP_LAB } from "@/lib/cs/recursion-dp";
import { SEARCHING_LAB } from "@/lib/cs/searching";
import { SORTING_LAB } from "@/lib/cs/sorting";
import { TREES_LAB } from "@/lib/cs/trees";
import {
  LAB_SLUGS,
  type LabDefinition,
  type LabSlug,
  type SimulationTrace,
  type TypedLabDefinition,
} from "@/types/lab";

/**
 * Wraps a strictly typed lab definition into a contravariance-safe registry entry without unsafe casts.
 */
function createLabDefinition<TParams extends Record<string, unknown>>(
  def: TypedLabDefinition<TParams>,
): LabDefinition {
  return {
    slug: def.slug,
    title: def.title,
    shortTitle: def.shortTitle,
    subtitle: def.subtitle,
    topic: def.topic,
    subjectArea: def.subjectArea,
    difficulty: def.difficulty,
    estimatedMinutes: def.estimatedMinutes,
    keyFormulaOrInvariant: def.keyFormulaOrInvariant,
    tags: def.tags,
    parameters: def.parameters,
    defaultParams: { ...def.defaultParams },
    presets: def.presets,
    curriculum: def.curriculum,
    validateParams(raw: unknown) {
      const parsed = def.schema.safeParse(raw);
      return parsed.success
        ? { success: true as const, data: { ...parsed.data } }
        : { success: false as const };
    },
    runSimulation(rawParams: unknown): SimulationTrace {
      const parsed = def.schema.safeParse(rawParams ?? {});
      const valid = parsed.success ? parsed.data : def.defaultParams;
      return def.runSimulation(valid);
    },
  };
}

export const LAB_REGISTRY: Record<LabSlug, LabDefinition> = {
  sorting: createLabDefinition(SORTING_LAB),
  searching: createLabDefinition(SEARCHING_LAB),
  pathfinding: createLabDefinition(PATHFINDING_LAB),
  "recursion-dp": createLabDefinition(RECURSION_DP_LAB),
  trees: createLabDefinition(TREES_LAB),
  cache: createLabDefinition(CACHE_LAB),
};

export const ALL_LABS: LabDefinition[] = LAB_SLUGS.map((slug) => LAB_REGISTRY[slug]);

export function isLabSlug(value: string): value is LabSlug {
  return (LAB_SLUGS as readonly string[]).includes(value);
}

export function getLabDefinition(slug: string): LabDefinition | null {
  return isLabSlug(slug) ? LAB_REGISTRY[slug] : null;
}

/**
 * Validates raw parameters against the lab's Zod schema (falling back to safe defaults if invalid)
 * and computes the complete deterministic SimulationTrace in one pass.
 */
export function evaluateLabSimulation(slug: LabSlug, rawParams: unknown): SimulationTrace {
  return LAB_REGISTRY[slug].runSimulation(rawParams);
}

/**
 * Safely merges partial parameter updates onto current params and re-validates via Zod.
 */
export function sanitizeLabParams(slug: LabSlug, rawParams: unknown): Record<string, unknown> {
  const lab = LAB_REGISTRY[slug];
  if (typeof rawParams !== "object" || rawParams === null || Array.isArray(rawParams)) {
    return { ...lab.defaultParams };
  }
  const record = rawParams as Record<string, unknown>;
  const fullCheck = lab.validateParams({ ...lab.defaultParams, ...record });
  if (fullCheck.success) {
    return fullCheck.data;
  }

  // Keep all independently valid fields intact if one edited input is temporarily out of bounds
  let safe: Record<string, unknown> = { ...lab.defaultParams };
  for (const key of Object.keys(lab.defaultParams)) {
    if (Object.prototype.hasOwnProperty.call(record, key)) {
      const probe = lab.validateParams({ ...safe, [key]: record[key] });
      if (probe.success) {
        safe = probe.data;
      }
    }
  }
  return safe;
}
