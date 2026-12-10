import { GoogleGenAI } from "@google/genai";

export interface GeminiCallInput {
  apiKey: string;
  model: string;
  systemInstruction: string;
  userPrompt: string;
  timeoutMs?: number;
}

const clientCache = new Map<string, GoogleGenAI>();

function getOrCreateGeminiClient(apiKey: string): GoogleGenAI {
  const cached = clientCache.get(apiKey);
  if (cached) {
    return cached;
  }
  if (clientCache.size >= 4) {
    const firstKey = clientCache.keys().next().value;
    if (firstKey !== undefined) clientCache.delete(firstKey);
  }
  const client = new GoogleGenAI({ apiKey });
  clientCache.set(apiKey, client);
  return client;
}

/**
 * Calls Google Gemini server-side with strict AbortController timeout and cleanup.
 */
export async function generateGeminiMentorReply(input: GeminiCallInput): Promise<string> {
  const timeoutMs = input.timeoutMs ?? 12_000;
  const controller = new AbortController();
  const timer = setTimeout(
    () => controller.abort(new Error("Gemini request timed out")),
    timeoutMs,
  );

  try {
    const ai = getOrCreateGeminiClient(input.apiKey);
    const response = await ai.models.generateContent({
      model: input.model,
      contents: input.userPrompt,
      config: {
        systemInstruction: input.systemInstruction,
        temperature: 0.3,
        maxOutputTokens: 450,
        abortSignal: controller.signal,
      },
    });
    const text = response.text?.trim() ?? "";
    if (!text) {
      throw new Error("Empty Gemini response");
    }
    return text;
  } finally {
    clearTimeout(timer);
  }
}
