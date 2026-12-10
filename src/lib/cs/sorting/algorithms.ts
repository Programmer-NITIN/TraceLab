import { atOr, pushBoundedFrame, swapIndices } from "@/lib/cs/shared";
import type { SimulationStepFrame, SortingFrameState } from "@/types/lab";
import type { SortingParams } from "./schema";

export interface SortCounters {
  comparisons: number;
  writes: number;
  accesses: number;
}

export function makeSortingFrame(
  phaseLabel: string,
  narration: string,
  arr: number[],
  counters: SortCounters,
  extra: Partial<
    Omit<SortingFrameState, "kind" | "array" | "comparisons" | "writes" | "accesses">
  > = {},
  formulaBadge?: string,
): Omit<SimulationStepFrame, "stepIndex"> {
  return {
    phaseLabel,
    narration,
    formulaBadge,
    metrics: {
      comparisons: counters.comparisons,
      writes: counters.writes,
      accesses: counters.accesses,
    },
    visualState: {
      kind: "sorting",
      array: [...arr],
      comparing: extra.comparing ?? [],
      swapping: extra.swapping ?? [],
      sortedIndices: extra.sortedIndices ?? [],
      pivotIndex: extra.pivotIndex ?? null,
      activeRange: extra.activeRange ?? null,
      comparisons: counters.comparisons,
      writes: counters.writes,
      accesses: counters.accesses,
    },
  };
}

export function runBubbleSort(
  arr: number[],
  frames: SimulationStepFrame[],
  counters: SortCounters,
): void {
  const n = arr.length;
  const sorted: number[] = [];

  for (let i = 0; i < n - 1; i++) {
    let swappedInPass = false;
    for (let j = 0; j < n - 1 - i; j++) {
      counters.comparisons += 1;
      counters.accesses += 2;
      const left = atOr(arr, j, 0);
      const right = atOr(arr, j + 1, 0);
      pushBoundedFrame(
        frames,
        makeSortingFrame(
          "Compare",
          `Pass ${i + 1}: Compare index ${j} (${left}) and index ${j + 1} (${right}).`,
          arr,
          counters,
          { comparing: [j, j + 1], sortedIndices: [...sorted], activeRange: [0, n - 1 - i] },
          `arr[${j}] (${left}) > arr[${j + 1}] (${right}) ?`,
        ),
      );
      if (left > right) {
        swapIndices(arr, j, j + 1);
        counters.writes += 2;
        counters.accesses += 2;
        swappedInPass = true;
        pushBoundedFrame(
          frames,
          makeSortingFrame(
            "Swap",
            `${left} > ${right}: swapped indices ${j} and ${j + 1} so the larger value bubbles right.`,
            arr,
            counters,
            { swapping: [j, j + 1], sortedIndices: [...sorted], activeRange: [0, n - 1 - i] },
            `swap(${j}, ${j + 1})`,
          ),
        );
      }
    }
    sorted.push(n - 1 - i);
    if (!swappedInPass) {
      const all = Array.from({ length: n }, (_, k) => k);
      pushBoundedFrame(
        frames,
        makeSortingFrame(
          "Early Exit",
          `Pass ${i + 1} finished with zero swaps — the array is already sorted! Early exit saves remaining passes.`,
          arr,
          counters,
          { sortedIndices: all },
          "swapped === false → O(n) early termination",
        ),
      );
      return;
    }
  }
}

export function runInsertionSort(
  arr: number[],
  frames: SimulationStepFrame[],
  counters: SortCounters,
): void {
  const n = arr.length;
  for (let i = 1; i < n; i++) {
    const key = atOr(arr, i, 0);
    counters.accesses += 1;
    let j = i - 1;
    const sortedPrefix = Array.from({ length: i }, (_, k) => k);
    pushBoundedFrame(
      frames,
      makeSortingFrame(
        "Select Key",
        `Pick key ${key} at index ${i} to insert into the sorted left prefix [0..${i - 1}].`,
        arr,
        counters,
        { comparing: [i], sortedIndices: sortedPrefix, activeRange: [0, i] },
        `key = arr[${i}] = ${key}`,
      ),
    );

    while (j >= 0) {
      counters.comparisons += 1;
      counters.accesses += 1;
      const current = atOr(arr, j, 0);
      if (current > key) {
        arr[j + 1] = current;
        counters.writes += 1;
        counters.accesses += 1;
        pushBoundedFrame(
          frames,
          makeSortingFrame(
            "Shift Right",
            `${current} > ${key}: shift ${current} from index ${j} to ${j + 1}.`,
            arr,
            counters,
            {
              comparing: [j],
              swapping: [j, j + 1],
              sortedIndices: sortedPrefix,
              activeRange: [0, i],
            },
            `arr[${j + 1}] = arr[${j}] (${current})`,
          ),
        );
        j -= 1;
      } else {
        pushBoundedFrame(
          frames,
          makeSortingFrame(
            "In Order",
            `${current} ≤ ${key}: stop shifting; insertion slot found at index ${j + 1}.`,
            arr,
            counters,
            { comparing: [j, j + 1], sortedIndices: sortedPrefix, activeRange: [0, i] },
            `${current} ≤ ${key} → invariant held`,
          ),
        );
        break;
      }
    }
    if (atOr(arr, j + 1, 0) !== key) {
      arr[j + 1] = key;
      counters.writes += 1;
      counters.accesses += 1;
      pushBoundedFrame(
        frames,
        makeSortingFrame(
          "Insert",
          `Placed key ${key} at index ${j + 1}.`,
          arr,
          counters,
          { swapping: [j + 1], sortedIndices: Array.from({ length: i + 1 }, (_, k) => k) },
          `arr[${j + 1}] = ${key}`,
        ),
      );
    }
  }
}

