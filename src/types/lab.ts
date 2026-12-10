import type { z } from "zod";

export const LAB_SLUGS = [
  "sorting",
  "searching",
  "pathfinding",
  "recursion-dp",
  "trees",
  "cache",
] as const;

export type LabSlug = (typeof LAB_SLUGS)[number];

export const CS_TOPICS = [
  "Algorithms & Complexity",
  "Graphs & Dynamic Programming",
  "Data Structures & Systems",
] as const;

export type CsTopic = (typeof CS_TOPICS)[number];

export const CS_SUBJECT_AREAS = [
  "Algorithms",
  "Data Structures",
  "Theory & DP",
  "Computer Systems",
] as const;

export type CsSubjectArea = (typeof CS_SUBJECT_AREAS)[number];

export type DifficultyLevel = "Beginner" | "Intermediate" | "Advanced";

export const LAB_STAGES = ["predict", "experiment", "understand", "check", "challenge"] as const;

export type LabStage = (typeof LAB_STAGES)[number];

export type UserRole = "student" | "teacher" | "self-learner";

export interface ParameterVisibilityRule {
  key: string;
  equals?: string;
  notEquals?: string;
}

export interface SelectOption {
  value: string;
  label: string;
  hint?: string;
}

export interface SelectParameterSpec {
  kind: "select";
  key: string;
  label: string;
  description: string;
  defaultValue: string;
  options: readonly SelectOption[];
  visibleWhen?: ParameterVisibilityRule;
}

export interface RangeParameterSpec {
  kind: "range";
  key: string;
  label: string;
  description: string;
  min: number;
  max: number;
  step: number;
  defaultValue: number;
  unit?: string;
  visibleWhen?: ParameterVisibilityRule;
}

export interface NumberParameterSpec {
  kind: "number";
  key: string;
  label: string;
  description: string;
  min: number;
  max: number;
  step: number;
  defaultValue: number;
  unit?: string;
  visibleWhen?: ParameterVisibilityRule;
}

export interface BooleanParameterSpec {
  kind: "boolean";
  key: string;
  label: string;
  description: string;
  defaultValue: boolean;
  visibleWhen?: ParameterVisibilityRule;
}

export interface TextParameterSpec {
  kind: "text";
  key: string;
  label: string;
  description: string;
  defaultValue: string;
  placeholder?: string;
  maxLength: number;
  visibleWhen?: ParameterVisibilityRule;
}

export type ParameterSpec =
  | SelectParameterSpec
  | RangeParameterSpec
  | NumberParameterSpec
  | BooleanParameterSpec
  | TextParameterSpec;

export interface MetricCard {
  key: string;
  label: string;
  value: string | number;
  unit?: string;
  tone?: "default" | "primary" | "success" | "warning" | "danger";
  description: string;
}

export interface ChartSeries {
  id: string;
  label: string;
  color: string;
  strokeDasharray?: string;
  points: Array<{ x: number; y: number }>;
}

export interface SortingFrameState {
  kind: "sorting";
  array: number[];
  comparing: number[];
  swapping: number[];
  sortedIndices: number[];
  pivotIndex: number | null;
  activeRange: [number, number] | null;
  comparisons: number;
  writes: number;
  accesses: number;
}

export interface SearchingFrameState {
  kind: "searching";
  array: number[];
  target: number;
  low: number;
  high: number;
  probe: number | null;
  eliminated: number[];
  foundIndex: number | null;
  probes: number;
  isSorted: boolean;
}

export interface PathfindingFrontierItem {
  row: number;
  col: number;
  g: number;
  h: number;
  f: number;
}

export interface PathfindingFrameState {
  kind: "pathfinding";
  rows: number;
  cols: number;
  start: [number, number];
  goal: [number, number];
  walls: string[];
  weights: Record<string, number>;
  current: [number, number] | null;
  visited: string[];
  frontier: string[];
  frontierQueue: PathfindingFrontierItem[];
  path: string[];
  nodesExpanded: number;
  pathCost: number | null;
  pathLength: number;
}

export interface CallTreeNode {
  id: string;
  label: string;
  parentId: string | null;
  depth: number;
  status: "active" | "computed" | "memo-hit" | "queued";
  result: number | null;
}

export interface RecursionDpFrameState {
  kind: "recursion-dp";
  problem: string;
  strategy: string;
  n: number;
  nodes: CallTreeNode[];
  activeNodeId: string | null;
  memoTable: Array<{ key: string; value: number | null; hits: number }>;
  dpGrid?: number[][];
  callStack: string[];
  totalCalls: number;
  cacheHits: number;
  maxDepth: number;
  finalValue: number | null;
}

export interface TreeNodeVisual {
  id: string;
  value: number;
  x: number;
  y: number;
  leftId: string | null;
  rightId: string | null;
  height: number;
  balanceFactor: number;
  state: "normal" | "active" | "inserted" | "rotated" | "found";
}

export interface TreesFrameState {
  kind: "trees";
  mode: "unbalanced-bst" | "avl-balanced";
  nodes: TreeNodeVisual[];
  rootId: string | null;
  insertedCount: number;
  treeHeight: number;
  idealMinHeight: number;
  rotationsCount: number;
  comparisons: number;
  lastRotation: string | null;
  searchResult: "idle" | "found" | "not-found";
}

export interface CacheSlotItem {
  page: number;
  insertedAt: number;
  lastUsedAt: number;
  frequency: number;
  nextUse: number | null;
}

