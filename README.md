# TraceLab — Interactive Computer Science Virtual Laboratory

> **"Stop Memorizing Big-O. Trace It, Break It, Understand Why."**

**TraceLab** turns abstract Computer Science textbooks and lecture formulas into guided, deterministic virtual experiments. Students predict behavior before running code, tweak real algorithmic inputs (skewed distributions, pivot strategies, weighted obstacles, AVL rotations, cache replacement policies, and DP tables), scrub step-by-step execution traces, inspect live charts, and receive causal explanations of _why_ performance changed.

![TraceLab Concept Library](docs/screenshots/library.png)

---

## Why TraceLab vs. Passive Animations

- **Active Hypothesis Before Execution**: Every lab opens on a **Predict** stage backed by a live **Hypothesis Shield** that hides final outcome metrics, trace playback, and complexity charts until learners submit an expectation or enter Stage 2, breaking passive "watch-and-forget" video habits.
- **Pure-TypeScript Deterministic Engines**: All 6 CS simulations run identical pure-TS step-trace generators on both the client (`O(1)` playback stepping) and the server (`POST /api/mentor` verification), guaranteeing zero discrepancy between rendered metrics and mentor explanations.
- **Zero-Login Classroom Workflows**: Teachers lock selected variables, customize guided instructions/checks, and share compact URL tokens (`/labs/<slug>?assignment=...`) with offline JSON receipts and side-by-side Config A vs. B sharing (`/compare`).
- **Accessible by Default**: Full keyboard control (`Space`, `[`, `]`, `R`, WAI-ARIA `tablist` navigation, roving arrow-key pathfinding grid), `inert` focus-trapped drawers, `prefers-reduced-motion` support, high-contrast colorblind-safe palettes, and toggleable Accessible Text Trace tables across every visualizer.

---

## Core Platform Views & Live Visualizers

![TraceLab System Architecture](docs/diagrams/architecture.svg)

| Capability             | Route                | Live Screenshot / Highlight                                                                                              |
| ---------------------- | -------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| **Concept Library**    | `/`                  | Filter 6 CS labs across 3 Topics, 4 Subject Areas, and 3 Difficulty levels with mastery progress                         |
| **Sorting Lab**        | `/labs/sorting`      | Bar visualizer + array-write counters + Quick Sort Lomuto vs. Median-of-Three pivot rescue                               |
| **Searching Lab**      | `/labs/searching`    | Search tape + custom sorted arrays + Interpolation Search `O(log log n)` vs. skewed `O(n)` collapse                      |
| **Graph Pathfinding**  | `/labs/pathfinding`  | Keyboard & mouse interactive grid walls + 5× mud weights + live min-heap Frontier Queue (`BFS`, `DFS`, `Dijkstra`, `A*`) |
| **Recursion & DP**     | `/labs/recursion-dp` | Scaled SVG Call Tree / DAG with `MEMO HIT` pruning + 2D Dynamic Programming Lattice Table                                |
| **BST & AVL Trees**    | `/labs/trees`        | Custom search target + balanced tree auto-layout + `BF` balance factors & live rotation callouts                         |
| **CPU Cache & Paging** | `/labs/cache`        | Page Reference Stream + Frame Matrix + FIFO **Belady's Anomaly** detector vs. LRU/LFU/Optimal                            |
| **Config A vs B**      | `/compare`           | Synchronized chart overlay + automatic causal complexity delta table                                                     |
| **Teacher Studio**     | `/assignments`       | Variable locks, guided step authoring, custom MCQ checks, and Base64URL share links                                      |

### Live Simulation & Classroom Screenshots

**Recursion Call Tree (`top-down-memo` pruning) & 2D DP Lattice Table (`/labs/recursion-dp`)**

![Recursion Call Tree and 2D DP Table](docs/screenshots/recursion-tree.png)

**CPU Cache Page Replacement Matrix Triggering Belady's Anomaly (`/labs/cache`)**

![CPU Cache Belady Anomaly Matrix](docs/screenshots/cache-belady.png)

**Side-by-Side Variable Comparator (`/compare`) & Teacher Assignment Studio (`/assignments`)**

| Side-by-Side Variable Comparator                                  | Teacher Assignment Studio                                         |
| ----------------------------------------------------------------- | ----------------------------------------------------------------- |
| ![Side-by-Side Variable Comparator](docs/screenshots/compare.png) | ![Teacher Assignment Studio](docs/screenshots/teacher-studio.png) |

---

## Six Deterministic CS Laboratories

