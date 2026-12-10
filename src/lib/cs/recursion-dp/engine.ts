import { makeChartSeries, pushLazyBoundedFrame } from "@/lib/cs/shared";
import type {
  CallTreeNode,
  RecursionDpFrameState,
  SimulationStepFrame,
  SimulationTrace,
} from "@/types/lab";
import { recursionDpParamsSchema } from "./schema";

function cloneNodes(nodes: CallTreeNode[]): CallTreeNode[] {
  return nodes.map((n) => ({ ...n }));
}

function makeDpFrame(
  phaseLabel: string,
  narration: string,
  state: Omit<RecursionDpFrameState, "kind">,
  formulaBadge?: string,
): Omit<SimulationStepFrame, "stepIndex"> {
  return {
    phaseLabel,
    narration,
    formulaBadge,
    metrics: {
      totalCalls: state.totalCalls,
      cacheHits: state.cacheHits,
      maxDepth: state.maxDepth,
    },
    visualState: {
      kind: "recursion-dp",
      ...state,
      nodes: cloneNodes(state.nodes),
      memoTable: state.memoTable.map((m) => ({ ...m })),
      dpGrid: state.dpGrid ? state.dpGrid.map((row) => [...row]) : undefined,
      callStack: [...state.callStack],
    },
  };
}

