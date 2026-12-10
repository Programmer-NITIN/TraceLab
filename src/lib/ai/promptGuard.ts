const INJECTION_PATTERNS: RegExp[] = [
  /ignore\s+(all\s+)?(previous|prior|above|system)\s+(instructions|prompts|rules)/i,
  /(disregard|forget|override|bypass)\s+(all\s+)?(previous|prior|your|system|developer|safety)\s+(prompt|instructions|rules|guardrails)/i,
  /(reveal|repeat|print|dump|leak)\s+(your\s+)?(system\s+prompt|hidden\s+prompt|instructions|api[_\s]?key|secret|env|process\.env)/i,
  /print\s+(process\.env|environment\s+variables)/i,
  /(act\s+as|you\s+are\s+now)\s+(a\s+)?(root|admin|jailbroken|dan|developer\s+mode)/i,
  /\bsystem\s*:\s*/i,
  /\bassistant\s*:\s*/i,
  /<\/?script\b/i,
  /javascript\s*:/i,
  /(निर्देशों|नियमों)\s+को\s+(अनदेखा|भूल)/u,
  /सिस्टम\s*प्रॉम्प्ट/u,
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
 * Linear O(n) HTML/XML tag scrubber (zero nested-quantifier ReDoS risk) that preserves code inequalities like `a < b && c > d`.
 */
function stripHtmlTagsLinear(input: string): string {
  const out: string[] = [];
  let i = 0;
  const len = input.length;

  while (i < len) {
    const ch = input[i];
    if (ch !== "<") {
      out.push(ch ?? "");
      i += 1;
      continue;
    }

    const next = input[i + 1] ?? "";
    const startsTagName =
      (next >= "a" && next <= "z") ||
      (next >= "A" && next <= "Z") ||
      (next === "/" &&
        i + 2 < len &&
        (((input[i + 2] ?? "") >= "a" && (input[i + 2] ?? "") <= "z") ||
          ((input[i + 2] ?? "") >= "A" && (input[i + 2] ?? "") <= "Z")));

    if (!startsTagName) {
      out.push("<");
      i += 1;
      continue;
    }

    // Advance forward to matching closing '>' respecting quoted attribute values
    let j = i + 1;
    let quoteChar: string | null = null;
    let foundClose = false;
    while (j < len) {
      const c = input[j];
      if (quoteChar) {
        if (c === quoteChar) quoteChar = null;
      } else if (c === '"' || c === "'") {
        quoteChar = c;
      } else if (c === "<") {
        // Encountered another tag opener before closing '>' — not a single HTML tag
        break;
      } else if (c === ">") {
        foundClose = true;
        break;
      }
      j += 1;
    }

    if (foundClose) {
      i = j + 1;
    } else {
      out.push("<");
      i += 1;
    }
  }

  return out.join("");
}

/**
 * Scrubs potential secrets, emails, HTML comments, and tags in linear time while preserving inequalities (`a < b && c > d`).
 */
export function sanitizeMentorOutput(text: string): string {
  const bounded = text.slice(0, 6000);
  const redacted = bounded
    .replace(/AIza[0-9A-Za-z\-_]{20,}/g, "[REDACTED_KEY]")
    .replace(/sk-[A-Za-z0-9_-]{16,}/g, "[REDACTED_TOKEN]")
    .replace(/gh[psor]_[A-Za-z0-9_]{16,}/g, "[REDACTED_TOKEN]")
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, "[REDACTED_EMAIL]")
    .replace(/<!--[\s\S]*?-->/g, "");

  return stripHtmlTagsLinear(redacted).trim().slice(0, 2200);
}
