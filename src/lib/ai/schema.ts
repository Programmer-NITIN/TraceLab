import { z } from "zod";
import { LAB_SLUGS } from "@/types/lab";

export const MENTOR_MODES = [
  "explain-step",
  "why-changed",
  "hint",
  "misconception",
  "real-world",
  "custom-question",
] as const;

export type MentorMode = (typeof MENTOR_MODES)[number];
export type MentorLanguage = "en" | "hi";

const boundedParamsRecord = z
  .record(z.string().max(40), z.union([z.string().max(400), z.number().finite(), z.boolean()]))
  .refine((obj) => Object.keys(obj).length <= 16, "Too many parameter keys.");

export const mentorRequestSchema = z
  .object({
    slug: z.enum(LAB_SLUGS),
    params: boundedParamsRecord,
    previousParams: boundedParamsRecord.optional(),
    stepIndex: z.number().int().min(0).max(500).default(0),
    mode: z.enum(MENTOR_MODES),
    language: z.enum(["en", "hi"]).default("en"),
    question: z.string().trim().max(400).optional(),
    predictionLocked: z.boolean().default(false),
  })
  .strict();

export type MentorRequest = z.infer<typeof mentorRequestSchema>;

export interface MentorResponse {
  source: "gemini" | "deterministic";
  model: string;
  language: MentorLanguage;
  reply: string;
  groundedMetrics: Record<string, string | number>;
  stepIndex: number;
  guardNote?: string;
}
