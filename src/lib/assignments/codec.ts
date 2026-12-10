import { z } from "zod";
import { sanitizeLabParams } from "@/lib/labs/registry";
import { sanitizePlainRecord } from "@/lib/utils/sanitize";
import { LAB_SLUGS, type LabSlug, type TeacherAssignment } from "@/types/lab";

const MAX_TOKEN_LENGTH = 8192;

export const teacherAssignmentSchema = z
  .object({
    version: z.literal(1),
    id: z
      .string()
      .trim()
      .min(3)
      .max(48)
      .regex(/^[a-zA-Z0-9_-]+$/),
    title: z.string().trim().min(3).max(100),
    teacherName: z.string().trim().min(2).max(60),
    labSlug: z.enum(LAB_SLUGS),
    presetParams: z.record(
      z.string().max(40),
      z.union([z.string().max(400), z.number().finite(), z.boolean()]),
    ),
    lockedKeys: z.array(z.string().trim().min(1).max(40)).max(8),
    goal: z.string().trim().min(10).max(400),
    guidedSteps: z.array(z.string().trim().min(4).max(220)).min(1).max(5),
    explorationPrompt: z.string().trim().min(8).max(300),
    customCheck: z
      .object({
        question: z.string().trim().min(8).max(260),
        options: z.tuple([
          z.string().trim().min(1).max(140),
          z.string().trim().min(1).max(140),
          z.string().trim().min(1).max(140),
          z.string().trim().min(1).max(140),
        ]),
        correctIndex: z.number().int().min(0).max(3),
        hint: z.string().trim().min(4).max(220),
        explanation: z.string().trim().min(4).max(300),
      })
      .strict(),
    createdAt: z.string().trim().max(40),
  })
  .strict();

function toBase64Url(text: string): string {
  const bytes = new TextEncoder().encode(text);
  const chunks: string[] = [];
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    chunks.push(String.fromCharCode(...bytes.subarray(i, i + chunkSize)));
  }
  return btoa(chunks.join("")).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(token: string): string | null {
  if (!/^[A-Za-z0-9_-]+$/.test(token) || token.length > MAX_TOKEN_LENGTH) {
    return null;
  }
  try {
    const padded =
      token.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (token.length % 4)) % 4);
    const binary = atob(padded);
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    return new TextDecoder().decode(bytes);
  } catch {
    return null;
  }
}

export function validateAssignment(raw: unknown): TeacherAssignment | null {
  const parsed = teacherAssignmentSchema.safeParse(raw);
  if (!parsed.success) {
    return null;
  }
  const cleanParams = sanitizeLabParams(
    parsed.data.labSlug,
    sanitizePlainRecord(parsed.data.presetParams),
  );
  return {
    ...parsed.data,
    presetParams: cleanParams,
  };
}

export function tryEncodeAssignmentToken(
  assignment: TeacherAssignment,
): { ok: true; token: string } | { ok: false; error: string } {
  const valid = validateAssignment(assignment);
  if (!valid) {
    return { ok: false, error: "Invalid assignment fields or out-of-range parameters." };
  }
  const token = toBase64Url(JSON.stringify(valid));
  if (token.length > MAX_TOKEN_LENGTH) {
    return { ok: false, error: "Encoded assignment exceeds 8 KB token limit." };
  }
  return { ok: true, token };
}

export function encodeAssignmentToken(assignment: TeacherAssignment): string {
  const result = tryEncodeAssignmentToken(assignment);
  if (!result.ok) {
    throw new Error(result.error);
  }
  return result.token;
}

export function decodeAssignmentToken(token: string): TeacherAssignment | null {
  const decoded = fromBase64Url(token.trim());
  if (!decoded) return null;
  try {
    const parsedJson: unknown = JSON.parse(decoded);
    return validateAssignment(parsedJson);
  } catch {
    return null;
  }
}

export function encodeParamsToken(slug: LabSlug, params: Record<string, unknown>): string {
  const clean = sanitizeLabParams(slug, sanitizePlainRecord(params));
  const encoded = toBase64Url(JSON.stringify(clean));
  return encoded.length <= MAX_TOKEN_LENGTH ? encoded : "";
}

export function decodeParamsToken(slug: LabSlug, token: string): Record<string, unknown> | null {
  const decoded = fromBase64Url(token.trim());
  if (!decoded) return null;
  try {
    const raw: unknown = JSON.parse(decoded);
    if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
      return null;
    }
    return sanitizeLabParams(slug, sanitizePlainRecord(raw));
  } catch {
    return null;
  }
}