export function runSelectionSort(
  arr: number[],
  frames: SimulationStepFrame[],
  counters: SortCounters,
): void {
  const n = arr.length;
  const sorted: number[] = [];

  for (let i = 0; i < n - 1; i++) {
    let minIdx = i;
    for (let j = i + 1; j < n; j++) {
      counters.comparisons += 1;
      counters.accesses += 2;
      const candVal = atOr(arr, j, 0);
      const minVal = atOr(arr, minIdx, 0);
      pushBoundedFrame(
        frames,
        makeSortingFrame(
          "Scan Min",
          `Compare candidate index ${j} (${candVal}) against current min index ${minIdx} (${minVal}).`,
          arr,
          counters,
          {
            comparing: [j, minIdx],
            pivotIndex: minIdx,
            sortedIndices: [...sorted],
            activeRange: [i, n - 1],
          },
          `minIdx = ${minIdx} (${minVal})`,
        ),
      );
      if (candVal < minVal) {
        minIdx = j;
      }
    }
    if (minIdx !== i) {
      swapIndices(arr, i, minIdx);
      counters.writes += 2;
      counters.accesses += 2;
      pushBoundedFrame(
        frames,
        makeSortingFrame(
          "Swap Min",
          `Place minimum value ${atOr(arr, i, 0)} into position ${i} (swapped with index ${minIdx}).`,
          arr,
          counters,
          { swapping: [i, minIdx], sortedIndices: [...sorted, i], activeRange: [i, n - 1] },
          `swap(${i}, ${minIdx})`,
        ),
      );
    }
    sorted.push(i);
  }
}

export function runMergeSort(
  arr: number[],
  frames: SimulationStepFrame[],
  counters: SortCounters,
): void {
  function merge(left: number, mid: number, right: number): void {
    const leftArr = arr.slice(left, mid + 1);
    const rightArr = arr.slice(mid + 1, right + 1);
    let i = 0;
    let j = 0;
    let k = left;

    while (i < leftArr.length && j < rightArr.length) {
      counters.comparisons += 1;
      counters.accesses += 2;
      const lVal = atOr(leftArr, i, 0);
      const rVal = atOr(rightArr, j, 0);
      const leftVisualIdx = left + i >= k ? left + i : k;
      pushBoundedFrame(
        frames,
        makeSortingFrame(
          "Merge Compare",
          `Merge [${left}..${mid}] & [${mid + 1}..${right}]: compare ${lVal} vs ${rVal}.`,
          arr,
          counters,
          { comparing: [leftVisualIdx, mid + 1 + j], activeRange: [left, right] },
          `${lVal} ≤ ${rVal} ?`,
        ),
      );
      if (lVal <= rVal) {
        arr[k] = lVal;
        i += 1;
      } else {
        arr[k] = rVal;
        j += 1;
      }
      counters.writes += 1;
      counters.accesses += 1;
      pushBoundedFrame(
        frames,
        makeSortingFrame(
          "Write Merge",
          `Wrote ${atOr(arr, k, 0)} into merged slot index ${k}.`,
          arr,
          counters,
          { swapping: [k], activeRange: [left, right] },
          `arr[${k}] = ${atOr(arr, k, 0)}`,
        ),
      );
      k += 1;
    }

    while (i < leftArr.length) {
      const remVal = atOr(leftArr, i, 0);
      arr[k] = remVal;
      counters.writes += 1;
      counters.accesses += 1;
      pushBoundedFrame(
        frames,
        makeSortingFrame(
          "Write Tail",
          `Copied remaining left subarray value ${remVal} to index ${k}.`,
          arr,
          counters,
          { swapping: [k], activeRange: [left, right] },
          `arr[${k}] = ${remVal}`,
        ),
      );
      i += 1;
      k += 1;
    }
    while (j < rightArr.length) {
      const remVal = atOr(rightArr, j, 0);
      arr[k] = remVal;
      counters.writes += 1;
      counters.accesses += 1;
      pushBoundedFrame(
        frames,
        makeSortingFrame(
          "Write Tail",
          `Copied remaining right subarray value ${remVal} to index ${k}.`,
          arr,
          counters,
          { swapping: [k], activeRange: [left, right] },
          `arr[${k}] = ${remVal}`,
        ),
      );
      j += 1;
      k += 1;
    }

    const mergedIndices = Array.from({ length: right - left + 1 }, (_, idx) => left + idx);
    pushBoundedFrame(
      frames,
      makeSortingFrame(
        "Subarray Merged",
        `Subarray [${left}..${right}] is now sorted: [${arr.slice(left, right + 1).join(", ")}].`,
        arr,
        counters,
        {
          sortedIndices: left === 0 && right === arr.length - 1 ? mergedIndices : [],
          activeRange: [left, right],
        },
        `merged [${left}..${right}]`,
      ),
    );
  }

  function sort(left: number, right: number): void {
    if (left >= right) return;
    const mid = Math.floor((left + right) / 2);
    sort(left, mid);
    sort(mid + 1, right);
    merge(left, mid, right);
  }

  sort(0, arr.length - 1);
}