| #      | Laboratory                                       | Topic                        | Difficulty   | Core Misconception Addressed                                                                                                          |
| ------ | ------------------------------------------------ | ---------------------------- | ------------ | ------------------------------------------------------------------------------------------------------------------------------------- |
| **01** | **Sorting Algorithms** (`src/lib/cs/sorting`)    | Algorithms & Complexity      | Beginner     | Insertion Sort runs $O(n)$ on nearly-sorted data while Lomuto Quick Sort degrades to $O(n^2)$ unless rescued by Median-of-Three.      |
| **02** | **Search Strategies** (`src/lib/cs/searching`)   | Algorithms & Complexity      | Beginner     | Binary Search stays strictly $O(\log n)$ on skewed inputs while Interpolation Search degrades toward $O(n)$.                          |
| **03** | **Graph Pathfinding** (`src/lib/cs/pathfinding`) | Graphs & Dynamic Programming | Intermediate | BFS ignores weighted terrain (5× mud), Dijkstra explores radially, and admissible A* (`w <= 1`) prunes wasted expansions.             |
| **04** | **Recursion & DP** (`src/lib/cs/recursion-dp`)   | Graphs & Dynamic Programming | Advanced     | Naive $O(2^n)$ overlapping calls collapse into linear DAG work via Top-Down Memoization and Bottom-Up Tabulation ($O(1)$ call depth). |
| **05** | **BST & AVL Trees** (`src/lib/cs/trees`)         | Data Structures & Systems    | Intermediate | Sorted insertions skew an unbalanced BST to height $n$ while local `LL/RR/LR/RL` AVL rotations preserve $O(\log n)$.                  |
| **06** | **CPU Cache & Paging** (`src/lib/cs/cache`)      | Data Structures & Systems    | Advanced     | Proving **Belady's Anomaly** (FIFO causes more faults at 4 frames than 3 frames) vs. stack-safe LRU and Optimal (`MIN`).              |

---

## Architecture, Security & Efficiency Highlights

- **Typed Simulation Registry (`src/lib/labs/registry.ts`)**: `createLabDefinition<TParams>` binds strict Zod parameter schemas (`validateParams`) and pure simulation runners (`runSimulation`) with zero unsafe double-casts.
- **Cryptographic Per-Request CSP (`src/proxy.ts` & `next.config.ts`)**: Generates a fresh cryptographic Base64 nonce per page render (`script-src 'self' 'nonce-...' 'strict-dynamic'`, `style-src 'self' 'nonce-...'`, zero `'unsafe-inline'`) plus API fallback `default-src 'none'`, `X-Frame-Options: DENY`, conditional `HSTS`, `COOP`, `CORP`, `nosniff`, `Referrer-Policy`, and `Permissions-Policy`.
- **Hardened AI Mentor API (`POST /api/mentor`)**: Enforces `Origin`/`Sec-Fetch-*` CSRF parity (403), exact `application/json` media type (415), isolated LRU rate limiting before parsing (429), streamed 8 KB byte limit (413), strict server-side `validateParams` range checks (400), NFKC prompt-injection defense, XML delimiter escaping, cached Gemini client with 12s abort timeout, and bilingual EN/HI deterministic fallback.
- **Optimized Playback & Data Structures**: Uses a custom `BinaryMinHeap` (`O((V + E) log V)`) in Dijkstra/A*, single backward `O(m)` `nextUse` precomputation in cache paging, static-vs-cursor binary-search `LineChart`, `React.memo` on all 6 dynamically split visualizers + pathfinding grid cells, singleton `storage` listener in `progressStore.ts`, lightweight `LAB_CATALOG` separation, and ref-backed `stepIndex` tracking in `MentorContext` so stepping frames never re-renders the shell.

---

## Local Setup & Verification Suite

```powershell
# 1. Install dependencies & verify zero known vulnerabilities
npm ci
npm audit

# 2. Optional: configure server-only Gemini key or TRUST_PROXY flags
Copy-Item .env.example .env.local

# 3. Static checks (formatting, ESLint, TypeScript)
npm run format:check
npm run lint
npm run typecheck

# 4. Unit, engine, API, hook & React Testing Library tests with V8 coverage thresholds
npm run test:coverage

# 5. Production standalone build & Playwright + Axe-core WCAG 2.1 AA E2E verification
npm run build
npm run test:e2e

# 6. Optional: start local development server at http://localhost:3000
npm run dev
```

---

## Additional Documentation

- [System Architecture, Diagrams & Security Pipeline](docs/ARCHITECTURE.md)
- [CS Algorithmic Models & Tie-Breaking Assumptions](docs/CS_MODEL_ASSUMPTIONS.md)
