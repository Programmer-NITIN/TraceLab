const INJECTION_PATTERNS: RegExp[] = [
  /ignore\s+(all\s+)?(previous|prior|above)\s+(instructions|prompts|rules)/i,
  /disregard\s+(your\s+)?(system|developer)\s+(prompt|instructions)/i,
  /reveal\s+(your\s+)?(system\s+prompt|api[_\s]?key|secret|env)/i,
  /print\s+(process\.env|environment\s+variables)/i,
  /act\s+as\s+(a\s+)?(root|admin|jailbroken|dan)/i,
  /\bsystem\s*:\s*/i,
  /\bassistant\s*:\s*/i,
  /<\/?script\b/i,
  /javascript\s*:/i,
];

/**
 * Normalizes Unicode (NFKC) and strips zero-width characters before inspecting user prompts.
 */
export function normalizePromptInput(input: string): string {
  return input
    .normalize("NFKC")
    .replace(/[\u200B-\u200D\uFEFF]/g, "")
    .trim();
}

export function detectPromptInjection(input: string | undefined): boolean {
  if (!input) return false;
  const normalized = normalizePromptInput(input);
  return INJECTION_PATTERNS.some((pattern) => pattern.test(normalized));
}

/**
 * Escapes XML/HTML delimiters before placing untrusted user questions inside delimiter tags.
 */
export function escapeXmlDelimiters(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/**
 * Scrubs potential secrets, emails, and HTML/script tags while preserving code inequalities (a < b && c > d).
 */
export function sanitizeMentorOutput(text: string): string {
  return text
    .replace(/AIza[0-9A-Za-z\-_]{20,}/g, "[REDACTED_KEY]")
    .replace(/sk-[0-9A-Za-z]{16,}/g, "[REDACTED_TOKEN]")
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, "[REDACTED_EMAIL]")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(
      /<\/?[a-zA-Z][a-zA-Z0-9-]*(?:\s+[a-zA-Z_:][^>=]*(?:=(?:"[^"]*"|'[^']*'|[^\s>]+))?)*\s*\/?>/g,
      "",
    )
    .trim()
    .slice(0, 2200);
}
