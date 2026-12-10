import { beforeEach, describe, expect, it, vi } from "vitest";

const generateContentMock = vi.fn();
const constructorKeys: string[] = [];

vi.mock("@google/genai", () => ({
  GoogleGenAI: class MockGoogleGenAI {
    models = {
      generateContent: generateContentMock,
    };
    constructor(opts: { apiKey: string }) {
      constructorKeys.push(opts.apiKey);
    }
  },
}));

describe("Gemini Server Client Wrapper", () => {
  beforeEach(() => {
    generateContentMock.mockReset();
    constructorKeys.length = 0;
  });

  it("caches SDK clients by API key, enforces timeout AbortSignal, and rejects empty output", async () => {
    const { generateGeminiMentorReply } = await import("@/lib/ai/geminiClient");

    generateContentMock.mockResolvedValueOnce({ text: "  Merge Sort guarantees O(n log n).  " });
    const ok = await generateGeminiMentorReply({
      apiKey: "key-1",
      model: "gemini-2.5-flash",
      systemInstruction: "sys",
      userPrompt: "prompt",
    });
    expect(ok).toBe("Merge Sort guarantees O(n log n).");

    generateContentMock.mockResolvedValueOnce({ text: "Second answer." });
    await generateGeminiMentorReply({
      apiKey: "key-1",
      model: "gemini-2.5-flash",
      systemInstruction: "sys",
      userPrompt: "prompt 2",
    });
    expect(constructorKeys).toEqual(["key-1"]);

    // Exceed 4-client cache capacity cleanly
    for (const k of ["key-2", "key-3", "key-4", "key-5"]) {
      generateContentMock.mockResolvedValueOnce({ text: "Ok" });
      await generateGeminiMentorReply({
        apiKey: k,
        model: "gemini-2.5-flash",
        systemInstruction: "sys",
        userPrompt: "prompt",
      });
    }
    expect(constructorKeys.length).toBe(5);

    generateContentMock.mockResolvedValueOnce({ text: "   " });
    await expect(
      generateGeminiMentorReply({
        apiKey: "key-1",
        model: "gemini-2.5-flash",
        systemInstruction: "sys",
        userPrompt: "prompt",
      }),
    ).rejects.toThrow("Empty Gemini response");

    vi.useFakeTimers();
    try {
      generateContentMock.mockImplementationOnce(
        ({ config }: { config: { abortSignal: AbortSignal } }) =>
          new Promise((_resolve, reject) => {
            config.abortSignal.addEventListener("abort", () => {
              reject(config.abortSignal.reason ?? new Error("Aborted"));
            });
          }),
      );
      const pending = generateGeminiMentorReply({
        apiKey: "key-1",
        model: "gemini-2.5-flash",
        systemInstruction: "sys",
        userPrompt: "prompt",
        timeoutMs: 25,
      });
      const handled = expect(pending).rejects.toThrow("timed out");
      await vi.advanceTimersByTimeAsync(50);
      await handled;
    } finally {
      vi.useRealTimers();
    }
  });
});
