# TraceLab System Architecture

## 1. Layered System Architecture

![TraceLab System Architecture](diagrams/architecture.svg)

```mermaid
flowchart TD
    UI["Next.js 16 App Router UI & Accessible Visualizers"] --> Registry["Unified Lab Registry & Typed Parameter Schemas"]
    Registry --> Engines["6 Pure-TypeScript Deterministic CS Engines"]
    Engines --> Trace["Bounded Step Trace O(1) Playback Frames"]
    UI --> Delta["Differential Causal Explainer (Why Result Changed)"]
    UI --> Codec["Teacher Assignment & State Base64URL Codec"]
    UI --> Storage["Zod-Validated Browser Persistence (localStorage)"]
    UI --> MentorAPI["POST /api/mentor (Origin + RateLimit + Guard)"]
    MentorAPI --> Engines
    MentorAPI --> Gemini["Optional Gemini 2.5 Flash (Server-Only + AbortSignal)"]
    MentorAPI --> Fallback["Deterministic Bilingual EN/HI Fallback"]
```

---

## 2. Five-Stage Pedagogy & Experimentation Loop

![Five-Stage Pedagogy Loop](diagrams/pedagogy-loop.svg)

```mermaid
flowchart LR
    P["1. Predict Hypothesis"] --> E["2. Experiment & Trace Steps"]
    E --> U["3. Understand Causal Delta"]
    U --> C["4. Check Knowledge (3-Tier Hints)"]
    C --> Ch["5. Challenge (Deterministic Eval)"]
```

- **O(1) Playback Loop**: `usePlaybackController` advances `stepIndex` via `requestAnimationFrame` with accumulated frame delta and indexes `trace.frames[stepIndex]` in constant time, automatically resetting to step `0` when parameters change. `MentorContext` stores live `stepIndex` inside a mutable ref (`activeLabRef`) so stepping or scrubbing frames causes zero parent/Navbar re-renders, while `LAB_CATALOG` (`src/lib/labs/catalog.ts`) keeps home/library, progress, and challenge routes decoupled from simulation engine chunks.
- **Lazy Visualizers & Memoized Layers**: `LabVisualRouter` code-splits all six visualizers via `next/dynamic`; `PathfindingVisual` memoizes individual grid cells (`PathGridCell`), `LineChart` uses `O(log n)` binary-search cursor lookup and `React.memo(ChartStaticLayers)`, and `SimulationViewport` memoizes rows in `ExecutionTraceTable`.

---

## 3. Grounded AI & Security Request Pipeline

![Grounded AI & Security Pipeline](diagrams/ai-grounding.svg)

1. **Dynamic Per-Request Nonces (`src/proxy.ts` + `src/app/layout.tsx`)**: Every HTML response receives a cryptographic CSPRNG nonce (`Buffer.from(crypto.randomUUID()).toString("base64")`) read during SSR via `await headers()` in `layout.tsx`, paired with `script-src 'self' 'nonce-...' 'strict-dynamic'` and `style-src 'self' 'nonce-...'` (zero `'unsafe-inline'` in scripts or style attributes), plus hardened headers (`X-Frame-Options: DENY`, `COOP`, `CORP`, `nosniff`, `Permissions-Policy`, and HTTPS-only `Strict-Transport-Security` + `upgrade-insecure-requests`). API routes receive strict fallback CSP (`default-src 'none'; frame-ancestors 'none'; base-uri 'none'`).
2. **Hardened API Pipeline (`POST /api/mentor`)**:
   - Validates `Sec-Fetch-Site !== "cross-site"`, `Sec-Fetch-Mode !== "no-cors"`, `Origin` / `Referer` / `Host` parity, and single-value `TRUST_PROXY` rules (`isTrustedWriteOrigin`, HTTP `403`).
   - Enforces exact `application/json` media-type matching (HTTP `415`) before reading payloads.
   - Applies per-client rate limiting **prior** to body buffering/parsing (`429`): trusted proxy right-to-left hop IP (`20/min`), direct UA+Accept-Language SHA-256 fingerprint (`40/min`), isolated anonymous missing-UA bucket (`10/min`), and global burst protection (`300/min`) while preserving actively blocked keys across LRU eviction.
   - Enforces streamed UTF-8 byte cap `<= 8192` bytes (`readBoundedTextBody`, HTTP `413`), `.strict()` Zod schema (`mentorRequestSchema`, key count <= 16), and server-side `lab.validateParams` bounds (HTTP `400`).
   - Recomputes BOTH current and previous simulation traces deterministically on the server before escaping `<student_question>` XML delimiters and querying optional Gemini (cached client + 12s `AbortController` timeout) or bilingual EN/HI fallback, blocking NFKC-normalized prompt overrides while scrubbing secrets and HTML tags without stripping code inequalities (`a < b && c > d`).

---

## 4. Classroom Teacher-to-Student Assignment Flow

![Teacher-to-Student Assignment Flow](diagrams/assignment-flow.svg)

1. **Compact Token Serialization (`src/lib/assignments/codec.ts`)**: Teachers lock parameter keys (`lockedKeys`), author guided checklists and custom knowledge checks, and export `?assignment=<base64url>` tokens validated via Base64URL character checks, graceful `tryEncodeAssignmentToken` `<= 8192` byte bounds checks, prototype-pollution key filtering (`sanitizePlainRecord`), and strict Zod parsing.
2. **Singleton Local Persistence**: `progressStore.ts` maintains a single cross-tab `storage` listener across subscribers (`tracelab_progress_v1` in `localStorage`) and exports deterministic JSON completion receipts without external accounts.

---

## 5. Known Scope & Trade-offs

- **Client Persistence (`localStorage`)**: Chosen over an external database so schools, hackathons, and low-connectivity environments run zero-login out of the box; a multi-user backend can plug into `progressStore.ts` behind the same typed contract.
- **Process-Local Rate Limiting**: `SlidingWindowRateLimiter` protects single-node/serverless instances deterministically in O(1) memory; distributed multi-region deployments can back the limiter interface with Redis/Upstash without changing `mentorHandler.ts`.
