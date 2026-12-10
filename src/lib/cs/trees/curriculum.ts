import type { LabCurriculum, LabPreset, TypedLabDefinition } from "@/types/lab";
import { runTreesSimulation } from "./engine";
import {
  TREES_DEFAULTS,
  TREES_PARAMETER_SPECS,
  treesParamsSchema,
  type TreesParams,
} from "./schema";

export const TREES_PRESETS: LabPreset[] = [
  {
    id: "bst-sorted-collapse",
    label: "Degenerate BST (Sorted Input)",
    description: "Inserting sorted keys into a plain BST builds a skewed O(n) chain of height 9.",
    params: {
      ...TREES_DEFAULTS,
      mode: "unbalanced-bst",
      workload: "ascending-sorted",
      size: 9,
      searchMode: "last-inserted",
    },
  },
  {
    id: "avl-sorted-rotations",
    label: "AVL Rescues Sorted Input",
    description: "Same ascending keys, automatically compacted to height 4 via RR left-rotations.",
    params: {
      ...TREES_DEFAULTS,
      mode: "avl-balanced",
      workload: "ascending-sorted",
      size: 9,
      searchMode: "last-inserted",
    },
  },
  {
    id: "avl-double-rotations",
    label: "AVL Zig-Zag Double Rotations",
    description: "Triggers LR and RL double rotations to restore |bf| ≤ 1 balance invariants.",
    params: {
      ...TREES_DEFAULTS,
      mode: "avl-balanced",
      workload: "zigzag-rotations",
      size: 9,
      searchMode: "missing",
    },
  },
];

