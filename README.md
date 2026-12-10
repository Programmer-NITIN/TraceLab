<div align="center">

# TraceLab — Interactive Computer Science Virtual Laboratory

> **"Stop Memorizing Big-O. Trace It, Break It, Understand Why."**

**Subject Track:** Practical Learning Simulator · Computer Science (6 Deterministic Laboratories · 18 Curated Presets)  
**Pedagogical Loop:** `Predict (Hypothesis Shield) → Experiment → Understand → Check → Challenge`  
**Stack:** Next.js 16.5.1 (App Router / Turbopack) · React 19 · TypeScript 5.8 · Tailwind CSS v4 · Zod v4 · Node.js 22 Standalone / Docker

[![CI Gate](https://img.shields.io/badge/CI-Formatting%20%7C%20ESLint%20%7C%20TS%20%7C%20Coverage%20%7C%20Playwright%20%7C%20Axe-0ea5e9)](#ci-quality-gate--verification-results)
[![Vitest](<https://img.shields.io/badge/Vitest-62%2F62%20Tests%20(16%20Files)-10b981>)](#ci-quality-gate--verification-results)
[![Playwright + Axe](https://img.shields.io/badge/Playwright%20%2B%20Axe-34%2F34%20Desktop%20%26%20Mobile-10b981)](#ci-quality-gate--verification-results)
[![Security](https://img.shields.io/badge/npm%20audit-0%20Vulnerabilities-10b981)](#security-architecture--threat-model)

</div>

**TraceLab** transforms abstract Computer Science formulas, textbook pseudocode, and passive algorithm videos into structured, deterministic experiments. Learners formulate an explicit hypothesis behind an active **Hypothesis Shield**, manipulate algorithmic parameters (skewed arrays, pivot strategies, weighted mud terrain, AVL tree rotations, DP tables, and page-replacement capacities), scrub discrete execution frames in `O(1)` time, compare two configurations side by side, and explore causal metric explanations backed by identical client-and-server simulation engines.

![TraceLab Concept Library](docs/screenshots/library.png)

---

## Table of Contents

- [Problem Statement Alignment & Stakeholder Value](#problem-statement-alignment--stakeholder-value)
- [System Architecture & Responsibility Boundaries](#system-architecture--responsibility-boundaries)
- [Six Deterministic Computer Science Laboratories](#six-deterministic-computer-science-laboratories)
- [Five-Stage Pedagogy, AI Grounding & Classroom Workflows](#five-stage-pedagogy-ai-grounding--classroom-workflows)
- [Security Architecture & Threat Model](#security-architecture--threat-model)
- [Algorithmic & Runtime Efficiency Engineering](#algorithmic--runtime-efficiency-engineering)
- [Accessibility (`WCAG 2.1 AA`) & Midnight Workbench UI](#accessibility-wcag-21-aa--midnight-workbench-ui)
- [Repository File Inventory](#repository-file-inventory)
- [Local Setup, Environment Configuration & Docker](#local-setup-environment-configuration--docker)
- [CI Quality Gate & Verification Results](#ci-quality-gate--verification-results)

---

## Problem Statement Alignment & Stakeholder Value

| Problem Statement Objective            | TraceLab Implementation                                                                                                                                                                                                                                                      | Primary Files & Routes                                                                                                                                                                       |
| :------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **1. Concept Library**                 | Organizes **6 CS laboratories** across **3 CS Topics**, **4 Subject Areas**, and **3 Difficulty levels** with live search, topic/subject/difficulty filters, mastery ring, and zero-engine-chunk catalog metadata.                                                           | `/` · [`src/lib/labs/catalog.ts`](src/lib/labs/catalog.ts) · [`ConceptLibraryClient.tsx`](src/components/dashboard/ConceptLibraryClient.tsx)                                                 |
| **2. Interactive Controls**            | Per-lab Zod-validated sliders, selects, toggles, custom integer sequences, search keys, and clickable/keyboard-operable `8 × 10` grid walls & `5×` mud terrain with conditional parameter visibility (`notEquals` hides inert sliders in `custom` modes).                    | [`ParameterControl.tsx`](src/components/simulation/ParameterControl.tsx) · `src/lib/cs/*/schema.ts`                                                                                          |
| **3. Live Visual Results**             | 6 dynamically loaded visualizers (`SortingVisual`, `SearchingVisual`, `PathfindingVisual`, `RecursionDpVisual`, `TreesVisual`, `CacheVisual`), `O(1)` frame scrubber (`0.5×`–`4×`), synchronized SVG `LineChart`, and Accessible Text Trace tables.                          | [`SimulationViewport.tsx`](src/components/simulation/SimulationViewport.tsx) · [`LineChart.tsx`](src/components/simulation/LineChart.tsx)                                                    |
| **4. Guided Experiment**               | Every lab provides a learning goal, checkable exploratory steps (`GuidedStepsPanel`), deep conceptual accordions, 3 curated edge-case presets per lab (`18` total), and persisted student observation notes.                                                                 | [`GuidedStepsPanel.tsx`](src/components/learning/GuidedStepsPanel.tsx) · `src/lib/cs/*/curriculum.ts`                                                                                        |
| **5. Explanation & Feedback**          | Active Stage 1 **Hypothesis Shield** blocks spoilers until prediction or Stage 2 entry; `explainSimulationDelta` computes causal step-by-step diffs; `QuizAndChallengePanel` supplies **3-tier progressive hints**; `POST /api/mentor` provides grounded EN/HI explanations. | [`explainDelta.ts`](src/lib/learning/explainDelta.ts) · [`QuizAndChallengePanel.tsx`](src/components/learning/QuizAndChallengePanel.tsx) · [`mentorHandler.ts`](src/lib/ai/mentorHandler.ts) |
| **Optional: Teacher Studio**           | Zero-login classroom authoring on `/assignments`: lock selected input keys (`lockedKeys`), author custom steps/MCQs, and generate `?assignment=<base64url>` URLs with JSON completion receipts.                                                                              | `/assignments` · [`codec.ts`](src/lib/assignments/codec.ts) · [`TeacherStudioClient.tsx`](src/components/assignments/TeacherStudioClient.tsx)                                                |
| **Optional: Side-by-Side Compare**     | Overlay primary operation curves and compare metric polarity badges (`higherIsBetter` aware) across **Configuration A vs. Configuration B** on `/compare` with preset synchronization and shareable URLs.                                                                    | `/compare` · [`ComparisonViewClient.tsx`](src/components/comparison/ComparisonViewClient.tsx)                                                                                                |
| **Optional: Challenge & Progress Hub** | Standalone challenge mastery matrix on `/challenges`, offline persistence + completion stats on `/progress`, full keyboard controls, and verified WCAG 2.1 AA compliance.                                                                                                    | `/challenges` · `/progress` · [`progressStore.ts`](src/lib/storage/progressStore.ts)                                                                                                         |

---

## System Architecture & Responsibility Boundaries

TraceLab cleanly separates **deterministic algorithmic computation**, **typed schema validation**, **UI rendering**, **local persistence**, and **server-side AI orchestration**:

![TraceLab System Architecture](docs/diagrams/architecture.svg)

| Architectural Layer                     | Module(s)                                                                                                                                                                                          | Core Responsibility                                                                                                                                                                                        | Boundary / Contract                                                                                 |
| :-------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------------------------------------- |
| **Pure-TS CS Simulation Engines**       | `src/lib/cs/{sorting,searching,pathfinding,recursion-dp,trees,cache}/*`, `src/lib/cs/shared.ts`                                                                                                    | Generates deterministic arrays, step frames, trees, lattices, and invariants using a seeded Mulberry32 PRNG.                                                                                               | Zero React/DOM imports; capped at `MAX_TRACE_FRAMES = 500`; identical execution on client & server. |
| **Typed Lab Registry & Catalog**        | [`src/lib/labs/registry.ts`](src/lib/labs/registry.ts), [`src/lib/labs/catalog.ts`](src/lib/labs/catalog.ts), [`src/types/lab.ts`](src/types/lab.ts)                                               | `createLabDefinition<TParams>` binds strict Zod schemas and pure runners without unsafe type casts; `sanitizeLabParams` preserves valid sibling inputs on partial validation failures.                     | Decouples lightweight UI routes (`/`, `/challenges`, `/progress`) from heavy engine code.           |
| **Causal Explainer & Challenge Grader** | [`src/lib/learning/explainDelta.ts`](src/lib/learning/explainDelta.ts), [`src/components/learning/*`](src/components/learning/LabWorkspaceShell.tsx)                                               | Explains _why_ metrics changed between parameter states (`previousParams` vs. `params`) and grades deterministic challenges.                                                                               | Never relies on free-form LLM arithmetic for correctness or scoring.                                |
| **Server AI Lab Mentor**                | [`src/app/api/mentor/route.ts`](src/app/api/mentor/route.ts), `src/lib/ai/*`                                                                                                                       | Enforces HTTP origin, media-type, rate-limit, byte-size, Zod, and prompt-injection guards; recomputes CS traces server-side; invokes Gemini or bilingual EN/HI fallback.                                   | `GEMINI_API_KEY` stays strictly server-side; works offline with zero configuration.                 |
| **Security & Edge Headers**             | [`src/proxy.ts`](src/proxy.ts), [`src/lib/security/headers.ts`](src/lib/security/headers.ts), [`next.config.ts`](next.config.ts), [`src/lib/security/rateLimit.ts`](src/lib/security/rateLimit.ts) | Issues fresh cryptographic per-request CSP nonces (`'strict-dynamic'`), centralizes static/API security headers & HSTS across Next config + edge proxy, and enforces bounded sliding-window rate limiting. | Explicit `TRUST_PROXY` gate and right-to-left hop parsing prevent IP header spoofing.               |
| **Classroom & Local State**             | [`src/lib/assignments/codec.ts`](src/lib/assignments/codec.ts), [`src/lib/storage/progressStore.ts`](src/lib/storage/progressStore.ts)                                                             | Compact `?assignment=` Base64URL encoding/decoding (`<= 8192` chars) + prototype-safe Zod-validated browser storage (`tracelab_progress_v1`, `256 KB` cap with oldest-assignment pruning).                 | Zero database or login friction; single cross-tab `storage` listener across mounted hooks.          |

Additional architectural trade-offs and modeling bounds are detailed in [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) and [`docs/CS_MODEL_ASSUMPTIONS.md`](docs/CS_MODEL_ASSUMPTIONS.md).

---

## Six Deterministic Computer Science Laboratories

All simulations execute identically in browser playback and server verification (`18` total curated edge-case experiments — 3 per laboratory):

|   #    | Laboratory & Module                                | Configurable Parameters & Bounds                                                                                                                                                                                                                                                  | Core Misconceptions & Verified Invariants                                                                                                                                                                                                                               | Curated Experiments (`3` per Lab)                                                                                     |
| :----: | :------------------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------------------------------------------------------- |
| **01** | **Sorting Algorithms**<br>`src/lib/cs/sorting/`    | `algorithm` (`bubble`, `insertion`, `selection`, `merge`, `quick`), `pattern` (`random`, `nearly-sorted`, `reversed`, `duplicates`, `custom`), `pivotRule` (`last`, `first`, `median-of-three`), `size` (`5..20`), `customArray` (`5..20` ints `1..99`)                           | Proves Insertion Sort's $O(n)$ adaptiveness on nearly-sorted arrays, exposes Lomuto Quick Sort's $O(n^2)$ partition collapse on ordered inputs, demonstrates Median-of-Three rescue, and highlights Merge Sort's deterministic split/merge + `Write Tail` steps.        | · Adaptive Insertion (Nearly Sorted)<br>· Quick Sort Pivot Trap (Reversed)<br>· Quick Sort Fixed (Median-of-3)        |
| **02** | **Search Strategies**<br>`src/lib/cs/searching/`   | `algorithm` (`linear`, `binary`, `interpolation`), `distribution` (`uniform`, `skewed`, `duplicates`, `custom`), `targetMode` (`middle`, `boundary-high`, `missing-mid`, `custom`), `size` (`7..31`, odd steps), `customTarget` (`0..5000`), `customArray` (`5..25` ints)         | Contrasts strict $O(\log n)$ halving in Binary Search against Interpolation Search's $O(\log \log n)$ uniform speed and $O(n)$ collapse on exponentially skewed distributions (`x^3` gaps).                                                                             | · Binary Search (Right Boundary)<br>· Interpolation on Uniform Data<br>· Interpolation Skewed Trap                    |
| **03** | **Graph Pathfinding**<br>`src/lib/cs/pathfinding/` | `algorithm` (`bfs`, `dfs`, `dijkstra`, `astar`), `terrain` (`weighted-swamp`, `u-trap`, `open-corridor`, `labyrinth`, `custom`), `heuristicWeight` (`1.0..2.0`), `allowDiagonal`, `customWalls`, `customWeights` on fixed `8 × 10` grid                                           | Demonstrates BFS ignoring `5×` mud costs (`lowest hops != shortest weighted path`), Dijkstra's $O((V+E)\log V)$ min-heap radial wavefront, DFS non-optimal parent assignment strictly upon node expansion, and admissible ($w = 1$) vs. weighted ($w > 1$) A* pruning.  | · BFS Blind to Mud Weights<br>· Dijkstra Weighted Detour<br>· A* Admissible Guided Search                             |
| **04** | **Recursion & DP**<br>`src/lib/cs/recursion-dp/`   | `strategy` (`naive-recursion`, `top-down-memo`, `bottom-up-tab`), `problem` (`fibonacci`, `staircase-3step`, `grid-paths`), `n` (`2..7`)                                                                                                                                          | Visualizes exponential $O(2^n)$ call trees with `MEMO HIT` DAG pruning (`Top-Down Memoization`) and shows how `Bottom-Up Tabulation` fills dependencies iteratively at `Peak Stack Depth = 1` without recursion.                                                        | · Naive Fibonacci Tree (`n=6`)<br>· Memoized Fibonacci (`n=6`)<br>· Bottom-Up 2D Lattice DP                           |
| **05** | **BST & AVL Trees**<br>`src/lib/cs/trees/`         | `mode` (`unbalanced-bst`, `avl-balanced`), `workload` (`ascending-sorted`, `descending-sorted`, `zigzag-rotations`, `random`, `custom`), `size` (`5..15`), `searchMode` (`last-inserted`, `missing`, `none`, `custom`), `customSearch` (`1..99`), `customSequence` (`3..15` ints) | Exposes unbalanced BST skew (height $= n$ on sorted keys) vs. self-balancing AVL (`LL`, `RR`, `LR`, `RL` single/double rotations enforcing balance factor `\|bf\| <= 1`) with non-overlapping responsive SVG node auto-layout (`n <= 15`).                              | · Degenerate BST (Sorted Input)<br>· AVL Rescues Sorted Input<br>· AVL Zig-Zag Double Rotations                       |
| **06** | **CPU Cache & Paging**<br>`src/lib/cs/cache/`      | `policy` (`fifo`, `lru`, `lfu`, `optimal`), `capacity` (`2..6` frames), `workload` (`belady-anomaly`, `locality-loop`, `sequential-scan`, `frequency-skew`, `custom`), `customStream` (`4..24` ints `1..12`)                                                                      | Proves **Belady's Anomaly** dynamically by computing FIFO at `capacity - 1` via fast `collectSnapshots = false` simulation (triggering an inline anomaly warning when increasing from 3 to 4 frames raises misses from 9 to 10) vs. stack-safe LRU and Optimal (`MIN`). | · FIFO (3 Frames — 9 Faults)<br>· Belady's Anomaly (FIFO 4 Frames = 10 Faults!)<br>· LRU Exploits Locality (4 Frames) |

---

## Five-Stage Pedagogy, AI Grounding & Classroom Workflows

### 1. Guided Inquiry Loop & Stage 1 Hypothesis Shield

Every simulation route (`/labs/[slug]`) guides students through a five-tab progression (`Predict → Experiment → Understand → Check → Challenge`) backed by `StageStepper.tsx` (`role="tablist"`, `ArrowLeft`/`ArrowRight`/`Home`/`End` navigation, and `?stage=` query hydration):

![Five-Stage Pedagogy Loop](docs/diagrams/pedagogy-loop.svg)

To prevent passive outcome-reading before learners commit to an intuition, **Stage 1 (`Predict`) activates a Hypothesis Shield (`predictionLocked` in [`LabWorkspaceShell.tsx`](src/components/learning/LabWorkspaceShell.tsx) and `POST /api/mentor`)**: live result KPIs, playback controls, complexity charts, spoiler alerts (such as the Belady's Anomaly banner), and final-outcome AI mentor metrics remain withheld until the student submits a prediction or transitions into Stage 2 (`Experiment`).

---

### 2. Server-Verified Grounded AI Lab Mentor (`EN` / `HI`)

![Grounded AI & Security Pipeline](docs/diagrams/ai-grounding.svg)

`POST /api/mentor` never asks an LLM to guess trace counts or read client-supplied calculations:

1. **Identical Server Simulation Execution**: Validates `slug`, `params`, optional `previousParams`, `stepIndex` (`0..500`), `mode`, `language` (`en` / `hi`), `predictionLocked`, and `question` (`<= 400` chars), then executes the exact same engine runner (`evaluateLabSimulation`) and causal diff engine (`explainSimulationDelta`) server-side.
2. **Linear `$O(n)` Sanitization & Spoiler Protection**: Strips zero-width characters via NFKC normalization, blocks prompt-override patterns (English & Devanagari Hindi) via deterministic fallback (`guardNote`), escapes `<` / `>` / `&` inside `<student_question>` XML tags, enforces Hypothesis Shield spoiler redaction when `predictionLocked=true`, and runs a linear `$O(n)` quote-aware HTML stripper (`stripHtmlTagsLinear`, zero ReDoS) + key/token/email redaction in [`promptGuard.ts`](src/lib/ai/promptGuard.ts).
3. **Graceful Offline Fallback**: When `GEMINI_API_KEY` is omitted or Gemini times out (`12,000 ms` `AbortController`), [`deterministicFallback.ts`](src/lib/ai/deterministicFallback.ts) returns structured English or Hindi explanations grounded directly in the server's traced step and counters.

---

### 3. Classroom Assignment Studio & Live Workspace Previews

![Teacher-to-Student Assignment Flow](docs/diagrams/assignment-flow.svg)

| Recursion Call Tree (`top-down-memo` pruning) & 2D DP Grid (`/labs/recursion-dp`) |       CPU Cache & Belady's Anomaly Frame Matrix (`/labs/cache`)       |
| :-------------------------------------------------------------------------------: | :-------------------------------------------------------------------: |
|    ![Recursion Call Tree and 2D DP Table](docs/screenshots/recursion-tree.png)    | ![CPU Cache Belady Anomaly Matrix](docs/screenshots/cache-belady.png) |

|           Side-by-Side Variable Comparator (`/compare`)           |       Zero-Login Teacher Assignment Studio (`/assignments`)       |
| :---------------------------------------------------------------: | :---------------------------------------------------------------: |
| ![Side-by-Side Variable Comparator](docs/screenshots/compare.png) | ![Teacher Assignment Studio](docs/screenshots/teacher-studio.png) |

---

## Security Architecture & Threat Model

| Security Control                                           | Implementation Details                                                                                                                                                                                                                                                                                                                                                                                                                   | Target File(s)                                                                                                                     |
| :--------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------- |
| **Per-Request Cryptographic CSP**                          | Generates a unique CSPRNG Base64 nonce (`crypto.randomUUID()`) on every page request via [`src/proxy.ts`](src/proxy.ts) (`await headers()` SSR opt-in in [`src/app/layout.tsx`](src/app/layout.tsx)): `script-src 'self' 'nonce-...' 'strict-dynamic'`, `style-src 'self' 'nonce-...'` (**zero `'unsafe-inline'`** in scripts, styles, or attributes; zero `style={{}}` across the codebase).                                            | [`src/proxy.ts`](src/proxy.ts) · [`src/app/layout.tsx`](src/app/layout.tsx)                                                        |
| **Hardened Response Headers**                              | [`src/lib/security/headers.ts`](src/lib/security/headers.ts) centralizes `STATIC_SECURITY_HEADERS`, API fallback CSP (`default-src 'none'; frame-ancestors 'none'; base-uri 'none'`), static document CSP, and `buildDocumentCsp(nonce)`. [`next.config.ts`](next.config.ts) disables `X-Powered-By`, while [`src/proxy.ts`](src/proxy.ts) covers both app routes and `/api/*` so HTTPS responses also emit `Strict-Transport-Security`. | [`src/lib/security/headers.ts`](src/lib/security/headers.ts) · [`next.config.ts`](next.config.ts) · [`src/proxy.ts`](src/proxy.ts) |
| **CSRF & Origin Validation (`403`)**                       | Rejects `Sec-Fetch-Site: cross-site`, `Sec-Fetch-Mode: no-cors`, cross-origin `Origin` / `Referer` mismatches (including URL protocol parity), and comma-separated multi-host `x-forwarded-host` values (honored only when `TRUST_PROXY=true`).                                                                                                                                                                                          | [`src/lib/security/rateLimit.ts`](src/lib/security/rateLimit.ts)                                                                   |
| **Pre-Parse Bounded Rate Limiting (`429`)**                | Executed **before** buffering/parsing request streams: global burst bucket (`300/min`, evaluated first so rejected bursts never penalize innocent client buckets), trusted proxy IP (`20/min`, right-to-left hop parsing on allowlisted headers), hashed `UA \| Accept-Language` fingerprint (`40/min`), and isolated `fp:__missing_ua__` (`10/min`).                                                                                    | [`src/lib/security/rateLimit.ts`](src/lib/security/rateLimit.ts) · [`src/lib/ai/mentorHandler.ts`](src/lib/ai/mentorHandler.ts)    |
| **Exact Content-Type & Byte Caps (`415` / `413` / `400`)** | Requires exact `application/json` media type (`415`), enforces streamed `<= 8192` UTF-8 byte body reading (`readBoundedTextBody`, `413`), strips prototype-pollution keys (`__proto__`, `constructor`, `prototype`) in [`sanitize.ts`](src/lib/utils/sanitize.ts), and validates `.strict()` Zod payloads + per-lab schema limits (`400`).                                                                                               | [`mentorHandler.ts`](src/lib/ai/mentorHandler.ts) · [`sanitize.ts`](src/lib/utils/sanitize.ts)                                     |
| **Zero Secret / Mode Leakage**                             | `GET /api/health` returns only `{ status, service, labsCount, timestamp }` with `Cache-Control: no-store` — never exposing API key configuration or provider status booleans.                                                                                                                                                                                                                                                            | [`src/app/api/health/route.ts`](src/app/api/health/route.ts)                                                                       |
| **Disclosed Deployment Scope**                             | `SlidingWindowRateLimiter` stores windows in single-process memory (documented for multi-instance Redis/Upstash backing in distributed deployments); learner progress (`tracelab_progress_v1`) resides cleanly in Zod-validated `localStorage` for zero-login portability.                                                                                                                                                               | [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md)                                                                                     |

---

## Algorithmic & Runtime Efficiency Engineering

- **Algorithmic Data Structures**:
  - **Dijkstra & A***: Backed by a binary min-heap (`BinaryMinHeap` in `src/lib/cs/pathfinding/engine.ts`) yielding $O((V+E)\log V)$ priority updates rather than $O(V^2)$ open-set scans.
  - **Optimal Cache (`MIN`) Lookahead & Fast Baseline**: Computes `nextUse` indices in a single $O(m)$ linear scan with binary-search next-use lookups instead of per-step `Map` cloning, and sets `collectSnapshots = false` for Belady `capacity - 1` / Optimal baselines to avoid duplicate frame array allocations.
  - **Bounded Trace Generation**: `MAX_TRACE_FRAMES = 500` caps trace slices across all 6 engines (`pushLazyBoundedFrame`) without quadratic cloning while keeping final complexity counters exact.
- **UI Render & Bundle Optimization**:
  - **Catalog / Engine Separation**: Home (`/`), `/challenges`, and `/progress` import lightweight static metadata (`LAB_CATALOG`) rather than bundling all 6 simulation engines.
  - **Dynamic Visualizer Code-Splitting**: [`LabVisualRouter.tsx`](src/components/simulation/visuals/LabVisualRouter.tsx) lazy-loads every lab visualizer via `next/dynamic`, while `LabWorkspaceShell` computes differential deltas lazily when Stage 3 (`Understand`) opens.
  - **Zero Frame-Tick Shell Re-Renders**: `usePlaybackController` advances `stepIndex` in $O(1)$ per tick while [`MentorContext.tsx`](src/components/ai/MentorContext.tsx) keeps `isOpen` isolated from `useMentor()` consumers and syncs `stepIndex` via mutable refs so playback ticks never re-render the workspace shell or Navbar.
  - **Memoized Heavy Layers**: [`LineChart.tsx`](src/components/simulation/LineChart.tsx) isolates static SVG geometry in `React.memo(ChartStaticLayers)` with $O(\log n)$ binary-search cursor hover snapping; `PathGridCell`, `ExecutionTraceTable` rows, and all 6 lab visualizers are wrapped in `React.memo`; [`geminiClient.ts`](src/lib/ai/geminiClient.ts) caches up to 4 `GoogleGenAI` client instances; [`progressStore.ts`](src/lib/storage/progressStore.ts) registers one shared `window.storage` listener across all subscribed components.

---

## Accessibility (`WCAG 2.1 AA`) & Midnight Workbench UI

- **Automated Zero-Violation WCAG 2.1 AA**: Audited across **every route** (`/`, `/labs/*`, `/compare`, `/challenges`, `/assignments`, `/progress`), **active Stage 1 Hypothesis Shield**, **stepped Cache Matrix**, and **open Mentor Dialog** on both `1280 × 800` desktop and `375 × 812` mobile viewports (`0` horizontal overflow, `0` Axe violations).
- **Color Polarity & Non-Text Contrast**:
  - Dual-ring keyboard focus indicator (`#f8fafc` outer at **`19.28:1`** + `#020617` inner vs. `#22d3ee` at **`11.16:1`**) layered inside Tailwind `@layer components` ([`globals.css`](src/app/globals.css)).
  - Card borders, SVG gridlines, axis ticks, ring tracks, sorting bars, and dashed grid baselines tuned to `#64748b` / `#94a3b8` (`3.28:1–4.14:1` non-text contrast against `#070b14` / `#090f1d`), paired with explicit non-color state symbols (`✓`, `↻`, `+`, `●`, `HIT`/`MISS`), while visualizers snap state highlights cleanly without mid-transition contrast dips.
- **Keyboard Operability & Screen Reader Semantics**:
  - **Playback Shortcuts & Focus Retention**: `Space` (`Play/Pause`), `[` / `]` (`Step Back/Forward`), and `R` (`Reset`) active outside editable fields; sliders & `#timeline-scrubber` expose rich `aria-valuetext` + `aria-describedby` descriptions; `aria-disabled` preserves keyboard focus on boundary buttons and exhausted hints while stage transitions move focus predictably (`#panel-experiment`, `#panel-understand`).
  - **Structured Navigation & Focus Containment**: WAI-ARIA `tablist` navigation (`ArrowLeft`/`ArrowRight`/`Home`/`End` on `StageStepper`), roving `tabIndex` + arrow-key traversal inside `PathfindingVisual`'s `role="grid"`, keyboard-focusable `tabIndex={0} role="region"` wrappers on all scrollable tables/SVG viewports, `inert` background locking + `trapContainerFocus` focus restore on dialogs/drawers, `prefers-reduced-motion` integration, and toggleable **Accessible Text Trace** tables across all 6 visualizers.

---

## Repository File Inventory

```text
TraceLab/
├── .github/workflows/ci.yml              # CI pipeline (audit, Prettier, ESLint, TS, Vitest coverage, build, Playwright + Axe)
├── .env.example                          # Documented server-only / proxy environment placeholders
├── .gitignore, .prettierrc, eslint.config.mjs, next.config.ts, playwright.config.ts, vitest.config.ts
├── Dockerfile                            # Multi-stage non-root Node.js 22 Alpine production container
├── package.json & package-lock.json      # Locked dependency graph & verification scripts
├── README.md                             # Project overview, pedagogy, security, efficiency, testing & setup guide
│
├── docs/
│   ├── ARCHITECTURE.md                   # Layered architecture, pipeline boundaries & scope notes
│   ├── CS_MODEL_ASSUMPTIONS.md           # Input bounds, Mulberry32 determinism, tie-breakers & Belady detection
│   ├── diagrams/                         # architecture.svg, pedagogy-loop.svg, ai-grounding.svg, assignment-flow.svg
│   └── screenshots/                      # library.png, recursion-tree.png, cache-belady.png, compare.png, teacher-studio.png
│
├── scripts/
│   ├── run-standalone.mjs                # Portable cross-platform Next.js standalone runner for CI & Playwright
│   └── capture-screenshots.mjs           # Automated Playwright Chromium screenshot generator
│
└── src/
    ├── proxy.ts                          # Dynamic CSPRNG CSP nonces, strict HTTPS HSTS/upgrade-insecure-requests
    ├── types/lab.ts                      # Core typed contracts for parameters, traces, stages, assignments & progress
    ├── app/
    │   ├── layout.tsx, globals.css       # SSR nonce hook, Google fonts, Midnight Workbench styles & focus tokens
    │   ├── error.tsx, not-found.tsx      # Resilient route error boundary & accessible 404 page
    │   ├── page.tsx                      # / — Concept Library (catalog-decoupled SSR shell)
    │   ├── labs/[slug]/page.tsx          # /labs/[slug] — Dynamic 5-stage laboratory workbench
    │   ├── compare/page.tsx              # /compare — Config A vs. Config B comparator
    │   ├── challenges/page.tsx           # /challenges — CS Challenge Hub
    │   ├── assignments/page.tsx          # /assignments — Teacher Assignment Studio
    │   ├── progress/page.tsx             # /progress — Mastery dashboard & JSON export
    │   └── api/
    │       ├── health/route.ts           # GET /api/health (zero-leak metadata probe)
    │       └── mentor/route.ts           # POST /api/mentor entrypoint
    │
    ├── components/
    │   ├── ai/                           # MentorContext.tsx (ref-synced step index), MentorDrawer.tsx
    │   ├── assignments/                  # TeacherStudioClient.tsx, AssignmentBuilderForm.tsx, AssignmentLibraryList.tsx
    │   ├── comparison/                   # ComparisonViewClient.tsx (dual parameters, overlay LineChart, delta table)
    │   ├── dashboard/                    # ConceptLibraryClient.tsx, ConceptThumbnail.tsx
    │   ├── layout/                       # AppShell.tsx, Navbar.tsx (inert mobile drawer + Escape focus restore)
    │   ├── learning/                     # LabWorkspaceShell.tsx (Hypothesis Shield), StageStepper.tsx, PredictionPanel.tsx,
    │   │                                 # GuidedStepsPanel.tsx, UnderstandPanel.tsx, QuizAndChallengePanel.tsx,
    │   │                                 # ChallengesHubClient.tsx, ProgressDashboardClient.tsx
    │   └── simulation/                   # SimulationViewport.tsx, ParameterControl.tsx, PlaybackControls.tsx, LineChart.tsx
    │       └── visuals/                  # LabVisualRouter.tsx (next/dynamic) + 6 memoized CS SVG/grid visualizers
    │
    ├── hooks/                            # useLabProgress.ts, usePlaybackController.ts, usePrefersReducedMotion.ts
    ├── lib/
    │   ├── ai/                           # schema.ts, mentorHandler.ts, promptGuard.ts, geminiClient.ts, deterministicFallback.ts
    │   ├── assignments/codec.ts          # Base64URL assignment encode/decode (`tryEncodeAssignmentToken`) + Zod validation
    │   ├── cs/                           # shared.ts + 6 self-contained modules (sorting, searching, pathfinding, recursion-dp, trees, cache)
    │   ├── labs/                         # catalog.ts (lightweight UI catalog) & registry.ts (contravariance-safe registry)
    │   ├── learning/explainDelta.ts      # Per-lab causal metric & mechanism diff generator covering all inputs
    │   ├── security/                     # headers.ts (CSP/HSTS policy) & rateLimit.ts (LRU limiter + proxy/origin checks)
    │   ├── storage/progressStore.ts      # Singleton storage listener & Zod-validated tracelab_progress_v1 persistence
    │   └── utils/                        # browserActions.ts, focusTrap.ts, sanitize.ts
    │
    └── tests/
        ├── setup.ts                      # Vitest + Testing Library jest-dom setup & jsdom Polyfills
        ├── api/mentor.test.ts            # API contract, Hypothesis Shield, security & fallback tests
        ├── unit/core/                    # Core suites: rateLimit, promptGuard, geminiClient, codec, progressStore, registry, delta, focusTrap
        ├── unit/cs/                      # 6 engine suites: Sorting, Searching, Pathfinding, Recursion/DP, Trees, Cache/Belady
        ├── unit/ui/                      # RTL suites: routes, components, hooks/shortcuts/interactions, all 6 visualizers
        └── e2e/                          # tracelab.spec.ts & accessibility.spec.ts (Desktop 1280×800 & Mobile 375×812)
```

---

## Local Setup, Environment Configuration & Docker

### Environment Variables ([`.env.example`](.env.example))

All environment keys are **optional** — TraceLab runs cleanly out of the box with zero secrets via deterministic engine-grounded English & Hindi explanations:

| Variable                  | Scope       | Default                  | Purpose                                                                                                                           |
| :------------------------ | :---------- | :----------------------- | :-------------------------------------------------------------------------------------------------------------------------------- |
| `GEMINI_API_KEY`          | Server-only | _(blank)_                | Optional Google Gemini API key; when unset, `/api/mentor` uses [`deterministicFallback.ts`](src/lib/ai/deterministicFallback.ts). |
| `GEMINI_MODEL`            | Server-only | `gemini-2.5-flash`       | Gemini model ID passed to `@google/genai`.                                                                                        |
| `TRUST_PROXY`             | Server-only | `false`                  | Keep `false` locally; set `true` behind Vercel, Nginx, or Cloudflare to trust proxy headers.                                      |
| `TRUSTED_PROXY_IP_HEADER` | Server-only | `x-vercel-forwarded-for` | Allowlisted header (`x-vercel-forwarded-for`, `x-real-ip`, `cf-connecting-ip`, `x-forwarded-for`).                                |
| `TRUSTED_PROXY_HOPS`      | Server-only | `1`                      | Right-to-left proxy hop index when parsing `x-forwarded-for`.                                                                     |

### Run Locally (Node.js `22.x`)

```powershell
# 1. Install locked dependencies & audit packages
npm ci --ignore-scripts
npm audit --audit-level=high

# 2. Optional: copy env template
Copy-Item .env.example .env.local

# 3. Run development server (http://localhost:3000)
npm run dev

# 4. Or build & run production standalone server locally
npm run build
node scripts/run-standalone.mjs
```

### Portable Docker Container ([`Dockerfile`](Dockerfile))

```bash
docker build -t tracelab .
docker run --rm -p 3000:3000 --name tracelab-app tracelab
```

The multi-stage Alpine `Dockerfile` compiles the standalone bundle using `npm ci --ignore-scripts` with `NEXT_TELEMETRY_DISABLED=1`, configures a container `HEALTHCHECK` against `/api/health`, and runs under the non-root `nextjs` user (`UID 1001`) on port `3000`.

---

## CI Quality Gate & Verification Results

Every check listed below matches the automated pipeline configured in [`.github/workflows/ci.yml`](.github/workflows/ci.yml):

```bash
npm audit --audit-level=high
npm run format:check   # prettier --check .
npm run lint           # eslint . --max-warnings=0
npm run typecheck      # tsc --noEmit
npm run test:coverage  # vitest run --coverage (V8 thresholds enforced)
npm run build          # next build (16.5.1 Turbopack standalone)
npm run test:e2e       # playwright test (desktop 1280x800 + mobile 375x812 + Axe WCAG 2.1 AA)
```

| Gate                           | Scope & Enforcement                                                                                                                                | Verified Outcome                                                                                       |
| :----------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------- |
| **Dependency Security**        | `npm audit --audit-level=high` across dependency tree                                                                                              | **`0` vulnerabilities**                                                                                |
| **Formatting & Style**         | `prettier --check .` + `eslint . --max-warnings=0` (`consistent-type-imports`, `no-non-null-assertion`, `eqeqeq`, `no-console`)                    | **Passed (`0` errors, `0` warnings)**                                                                  |
| **Type Safety**                | `tsc --noEmit` (`strict: true`)                                                                                                                    | **Passed (`0` type errors)**                                                                           |
| **Unit, API, Hook & UI Suite** | `16` Vitest suites in `jsdom` + `@vitest/coverage-v8` enforced thresholds (`lines >= 95`, `functions >= 94`, `statements >= 94`, `branches >= 83`) | **`62 / 62` tests passed** (**96.35% Lines · 94.95% Statements · 95.21% Functions · 83.74% Branches**) |
| **Production Build**           | `next build` (`output: "standalone"`)                                                                                                              | **`9` routes + Proxy middleware compiled clean** (`25` modular `.next/static/chunks`)                  |
| **Playwright E2E + Axe WCAG**  | `desktop-chromium` (`1280×800`) + `mobile-chromium` (`375×812`) against live standalone server                                                     | **`34 / 34` passed (`0` skipped, `0` flaky, `0` console/CSP errors, `0` Axe WCAG 2.1 AA violations)**  |

> **Test-Scope Transparency Note:** Unit tests for [`geminiClient.ts`](src/lib/ai/geminiClient.ts) and [`mentorHandler.ts`](src/lib/ai/mentorHandler.ts) verify request validation, timeout aborts, prompt sanitization, and deterministic EN/HI fallbacks via injected `runGemini` stubs, while Playwright specs exercise the live standalone production server across real Chromium viewports and live HTTP CSP/header inspection. Live external calls to `gemini-2.5-flash` occur only when a server-side `GEMINI_API_KEY` is configured.