export function runQuickSort(
  arr: number[],
  pivotRule: SortingParams["pivotRule"],
  frames: SimulationStepFrame[],
  counters: SortCounters,
): void {
  const fixedPivots = new Set<number>();

  function choosePivotIndex(low: number, high: number): number {
    if (pivotRule === "first") return low;
    if (pivotRule === "median-of-three" && high - low >= 2) {
      const mid = Math.floor((low + high) / 2);
      const a = atOr(arr, low, 0);
      const b = atOr(arr, mid, 0);
      const c = atOr(arr, high, 0);
      counters.comparisons += 2;
      counters.accesses += 3;
      if ((a <= b && b <= c) || (c <= b && b <= a)) return mid;
      if ((b <= a && a <= c) || (c <= a && a <= b)) return low;
      return high;
    }
    return high;
  }

  function recordSwap(i: number, j: number): void {
    if (i === j) return;
    swapIndices(arr, i, j);
    counters.writes += 2;
    counters.accesses += 2;
  }

  function partition(low: number, high: number): number {
    const chosen = choosePivotIndex(low, high);
    if (chosen !== high) {
      recordSwap(chosen, high);
      pushBoundedFrame(
        frames,
        makeSortingFrame(
          "Select Pivot",
          `Moved ${pivotRule} pivot (${atOr(arr, high, 0)}) to partition boundary index ${high}.`,
          arr,
          counters,
          {
            pivotIndex: high,
            swapping: [chosen, high],
            sortedIndices: [...fixedPivots],
            activeRange: [low, high],
          },
          `pivot = ${atOr(arr, high, 0)} (${pivotRule})`,
        ),
      );
    }

    const pivot = atOr(arr, high, 0);
    counters.accesses += 1;
    let i = low - 1;
    pushBoundedFrame(
      frames,
      makeSortingFrame(
        "Partition Start",
        `Partitioning [${low}..${high}] around pivot ${pivot} at index ${high}.`,
        arr,
        counters,
        { pivotIndex: high, sortedIndices: [...fixedPivots], activeRange: [low, high] },
        `partition(${low}, ${high}) pivot=${pivot}`,
      ),
    );

    for (let j = low; j < high; j++) {
      counters.comparisons += 1;
      counters.accesses += 1;
      const val = atOr(arr, j, 0);
      pushBoundedFrame(
        frames,
        makeSortingFrame(
          "Compare Pivot",
          `Compare index ${j} (${val}) with pivot ${pivot}.`,
          arr,
          counters,
          {
            comparing: [j, high],
            pivotIndex: high,
            sortedIndices: [...fixedPivots],
            activeRange: [low, high],
          },
          `arr[${j}] (${val}) ≤ pivot (${pivot}) ?`,
        ),
      );
      if (val <= pivot) {
        i += 1;
        if (i !== j) {
          recordSwap(i, j);
          pushBoundedFrame(
            frames,
            makeSortingFrame(
              "Partition Swap",
              `${val} ≤ ${pivot}: swapped index ${i} and index ${j}.`,
              arr,
              counters,
              {
                swapping: [i, j],
                pivotIndex: high,
                sortedIndices: [...fixedPivots],
                activeRange: [low, high],
              },
              `swap(${i}, ${j})`,
            ),
          );
        }
      }
    }

    recordSwap(i + 1, high);
    const finalPivot = i + 1;
    fixedPivots.add(finalPivot);
    pushBoundedFrame(
      frames,
      makeSortingFrame(
        "Pivot Fixed",
        `Pivot ${pivot} locked into its final sorted index ${finalPivot}.`,
        arr,
        counters,
        { pivotIndex: finalPivot, sortedIndices: [...fixedPivots], activeRange: [low, high] },
        `pivot locked @ index ${finalPivot}`,
      ),
    );
    return finalPivot;
  }

  function sort(low: number, high: number): void {
    if (low < high) {
      const p = partition(low, high);
      sort(low, p - 1);
      sort(p + 1, high);
    } else if (low === high) {
      fixedPivots.add(low);
    }
  }

  sort(0, arr.length - 1);
}