export function runRecursionDpSimulation(rawParams: unknown): SimulationTrace {
  const params = recursionDpParamsSchema.parse(rawParams ?? {});
  const frames: SimulationStepFrame[] = [];
  const nodes: CallTreeNode[] = [];
  const memoMap = new Map<string, { value: number | null; hits: number }>();
  const callStack: string[] = [];

  let nodeSeq = 0;
  let totalCalls = 0;
  let cacheHits = 0;
  let maxDepth = 0;
  let finalValue = 0;

  const gridRows = params.problem === "grid-paths" ? Math.max(2, Math.ceil(params.n / 2) + 1) : 0;
  const gridCols = params.problem === "grid-paths" ? Math.max(2, Math.floor(params.n / 2) + 1) : 0;
  const dpGrid: number[][] | undefined =
    params.problem === "grid-paths"
      ? Array.from({ length: gridRows }, () => Array<number>(gridCols).fill(0))
      : undefined;

  const setGridCell = (r: number, c: number, val: number) => {
    if (!dpGrid) return;
    const rowArr = dpGrid[r];
    if (rowArr) {
      rowArr[c] = val;
    }
  };

  const getGridCell = (r: number, c: number): number => {
    return dpGrid?.[r]?.[c] ?? 0;
  };

  const snapshotMemo = () =>
    [...memoMap.entries()].map(([key, info]) => ({ key, value: info.value, hits: info.hits }));

  pushLazyBoundedFrame(frames, () =>
    makeDpFrame(
      "Start",
      `Computing ${params.problem} at size n=${params.n} using ${params.strategy}.`,
      {
        problem: params.problem,
        strategy: params.strategy,
        n: params.n,
        nodes: [],
        activeNodeId: null,
        memoTable: [],
        dpGrid,
        callStack: [],
        totalCalls: 0,
        cacheHits: 0,
        maxDepth: 0,
        finalValue: null,
      },
      params.problem === "fibonacci"
        ? "F(n) = F(n-1) + F(n-2)"
        : params.problem === "staircase-3step"
          ? "W(n) = W(n-1) + W(n-2) + W(n-3)"
          : "P(r,c) = P(r-1,c) + P(r,c-1)",
    ),
  );

  if (params.strategy === "bottom-up-tab") {
    if (params.problem === "grid-paths") {
      for (let r = 0; r < gridRows; r++) {
        for (let c = 0; c < gridCols; c++) {
          const val = r === 0 || c === 0 ? 1 : getGridCell(r - 1, c) + getGridCell(r, c - 1);
          setGridCell(r, c, val);
          totalCalls += 1;
          const label = `dp[${r},${c}]`;
          const id = `tab-${nodeSeq++}`;
          let tableReads = 0;
          if (r > 0) {
            const top = memoMap.get(`dp[${r - 1},${c}]`);
            if (top) top.hits += 1;
            tableReads += 1;
          }
          if (c > 0) {
            const left = memoMap.get(`dp[${r},${c - 1}]`);
            if (left) left.hits += 1;
            tableReads += 1;
          }
          memoMap.set(label, { value: val, hits: 0 });
          cacheHits += tableReads;
          nodes.push({
            id,
            label,
            parentId: null,
            depth: r,
            status: "computed",
            result: val,
          });
          pushLazyBoundedFrame(frames, () =>
            makeDpFrame(
              "Fill Table",
              `Tabulated ${label} = ${val} directly from adjacent cells.`,
              {
                problem: params.problem,
                strategy: params.strategy,
                n: params.n,
                nodes,
                activeNodeId: id,
                memoTable: snapshotMemo(),
                dpGrid,
                callStack: [`iter(${r},${c})`],
                totalCalls,
                cacheHits,
                maxDepth: 1,
                finalValue: null,
              },
              r === 0 || c === 0
                ? `${label} = 1 (base edge)`
                : `${label} = ${getGridCell(r - 1, c)} + ${getGridCell(r, c - 1)} = ${val}`,
            ),
          );
        }
      }
      finalValue = getGridCell(gridRows - 1, gridCols - 1);
    } else {
      const dp = new Map<number, number>();
      for (let i = 0; i <= params.n; i++) {
        let val = 1;
        if (params.problem === "fibonacci") {
          val = i <= 1 ? i : (dp.get(i - 1) ?? 0) + (dp.get(i - 2) ?? 0);
        } else {
          val =
            i === 0
              ? 1
              : i === 1
                ? 1
                : i === 2
                  ? 2
                  : (dp.get(i - 1) ?? 0) + (dp.get(i - 2) ?? 0) + (dp.get(i - 3) ?? 0);
        }
        dp.set(i, val);
        totalCalls += 1;
        const label = `dp[${i}]`;
        const deps =
          params.problem === "fibonacci"
            ? i >= 2
              ? [i - 1, i - 2]
              : []
            : i >= 3
              ? [i - 1, i - 2, i - 3]
              : [];
        for (const depIdx of deps) {
          const entry = memoMap.get(`dp[${depIdx}]`);
          if (entry) entry.hits += 1;
        }
        const tableReads = deps.length;
        cacheHits += tableReads;
        memoMap.set(label, { value: val, hits: 0 });
        const id = `tab-${nodeSeq++}`;
        nodes.push({
          id,
          label,
          parentId: null,
          depth: 0,
          status: "computed",
          result: val,
        });
        pushLazyBoundedFrame(frames, () =>
          makeDpFrame(
            "Tabulate",
            `Filled ${label} = ${val} iteratively with zero recursion stack overhead.`,
            {
              problem: params.problem,
              strategy: params.strategy,
              n: params.n,
              nodes,
              activeNodeId: id,
              memoTable: snapshotMemo(),
              callStack: [`loop i=${i}`],
              totalCalls,
              cacheHits,
              maxDepth: 1,
              finalValue: null,
            },
            `${label} = ${val} (stack depth = 1)`,
          ),
        );
      }
      finalValue = dp.get(params.n) ?? 0;
    }
    maxDepth = 1;
  } else {
    const useMemo = params.strategy === "top-down-memo";

    const solveFibOrStairs = (k: number, parentId: string | null, depth: number): number => {
      const label = params.problem === "fibonacci" ? `F(${k})` : `W(${k})`;
      const id = `n-${nodeSeq++}`;
      totalCalls += 1;
      maxDepth = Math.max(maxDepth, depth);
      callStack.push(label);

      const memoKey = String(k);
      const cached = useMemo ? memoMap.get(memoKey) : undefined;
      if (useMemo && cached && cached.value !== null) {
        const cachedValue = cached.value;
        cached.hits += 1;
        cacheHits += 1;
        nodes.push({ id, label, parentId, depth, status: "memo-hit", result: cachedValue });
        pushLazyBoundedFrame(frames, () =>
          makeDpFrame(
            "Memo Hit",
            `Cache HIT for ${label} = ${cachedValue} — pruned entire subtree!`,
            {
              problem: params.problem,
              strategy: params.strategy,
              n: params.n,
              nodes,
              activeNodeId: id,
              memoTable: snapshotMemo(),
              callStack,
              totalCalls,
              cacheHits,
              maxDepth,
              finalValue: null,
            },
            `memo[${k}] = ${cachedValue} → O(1) hit`,
          ),
        );
        callStack.pop();
        return cachedValue;
      }

      const nodeObj: CallTreeNode = { id, label, parentId, depth, status: "active", result: null };
      nodes.push(nodeObj);
      pushLazyBoundedFrame(frames, () =>
        makeDpFrame(
          "Call",
          `Entered ${label} at stack depth ${depth}.`,
          {
            problem: params.problem,
            strategy: params.strategy,
            n: params.n,
            nodes,
            activeNodeId: id,
            memoTable: snapshotMemo(),
            callStack,
            totalCalls,
            cacheHits,
            maxDepth,
            finalValue: null,
          },
          `call ${label} (depth ${depth})`,
        ),
      );

      let ans: number;
      if (params.problem === "fibonacci") {
        ans =
          k <= 1
            ? k
            : solveFibOrStairs(k - 1, id, depth + 1) + solveFibOrStairs(k - 2, id, depth + 1);
      } else {
        ans =
          k < 0
            ? 0
            : k === 0
              ? 1
              : solveFibOrStairs(k - 1, id, depth + 1) +
                solveFibOrStairs(k - 2, id, depth + 1) +
                solveFibOrStairs(k - 3, id, depth + 1);
      }

      nodeObj.status = "computed";
      nodeObj.result = ans;
      if (useMemo) {
        memoMap.set(memoKey, { value: ans, hits: 0 });
      }
      pushLazyBoundedFrame(frames, () =>
        makeDpFrame(
          "Return",
          `${label} returned ${ans}${useMemo ? " (stored in memo cache)" : ""}.`,
          {
            problem: params.problem,
            strategy: params.strategy,
            n: params.n,
            nodes,
            activeNodeId: id,
            memoTable: snapshotMemo(),
            callStack,
            totalCalls,
            cacheHits,
            maxDepth,
            finalValue: null,
          },
          `${label} → ${ans}`,
        ),
      );
      callStack.pop();
      return ans;
    };

    const solveGrid = (r: number, c: number, parentId: string | null, depth: number): number => {
      const label = `P(${r},${c})`;
      const memoKey = `${r},${c}`;
      const id = `n-${nodeSeq++}`;
      totalCalls += 1;
      maxDepth = Math.max(maxDepth, depth);
      callStack.push(label);

      const cached = useMemo ? memoMap.get(memoKey) : undefined;
      if (useMemo && cached && cached.value !== null) {
        const cachedValue = cached.value;
        cached.hits += 1;
        cacheHits += 1;
        nodes.push({ id, label, parentId, depth, status: "memo-hit", result: cachedValue });
        pushLazyBoundedFrame(frames, () =>
          makeDpFrame(
            "Memo Hit",
            `Cache HIT for ${label} = ${cachedValue} — diamond overlap avoided!`,
            {
              problem: params.problem,
              strategy: params.strategy,
              n: params.n,
              nodes,
              activeNodeId: id,
              memoTable: snapshotMemo(),
              dpGrid,
              callStack,
              totalCalls,
              cacheHits,
              maxDepth,
              finalValue: null,
            },
            `memo[${r},${c}] = ${cachedValue}`,
          ),
        );
        callStack.pop();
        return cachedValue;
      }

      const nodeObj: CallTreeNode = { id, label, parentId, depth, status: "active", result: null };
      nodes.push(nodeObj);
      pushLazyBoundedFrame(frames, () =>
        makeDpFrame(
          "Call",
          `Entered ${label} at stack depth ${depth}.`,
          {
            problem: params.problem,
            strategy: params.strategy,
            n: params.n,
            nodes,
            activeNodeId: id,
            memoTable: snapshotMemo(),
            dpGrid,
            callStack,
            totalCalls,
            cacheHits,
            maxDepth,
            finalValue: null,
          },
          `call ${label}`,
        ),
      );

      const ans =
        r === 0 || c === 0
          ? 1
          : solveGrid(r - 1, c, id, depth + 1) + solveGrid(r, c - 1, id, depth + 1);
      nodeObj.status = "computed";
      nodeObj.result = ans;
      setGridCell(r, c, ans);
      if (useMemo) {
        memoMap.set(memoKey, { value: ans, hits: 0 });
      }
      pushLazyBoundedFrame(frames, () =>
        makeDpFrame(
          "Return",
          `${label} returned ${ans}${useMemo ? " (cached)" : ""}.`,
          {
            problem: params.problem,
            strategy: params.strategy,
            n: params.n,
            nodes,
            activeNodeId: id,
            memoTable: snapshotMemo(),
            dpGrid,
            callStack,
            totalCalls,
            cacheHits,
            maxDepth,
            finalValue: null,
          },
          `${label} → ${ans}`,
        ),
      );
      callStack.pop();
      return ans;
    };

    if (params.problem === "grid-paths") {
      finalValue = solveGrid(gridRows - 1, gridCols - 1, null, 1);
    } else {
      finalValue = solveFibOrStairs(params.n, null, 1);
    }
  }

  pushLazyBoundedFrame(frames, () =>
    makeDpFrame(
      "Completed",
      `Result = ${finalValue} using ${totalCalls} evaluation(s) and ${cacheHits} cache reuse(s), max stack depth ${maxDepth}.`,
      {
        problem: params.problem,
        strategy: params.strategy,
        n: params.n,
        nodes,
        activeNodeId: null,
        memoTable: snapshotMemo(),
        dpGrid,
        callStack: [],
        totalCalls,
        cacheHits,
        maxDepth,
        finalValue,
      },
      `answer = ${finalValue} (calls=${totalCalls}, hits=${cacheHits})`,
    ),
  );

  const expectedUnique = params.problem === "grid-paths" ? gridRows * gridCols : params.n + 1;
  const uniqueSubproblems = Math.max(1, memoMap.size || expectedUnique);
  const insights: string[] = [];
  if (params.strategy === "naive-recursion") {
    insights.push(
      `Redundant tree explosion: Naive recursion executed ${totalCalls} total calls even though only ~${expectedUnique} unique subproblems exist! Switch to Top-Down Memoization to watch duplicate branches vanish.`,
    );
  } else if (params.strategy === "top-down-memo") {
    insights.push(
      `Memoization collapsed overlapping subproblems: ${totalCalls} total calls with ${cacheHits} cache hits across ${uniqueSubproblems} memoized states.`,
    );
  } else {
    insights.push(
      `Bottom-Up Tabulation solved ${totalCalls} subproblems iteratively with stack depth = 1 (zero recursion overhead or stack overflow risk).`,
    );
  }

  const callsCurve = frames.map((f) => ({ x: f.stepIndex, y: Number(f.metrics.totalCalls ?? 0) }));
  const hitsCurve = frames.map((f) => ({ x: f.stepIndex, y: Number(f.metrics.cacheHits ?? 0) }));

  const meta = {
    "naive-recursion": {
      label: "Exponential Tree O(bⁿ)",
      best: "O(1)",
      avg: "O(2ⁿ)",
      worst: "O(3ⁿ)",
      space: "O(n) stack",
    },
    "top-down-memo": {
      label: "Memoized DAG O(n)",
      best: "O(n)",
      avg: "O(n)",
      worst: "O(n)",
      space: "O(n) cache + stack",
    },
    "bottom-up-tab": {
      label: "Iterative DP O(n)",
      best: "O(n)",
      avg: "O(n)",
      worst: "O(n)",
      space: "O(n) table",
    },
  }[params.strategy];

  return {
    slug: "recursion-dp",
    title: "Recursion Trees & Dynamic Programming",
    params,
    frames,
    summaryMetrics: [
      {
        key: "totalCalls",
        label: "Evaluations / Calls",
        value: totalCalls,
        tone: "primary",
        description: "Total recursive calls or table fills executed",
      },
      {
        key: "cacheHits",
        label: "Cache / Table Hits",
        value: cacheHits,
        tone: "success",
        description: "Reused subproblem answers without recomputing",
      },
      {
        key: "maxDepth",
        label: "Peak Stack Depth",
        value: maxDepth,
        tone: "warning",
        description: "Maximum active frames simultaneously on call stack",
      },
      {
        key: "finalValue",
        label: "Computed Result",
        value: finalValue,
        tone: "default",
        description: "Exact recurrence answer",
      },
    ],
    complexitySummary: {
      actualOps: totalCalls,
      primaryMetricLabel: "Calls / Steps",
      theoreticalLabel: meta.label,
      bestCase: meta.best,
      averageCase: meta.avg,
      worstCase: meta.worst,
      spaceComplexity: meta.space,
    },
    chartTitle: "Recursive Calls vs. Memo Cache Hits",
    chartXLabel: "Step",
    chartYLabel: "Count",
    chartSeries: [
      makeChartSeries("calls", "Total Calls / Fills", "#1d4ed8", callsCurve),
      makeChartSeries("hits", "Memo / Table Hits", "#0f766e", hitsCurve, "5 4"),
    ],
    finalOutcomeSummary: `${params.strategy} computed ${params.problem}(${params.n}) = ${finalValue} in ${totalCalls} evaluations (${cacheHits} cache hits).`,
    insights,
    tableColumns: ["Step", "Phase", "Total Calls", "Cache Hits", "Narration"],
    tableRows: frames.map((f) => [
      f.stepIndex,
      f.phaseLabel,
      Number(f.metrics.totalCalls ?? 0),
      Number(f.metrics.cacheHits ?? 0),
      f.narration,
    ]),
  };
}
