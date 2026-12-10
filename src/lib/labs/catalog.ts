import type { CsSubjectArea, CsTopic, DifficultyLevel, LabSlug } from "@/types/lab";

export interface LabCatalogEntry {
  slug: LabSlug;
  title: string;
  shortTitle: string;
  subtitle: string;
  topic: CsTopic;
  subjectArea: CsSubjectArea;
  difficulty: DifficultyLevel;
  estimatedMinutes: number;
  keyFormulaOrInvariant: string;
  tags: string[];
  guidedStepCount: number;
  challenge: {
    id: string;
    title: string;
    goal: string;
  };
}

/**
 * Lightweight UI metadata catalog decoupled from heavy deterministic CS execution engines.
 * Used on Library, Challenges Hub, and Progress Dashboard so initial routes stay fast and lean.
 */
export const LAB_CATALOG: readonly LabCatalogEntry[] = [
  {
    slug: "sorting",
    title: "Sorting Algorithms & Complexity",
    shortTitle: "Sorting",
    subtitle:
      "Watch how input order, adaptiveness, and pivot rules reshape comparisons and writes.",
    topic: "Algorithms & Complexity",
    subjectArea: "Algorithms",
    difficulty: "Beginner",
    estimatedMinutes: 10,
    keyFormulaOrInvariant: "Best O(n) vs. Average O(n log n) vs. Worst O(n²)",
    tags: ["Sorting", "Big-O", "Pivot", "Adaptive"],
    guidedStepCount: 3,
    challenge: {
      id: "sort-challenge-1",
      title: "Beat the Quadratic Ceiling on Reversed Data",
      goal: "Sort a Reverse Sorted array of at least 14 items using 55 or fewer comparisons.",
    },
  },
  {
    slug: "searching",
    title: "Search Strategies & Distribution Effects",
    shortTitle: "Search",
    subtitle: "Contrast Linear, Binary, and Interpolation Search across uniform and skewed data.",
    topic: "Algorithms & Complexity",
    subjectArea: "Algorithms",
    difficulty: "Beginner",
    estimatedMinutes: 8,
    keyFormulaOrInvariant: "Binary O(log n) vs. Interpolation O(log log n) / O(n)",
    tags: ["Binary Search", "Interpolation", "Skewness"],
    guidedStepCount: 3,
    challenge: {
      id: "search-challenge-1",
      title: "Logarithmic Guarantee Under Extreme Skew",
      goal: "Find the Near Middle Element key in a 29-item Exponentially Skewed array in at most 5 probes.",
    },
  },
  {
    slug: "pathfinding",
    title: "Graph Search & Shortest Pathfinding",
    shortTitle: "Pathfinding",
    subtitle: "Explore BFS, DFS, Dijkstra, and A* on weighted grids and interactive obstacles.",
    topic: "Graphs & Dynamic Programming",
    subjectArea: "Algorithms",
    difficulty: "Intermediate",
    estimatedMinutes: 12,
    keyFormulaOrInvariant: "f(n) = g(n) + w · h(n) (Admissible when w ≤ 1)",
    tags: ["BFS", "Dijkstra", "A*", "Graphs", "Heuristic"],
    guidedStepCount: 3,
    challenge: {
      id: "path-challenge-1",
      title: "Optimal Cost with Minimal Exploration",
      goal: "Solve the Weighted Mud Shortcut (4-directional, no diagonals) with True Weighted Cost ≤ 18 while expanding ≤ 36 nodes.",
    },
  },
  {
    slug: "recursion-dp",
    title: "Recursion Trees & Dynamic Programming",
    shortTitle: "Recursion & DP",
    subtitle: "Watch exponential recursion collapse into linear memoized & tabulated DAGs.",
    topic: "Graphs & Dynamic Programming",
    subjectArea: "Theory & DP",
    difficulty: "Advanced",
    estimatedMinutes: 12,
    keyFormulaOrInvariant: "Naive O(2ⁿ) → Memoized / Tabulated O(n)",
    tags: ["Recursion", "Memoization", "Tabulation", "Call Stack"],
    guidedStepCount: 3,
    challenge: {
      id: "dp-challenge-1",
      title: "Tame the 3-Way Staircase Blowup",
      goal: "Compute Staircase Ways for n = 7 using 10 or fewer evaluations and zero recursion stack growth (Peak Stack Depth = 1).",
    },
  },
  {
    slug: "trees",
    title: "Binary Search Trees & AVL Rotations",
    shortTitle: "BST & AVL",
    subtitle: "See sorted insertions skew a BST to O(n) and watch AVL rotations restore balance.",
    topic: "Data Structures & Systems",
    subjectArea: "Data Structures",
    difficulty: "Intermediate",
    estimatedMinutes: 11,
    keyFormulaOrInvariant: "|height(L) - height(R)| ≤ 1 ⇒ Height = O(log n)",
    tags: ["BST", "AVL", "Rotations", "Trees"],
    guidedStepCount: 3,
    challenge: {
      id: "tree-challenge-1",
      title: "Tame Worst-Case Sorted Insertions",
      goal: "Insert at least 12 Ascending Sorted keys while keeping Final Tree Height ≤ 4.",
    },
  },
  {
    slug: "cache",
    title: "CPU Cache & Page Replacement",
    shortTitle: "Cache & Paging",
    subtitle:
      "Experiment with FIFO, LRU, LFU, and Optimal policies — and witness Belady's Anomaly.",
    topic: "Data Structures & Systems",
    subjectArea: "Computer Systems",
    difficulty: "Advanced",
    estimatedMinutes: 10,
    keyFormulaOrInvariant:
      "Hit Rate = Hits / Total References (Stack policies prevent Belady's Anomaly)",
    tags: ["Cache", "LRU", "FIFO", "Belady's Anomaly", "OS"],
    guidedStepCount: 3,
    challenge: {
      id: "cache-challenge-1",
      title: "Prove Belady's Anomaly Live",
      goal: "Configure FIFO on the Belady Anomaly Sequence so the simulator detects Belady's Anomaly (more faults than k-1 frames).",
    },
  },
];

export const LAB_CATALOG_BY_SLUG: Record<LabSlug, LabCatalogEntry> = Object.fromEntries(
  LAB_CATALOG.map((entry) => [entry.slug, entry]),
) as Record<LabSlug, LabCatalogEntry>;