export interface CacheTimelineStep {
  requestIndex: number;
  page: number;
  outcome: "hit" | "miss";
  evictedPage: number | null;
  framesAfter: Array<number | null>;
}

export interface CacheFrameState {
  kind: "cache";
  policy: "fifo" | "lru" | "lfu" | "optimal";
  capacity: number;
  stream: number[];
  currentIndex: number;
  currentPage: number | null;
  outcome: "init" | "hit" | "miss";
  evictedPage: number | null;
  slots: CacheSlotItem[];
  timeline: CacheTimelineStep[];
  hits: number;
  misses: number;
  hitRatePct: number;
  beladyWarning: string | null;
}

export type LabVisualState =
  | SortingFrameState
  | SearchingFrameState
  | PathfindingFrameState
  | RecursionDpFrameState
  | TreesFrameState
  | CacheFrameState;

export interface SimulationStepFrame {
  stepIndex: number;
  phaseLabel: string;
  narration: string;
  formulaBadge?: string;
  metrics: Record<string, number | string>;
  visualState: LabVisualState;
}

export interface ComplexitySummary {
  actualOps: number;
  primaryMetricLabel: string;
  theoreticalLabel: string;
  bestCase: string;
  averageCase: string;
  worstCase: string;
  spaceComplexity: string;
}

export interface SimulationTrace {
  slug: LabSlug;
  title: string;
  params: Record<string, unknown>;
  inputWarning?: string;
  frames: SimulationStepFrame[];
  summaryMetrics: MetricCard[];
  complexitySummary: ComplexitySummary;
  chartTitle: string;
  chartXLabel: string;
  chartYLabel: string;
  chartSeries: ChartSeries[];
  finalOutcomeSummary: string;
  insights: string[];
  tableColumns: string[];
  tableRows: Array<Array<string | number>>;
}

export interface LabPreset {
  id: string;
  label: string;
  description: string;
  params: Record<string, unknown>;
}

export interface GuidedStep {
  id: string;
  title: string;
  instruction: string;
  observationPrompt: string;
}

export interface ExplorationQuestion {
  id: string;
  question: string;
  hint: string;
  modelAnswer: string;
}

export interface PredictionOption {
  id: string;
  label: string;
}

export interface PredictionChallenge {
  prompt: string;
  options: PredictionOption[];
  evaluateActual: (trace: SimulationTrace) => {
    correctOptionId: string;
    explanation: string;
  };
}

export interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  hints: [string, string, string];
  explanation: string;
}

export interface InteractiveChallenge {
  id: string;
  title: string;
  goal: string;
  hints: [string, string, string];
  evaluate: (trace: SimulationTrace) => {
    passed: boolean;
    feedback: string;
    metricObserved: string;
  };
}

export interface LabCurriculum {
  goal: string;
  misconceptions: string[];
  invariants: string[];
  realWorldApplication: string;
  guidedSteps: GuidedStep[];
  explorationQuestions: ExplorationQuestion[];
  prediction: PredictionChallenge;
  quiz: QuizQuestion[];
  challenge: InteractiveChallenge;
}

export interface TypedLabDefinition<TParams extends Record<string, unknown>> {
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
  schema: z.ZodType<TParams>;
  parameters: ParameterSpec[];
  defaultParams: TParams;
  presets: LabPreset[];
  runSimulation: (params: TParams) => SimulationTrace;
  curriculum: LabCurriculum;
}

export interface LabDefinition {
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
  validateParams: (
    raw: unknown,
  ) => { success: true; data: Record<string, unknown> } | { success: false };
  parameters: ParameterSpec[];
  defaultParams: Record<string, unknown>;
  presets: LabPreset[];
  runSimulation: (rawParams: unknown) => SimulationTrace;
  curriculum: LabCurriculum;
}

export interface MetricDelta {
  key: string;
  label: string;
  before: number;
  after: number;
  delta: number;
  percentChange: number | null;
  higherIsBetter?: boolean | null;
}

export interface DifferentialExplanation {
  hasComparison: boolean;
  changedInputs: Array<{ key: string; label: string; before: string; after: string }>;
  metricDeltas: MetricDelta[];
  headline: string;
  causalExplanation: string;
  mechanisms: string[];
}

export interface TeacherAssignment {
  version: 1;
  id: string;
  title: string;
  teacherName: string;
  labSlug: LabSlug;
  presetParams: Record<string, unknown>;
  lockedKeys: string[];
  goal: string;
  guidedSteps: string[];
  explorationPrompt: string;
  customCheck: {
    question: string;
    options: [string, string, string, string];
    correctIndex: number;
    hint: string;
    explanation: string;
  };
  createdAt: string;
}

export interface LabProgressEntry {
  predictionCompleted: boolean;
  predictionMatched: boolean;
  completedStepIds: string[];
  runsObserved: number;
  understandReviewed: boolean;
  quizBestScore: number;
  quizTotal: number;
  challengeSolved: boolean;
  assignmentCompletedIds: string[];
  studentNote: string;
  lastUpdatedAt: string;
}

export interface TraceLabProgress {
  version: 1;
  role: UserRole;
  displayName: string;
  labs: Record<LabSlug, LabProgressEntry>;
  savedComparisons: Partial<
    Record<LabSlug, { slotA?: Record<string, unknown>; slotB?: Record<string, unknown> }>
  >;
  savedAssignments: TeacherAssignment[];
}
