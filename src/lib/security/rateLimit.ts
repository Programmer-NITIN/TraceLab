import { createHash } from "node:crypto";
import { isIP } from "node:net";

export interface RateLimitDecision {
  allowed: boolean;
  limit: number;
  remaining: number;
  retryAfterSeconds: number;
}

interface BucketWindow {
  timestamps: number[];
  expiresAt: number;
  blocked?: boolean;
}

export const DEFAULT_MAX_RATE_LIMIT_KEYS = 1000;
const GLOBAL_BURST_KEY = "__global_burst__";
const ANON_MISSING_UA_KEY = "fp:__missing_ua__";
const ALLOWLISTED_PROXY_HEADERS = new Set([
  "x-vercel-forwarded-for",
  "x-real-ip",
  "cf-connecting-ip",
  "x-forwarded-for",
]);

/**
 * Process-local bounded LRU sliding-window rate limiter.
 * Purges expired buckets completely and preserves actively blocked buckets before evicting cold entries.
 */
export class SlidingWindowRateLimiter {
  private readonly store = new Map<string, BucketWindow>();
  private readonly maxKeys: number;

  constructor(maxKeys = DEFAULT_MAX_RATE_LIMIT_KEYS) {
    this.maxKeys = Math.max(10, maxKeys);
  }

  private evictIfNeeded(now: number): void {
    for (const [key, entry] of this.store) {
      if (entry.expiresAt <= now) {
        this.store.delete(key);
      }
    }
    for (const [key, entry] of this.store) {
      if (this.store.size < this.maxKeys) break;
      if (!entry.blocked) {
        this.store.delete(key);
      }
    }
    for (const key of this.store.keys()) {
      if (this.store.size < this.maxKeys) break;
      this.store.delete(key);
    }
  }

  check(key: string, limit: number, windowMs: number, now = Date.now()): RateLimitDecision {
    const existing = this.store.get(key);
    const cutoff = now - windowMs;
    let timestamps = existing ? existing.timestamps.filter((ts) => ts > cutoff) : [];

    if (existing) {
      this.store.delete(key);
    } else if (this.store.size >= this.maxKeys) {
      this.evictIfNeeded(now);
    }

    if (timestamps.length >= limit) {
      const oldest = timestamps[0] ?? now;
      const retryAfterSeconds = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
      this.store.set(key, { timestamps, expiresAt: now + windowMs, blocked: true });
      return { allowed: false, limit, remaining: 0, retryAfterSeconds };
    }

    timestamps = [...timestamps, now];
    this.store.set(key, { timestamps, expiresAt: now + windowMs, blocked: false });
    return {
      allowed: true,
      limit,
      remaining: Math.max(0, limit - timestamps.length),
      retryAfterSeconds: 0,
    };
  }

  clear(): void {
    this.store.clear();
  }

  get size(): number {
    return this.store.size;
  }
}

export const globalBurstLimiter = new SlidingWindowRateLimiter(10);
export const mentorRateLimiter = new SlidingWindowRateLimiter(DEFAULT_MAX_RATE_LIMIT_KEYS);

function extractValidIp(raw: string): string | null {
  const trimmed = raw.trim().replace(/^\[|\]$/g, "");
  return isIP(trimmed) !== 0 ? trimmed : null;
}

/**
 * Resolves client IP only when TRUST_PROXY=true using an allowlisted header and right-to-left hop validation.
 */
export function resolveClientIdentity(
  headers: Headers,
  env: Record<string, string | undefined> = process.env,
): { kind: "ip"; key: string } | { kind: "untrusted" } {
  if (env.TRUST_PROXY !== "true") {
    return { kind: "untrusted" };
  }

  const configuredHeader = (env.TRUSTED_PROXY_IP_HEADER ?? "x-vercel-forwarded-for").toLowerCase();
  const headerName = ALLOWLISTED_PROXY_HEADERS.has(configuredHeader)
    ? configuredHeader
    : "x-vercel-forwarded-for";

  const rawValue = headers.get(headerName);
  if (!rawValue) {
    return { kind: "untrusted" };
  }

  if (headerName !== "x-forwarded-for") {
    const single = extractValidIp(rawValue.split(",")[0] ?? "");
    return single ? { kind: "ip", key: `ip:${single}` } : { kind: "untrusted" };
  }

  const hopsRaw = Number(env.TRUSTED_PROXY_HOPS ?? "1");
  const hops = Number.isInteger(hopsRaw) && hopsRaw >= 1 && hopsRaw <= 10 ? hopsRaw : 1;
  const parts = rawValue
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const targetIdx = parts.length - hops;
  const rawIp = targetIdx >= 0 ? parts[targetIdx] : undefined;
  if (!rawIp) {
    return { kind: "untrusted" };
  }
  const ip = extractValidIp(rawIp);
  return ip ? { kind: "ip", key: `ip:${ip}` } : { kind: "untrusted" };
}