export const TREES_CURRICULUM: LabCurriculum = {
  goal: "Discover why Binary Search Trees are NOT automatically O(log n) — and how AVL balance factors and LL/RR/LR/RL rotations keep tree height logarithmic.",
  misconceptions: [
    "Students memorize 'BST search is O(log n)' and forget worst-case sorted input degrades height to O(n).",
    "Students assume AVL rebalancing rebuilds the whole tree; each imbalance heals with just 1 or 2 local O(1) pointer rotations.",
  ],
  invariants: [
    "BST invariant: every left descendant < node.value < every right descendant.",
    "AVL invariant: balance factor bf = height(left) - height(right) stays in {-1, 0, +1} at every node.",
  ],
  realWorldApplication:
    "In-memory ordered maps/sets (std::map, kernel red-black/AVL trees, spatial indexes) enforce self-balancing rotations to prevent worst-case query latency spikes.",
  guidedSteps: [
    {
      id: "tree-step-1",
      title: "Skew an Unbalanced BST",
      instruction: "Select Unbalanced BST + Ascending Sorted (n = 9) and run to completion.",
      observationPrompt:
        "Notice the tree turns into a diagonal line of height 9 (ideal balanced height is 4).",
    },
    {
      id: "tree-step-2",
      title: "Enable AVL Self-Balancing",
      instruction:
        "Switch Tree Balancing Mode to Self-Balancing AVL Tree on the exact same ascending keys.",
      observationPrompt:
        "Watch RR Left-Rotations re-center the root and drop Final Tree Height from 9 down to 4!",
    },
    {
      id: "tree-step-3",
      title: "Trigger Double Rotations (LR / RL)",
      instruction:
        "Switch Insertion Sequence to Zig-Zag Double Rotations and step through the insertions.",
      observationPrompt:
        "Inspect the rotation badges when an inner child triggers a 2-step rotation.",
    },
  ],
  explorationQuestions: [
    {
      id: "tree-q-1",
      question:
        "Why does an AVL tree still require only O(1) rotations per insertion even with 1,000,000 nodes?",
      hint: "Once a local subtree rotates back to its original height before insertion, do ancestor balance factors change?",
      modelAnswer:
        "Rotating at the lowest unbalanced ancestor restores that subtree's exact pre-insert height, so all higher ancestors immediately return to balance — at most one single or double rotation per insert!",
    },
    {
      id: "tree-q-2",
      question:
        "How many comparisons did the Post-Build Lookup save between Unbalanced BST vs. AVL on 9 sorted keys?",
      hint: "Compare the Key Comparisons metric on Preset 1 vs Preset 2.",
      modelAnswer:
        "Even for n=9, lookup comparison paths drop sharply from linear depth down to ≤ 4 comparisons, and at n=1,000 that difference is 1,000 vs ~10!",
    },
  ],
  prediction: {
    prompt:
      "After inserting all keys in your chosen configuration, what will the Final Tree Height be?",
    options: [
      { id: "balanced", label: "Balanced: height ≤ 5 (near logarithmic ⌊log₂ n⌋ + 1)" },
      { id: "moderate", label: "Moderately skewed: height 6 to 7" },
      { id: "degenerate", label: "Severely skewed: height ≥ 8 (linear chain)" },
    ],
    evaluateActual: (trace) => {
      const h = Number(trace.summaryMetrics.find((m) => m.key === "treeHeight")?.value ?? 0);
      const bucket = h <= 5 ? "balanced" : h <= 7 ? "moderate" : "degenerate";
      return {
        correctOptionId: bucket,
        explanation: `Final tree height reached ${h} (${trace.finalOutcomeSummary}).`,
      };
    },
  },
  quiz: [
    {
      id: "tree-quiz-1",
      question: "What causes a plain Binary Search Tree to degrade to O(n) search time?",
      options: [
        "Inserting values in strictly ascending or descending sorted order",
        "Inserting random numbers",
        "Balancing factors staying between -1 and +1",
        "Having an even number of nodes",
      ],
      correctIndex: 0,
      hints: [
        "Think about where every newly larger key goes in [10, 20, 30, 40...].",
        "Each new node attaches to the right child of the previous node with empty left subtrees.",
        "That creates a linear chain of height n, so searching takes O(n) comparisons.",
      ],
      explanation:
        "Sorted insertions create a degenerate single-branch chain of height n unless rotations rebalance it.",
    },
    {
      id: "tree-quiz-2",
      question: "What invariant does an AVL tree enforce at every node?",
      options: [
        "Every node has either 0 or 2 children",
        "Left and right subtree heights differ by at most 1 (|bf| ≤ 1)",
        "Root value equals median of all keys",
        "All leaves are at identical depth",
      ],
      correctIndex: 1,
      hints: [
        "Look at the bf = height(left) - height(right) badge on each node.",
        "Whenever |bf| reaches 2, an LL/RR/LR/RL rotation triggers immediately.",
        "AVL enforces |height(left) - height(right)| ≤ 1 everywhere.",
      ],
      explanation:
        "AVL guarantees |bf| ≤ 1 everywhere, bounding height strictly to O(log n) ≈ 1.44 log₂(n).",
    },
    {
      id: "tree-quiz-3",
      question:
        "When an imbalance occurs because a key was inserted into the RIGHT subtree of a node's LEFT child, which fix restores balance?",
      options: [
        "Single Left Rotation (RR)",
        "Left-Right (LR) Double Rotation",
        "Delete the root",
        "Ignore unless bf > 3",
      ],
      correctIndex: 1,
      hints: [
        "Left-then-Right zig-zag cannot be straightened by a single rotation at the root.",
        "First rotate the left child left, turning it into an outer LL line.",
        "Then rotate the unbalanced ancestor right — an LR Double Rotation.",
      ],
      explanation:
        "An inner Left-Right zig-zag requires a Left-Right (LR) double rotation to lift the middle value.",
    },
  ],
  challenge: {
    id: "tree-challenge-1",
    title: "Tame Worst-Case Sorted Insertions",
    goal: "Insert at least 12 Ascending Sorted keys while keeping Final Tree Height ≤ 4.",
    hints: [
      "Unbalanced BST on 12 ascending keys produces height 12.",
      "An AVL tree keeps height logarithmic via automatic RR rotations.",
      "Select Self-Balancing AVL Tree, Ascending Sorted workload, and Keys Count ≥ 12.",
    ],
    evaluate: (trace) => {
      const n = Number(trace.params.size ?? 0);
      const workload = String(trace.params.workload ?? "");
      const h = Number(trace.summaryMetrics.find((m) => m.key === "treeHeight")?.value ?? 99);
      const passed = workload === "ascending-sorted" && n >= 12 && h <= 4;
      return {
        passed,
        metricObserved: `height=${h} (n=${n}, ${workload})`,
        feedback: passed
          ? `Challenge solved! AVL balanced ${n} sorted keys into height ${h} (≤ 4).`
          : `Need Ascending Sorted with n ≥ 12 and Final Tree Height ≤ 4 (currently height=${h}, n=${n}, ${workload}).`,
      };
    },
  },
};

export const TREES_LAB: TypedLabDefinition<TreesParams> = {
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
  schema: treesParamsSchema,
  parameters: TREES_PARAMETER_SPECS,
  defaultParams: TREES_DEFAULTS,
  presets: TREES_PRESETS,
  runSimulation: (p) => runTreesSimulation(p),
  curriculum: TREES_CURRICULUM,
};