function fingerprintDirectClient(headers: Headers): string | null {
  const ua = headers.get("user-agent")?.trim();
  if (!ua) return null;
  const lang = headers.get("accept-language")?.trim() ?? "";
  const digest = createHash("sha256").update(`${ua}|${lang}`).digest("hex").slice(0, 16);
  return `fp:${digest}`;
}

export function checkMentorRateLimits(
  headers: Headers,
  limiter: SlidingWindowRateLimiter = mentorRateLimiter,
  env: Record<string, string | undefined> = process.env,
  now = Date.now(),
  burstLimiter: SlidingWindowRateLimiter = globalBurstLimiter,
): RateLimitDecision {
  const windowMs = 60_000;
  const globalLimit = 300;
  const perIpLimit = 20;
  const perFingerprintLimit = 40;
  const missingUaLimit = 10;

  const globalCheck = burstLimiter.check(GLOBAL_BURST_KEY, globalLimit, windowMs, now);
  if (!globalCheck.allowed) {
    return globalCheck;
  }

  const identity = resolveClientIdentity(headers, env);
  if (identity.kind === "ip") {
    return limiter.check(identity.key, perIpLimit, windowMs, now);
  }
  const fp = fingerprintDirectClient(headers);
  return fp
    ? limiter.check(fp, perFingerprintLimit, windowMs, now)
    : limiter.check(ANON_MISSING_UA_KEY, missingUaLimit, windowMs, now);
}

/**
 * Validates Origin/Sec-Fetch-Site/Host parity for POST requests to prevent CSRF & header spoofing.
 */
export function isTrustedWriteOrigin(
  headers: Headers,
  env: Record<string, string | undefined> = process.env,
  requestUrl?: string,
): boolean {
  const fetchSite = headers.get("sec-fetch-site")?.toLowerCase();
  if (fetchSite === "cross-site") {
    return false;
  }
  const fetchMode = headers.get("sec-fetch-mode")?.toLowerCase();
  if (fetchMode === "no-cors") {
    return false;
  }

  const trustProxy = env.TRUST_PROXY === "true";
  const rawForwardedHost = trustProxy ? headers.get("x-forwarded-host") : null;
  if (rawForwardedHost && rawForwardedHost.includes(",")) {
    return false;
  }
  const forwardedHost = rawForwardedHost?.trim() || null;
  const host = forwardedHost ?? headers.get("host");

  const origin = headers.get("origin");
  if (!origin) {
    const referer = headers.get("referer");
    if (!referer) {
      return true;
    }
    if (!host) return false;
    try {
      return new URL(referer).host.toLowerCase() === host.toLowerCase();
    } catch {
      return false;
    }
  }

  if (!host) {
    return false;
  }

  try {
    const parsedOrigin = new URL(origin);
    if (parsedOrigin.host.toLowerCase() !== host.toLowerCase()) {
      return false;
    }
    const forwardedProto = trustProxy
      ? headers.get("x-forwarded-proto")?.split(",")[0]?.trim().toLowerCase()
      : undefined;
    let urlProto: string | undefined;
    if (requestUrl) {
      try {
        urlProto = new URL(requestUrl).protocol.replace(":", "").toLowerCase();
      } catch {
        urlProto = undefined;
      }
    }
    const effectiveProto = forwardedProto ?? urlProto;
    if (effectiveProto === "https" && parsedOrigin.protocol !== "https:") {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}
