"use client";

import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { PathfindingFrameState } from "@/types/lab";

interface PathfindingVisualProps {
  state: PathfindingFrameState;
  onToggleCell?: (row: number, col: number) => void;
}

interface PathGridCellProps {
  row: number;
  col: number;
  cellKey: string;
  bgClass: string;
  glyph: string;
  ariaLabel: string;
  isRovingFocused: boolean;
  isActionDisabled: boolean;
  onFocusCoord: (row: number, col: number) => void;
  onKeyDownCell: (event: React.KeyboardEvent<HTMLButtonElement>, row: number, col: number) => void;
  onClickCell: (row: number, col: number, disabled: boolean) => void;
  registerRef: (key: string, el: HTMLButtonElement | null) => void;
}

const PathGridCell = memo(function PathGridCell({
  row,
  col,
  cellKey,
  bgClass,
  glyph,
  ariaLabel,
  isRovingFocused,
  isActionDisabled,
  onFocusCoord,
  onKeyDownCell,
  onClickCell,
  registerRef,
}: PathGridCellProps) {
  return (
    <div role="gridcell">
      <button
        ref={(el) => registerRef(cellKey, el)}
        type="button"
        tabIndex={isRovingFocused ? 0 : -1}
        aria-disabled={isActionDisabled}
        onFocus={() => onFocusCoord(row, col)}
        onKeyDown={(e) => onKeyDownCell(e, row, col)}
        onClick={() => onClickCell(row, col, isActionDisabled)}
        aria-label={ariaLabel}
        className={`flex aspect-square w-full items-center justify-center rounded border font-mono text-xs font-bold ${bgClass}`}
      >
        {glyph}
      </button>
    </div>
  );
});

export const PathfindingVisual = memo(function PathfindingVisual({
  state,
  onToggleCell,
}: PathfindingVisualProps) {
  const [focusedCoord, setFocusedCoord] = useState<[number, number]>([0, 0]);
  const cellRefs = useRef<Map<string, HTMLButtonElement | null>>(new Map());
  const onToggleRef = useRef(onToggleCell);

  useEffect(() => {
    onToggleRef.current = onToggleCell;
  }, [onToggleCell]);

  const { start, goal, walls, visited, frontier, path, current, rows, cols } = state;

  const { wallSet, startKey, goalKey } = useMemo(
    () => ({
      wallSet: new Set(walls),
      startKey: `${start[0]},${start[1]}`,
      goalKey: `${goal[0]},${goal[1]}`,
    }),
    [goal, start, walls],
  );

  const { visitedSet, frontierSet, pathSet, currentKey } = useMemo(
    () => ({
      visitedSet: new Set(visited),
      frontierSet: new Set(frontier),
      pathSet: new Set(path),
      currentKey: current ? `${current[0]},${current[1]}` : "",
    }),
    [current, frontier, path, visited],
  );

  const registerRef = useCallback((key: string, el: HTMLButtonElement | null) => {
    if (el) cellRefs.current.set(key, el);
    else cellRefs.current.delete(key);
  }, []);

  const handleFocusCoord = useCallback((row: number, col: number) => {
    setFocusedCoord([row, col]);
  }, []);

  const handleClickCell = useCallback((row: number, col: number, disabled: boolean) => {
    if (disabled) return;
    onToggleRef.current?.(row, col);
  }, []);

  const moveFocus = useCallback(
    (nextRow: number, nextCol: number) => {
      const clampedR = Math.max(0, Math.min(rows - 1, nextRow));
      const clampedC = Math.max(0, Math.min(cols - 1, nextCol));
      setFocusedCoord([clampedR, clampedC]);
      cellRefs.current.get(`${clampedR},${clampedC}`)?.focus();
    },
    [cols, rows],
  );

  const handleCellKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLButtonElement>, row: number, col: number) => {
      switch (event.key) {
        case "ArrowUp":
          event.preventDefault();
          moveFocus(row - 1, col);
          break;
        case "ArrowDown":
          event.preventDefault();
          moveFocus(row + 1, col);
          break;
        case "ArrowLeft":
          event.preventDefault();
          moveFocus(row, col - 1);
          break;
        case "ArrowRight":
          event.preventDefault();
          moveFocus(row, col + 1);
          break;
        case "Home":
          event.preventDefault();
          moveFocus(row, 0);
          break;
        case "End":
          event.preventDefault();
          moveFocus(row, cols - 1);
          break;
      }
    },
    [cols, moveFocus],
  );

  return (
    <div className="grid gap-3 lg:grid-cols-[1fr_200px]">
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300">
          <div className="flex flex-wrap gap-2.5 font-semibold">
            <span>
              <strong className="text-cyan-300">S</strong> Start
            </span>
            <span>
              <strong className="text-emerald-300">G</strong> Goal
            </span>
            <span>
              <strong className="text-slate-200">#</strong> Wall
            </span>
            <span>
              <strong className="text-amber-300">5×</strong> Mud
            </span>
            <span>
              <strong className="text-violet-300">★</strong> Path
            </span>
          </div>
          {onToggleCell ? (
            <span className="text-[11px] font-medium text-slate-300">
              Click or use Arrow keys + Enter to cycle Clear → Wall → 5× Mud
            </span>
          ) : null}
        </div>

        <div
          tabIndex={0}
          role="region"
          aria-label="Scrollable interactive pathfinding grid"
          className="overflow-x-auto rounded-xl border border-slate-500 bg-slate-950 p-2"
        >
          <div
            role="grid"
            aria-label="Interactive 8 by 10 pathfinding grid"
            className="min-w-[330px] space-y-1"
          >
            {Array.from({ length: state.rows }).map((_, r) => (
              <div key={`row-${r}`} role="row" className="grid grid-cols-10 gap-1">
                {Array.from({ length: state.cols }).map((__, c) => {
                  const key = `${r},${c}`;
                  const isStart = key === startKey;
                  const isGoal = key === goalKey;
                  const isWall = wallSet.has(key);
                  const weight = state.weights[key] ?? 1;
                  const isCurrent = key === currentKey;
                  const isPath = pathSet.has(key);
                  const isFrontier = frontierSet.has(key);
                  const isVisited = visitedSet.has(key);
                  const isRovingFocused = focusedCoord[0] === r && focusedCoord[1] === c;

                  let bgClass =
                    "bg-slate-900 text-slate-200 border-slate-500 hover:border-slate-300";
                  let glyph = weight > 1 ? `${weight}×` : "";
                  let desc = `row ${r} col ${c}`;

                  if (isStart) {
                    bgClass = "bg-cyan-400 text-slate-950 border-cyan-200";
                    glyph = "S";
                    desc += " Start";
                  } else if (isGoal) {
                    bgClass = "bg-emerald-400 text-slate-950 border-emerald-200";
                    glyph = "G";
                    desc += " Goal";
                  } else if (isWall) {
                    bgClass = "bg-slate-950 text-slate-100 border-slate-400";
                    glyph = "#";
                    desc += " Wall";
                  } else if (isPath) {
                    bgClass = "bg-violet-400 text-slate-950 border-violet-200";
                    glyph = weight > 1 ? "★5" : "★";
                    desc += " Shortest Path";
                  } else if (isCurrent) {
                    bgClass = "bg-amber-400 text-slate-950 border-amber-200 ring-2 ring-amber-300";
                    glyph = "●";
                    desc += " Current";
                  } else if (isFrontier) {
                    bgClass = "bg-sky-900 text-sky-100 border-sky-400";
                    glyph = weight > 1 ? "F5" : "F";
                    desc += " Frontier";
                  } else if (isVisited) {
                    bgClass =
                      weight > 1
                        ? "bg-amber-950/90 text-amber-200 border-amber-400/75"
                        : "bg-cyan-950/75 text-cyan-200 border-cyan-500/75";
                    glyph = weight > 1 ? "5·" : "·";
                    desc += " Visited";
                  } else if (weight > 1) {
                    bgClass = "bg-amber-950/60 text-amber-200 border-amber-400/75";
                    glyph = "5×";
                    desc += " Cost 5 mud";
                  }

                  return (
                    <PathGridCell
                      key={key}
                      row={r}
                      col={c}
                      cellKey={key}
                      bgClass={bgClass}
                      glyph={glyph}
                      ariaLabel={desc}
                      isRovingFocused={isRovingFocused}
                      isActionDisabled={!onToggleCell || isStart || isGoal}
                      onFocusCoord={handleFocusCoord}
                      onKeyDownCell={handleCellKeyDown}
                      onClickCell={handleClickCell}
                      registerRef={registerRef}
                    />
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-slate-600/80 bg-slate-900/90 p-2.5">
        <p className="text-xs font-bold text-white">Frontier Queue (Next Candidates)</p>
        {state.frontierQueue.length === 0 ? (
          <p className="mt-2 text-xs text-slate-300">Queue empty / path finalized.</p>
        ) : (
          <ul className="mt-2 space-y-1">
            {state.frontierQueue.map((item) => (
              <li
                key={`frontier-${item.row}-${item.col}`}
                className="flex items-center justify-between rounded border border-slate-700 bg-slate-950 px-2 py-1 font-mono text-[11px] text-cyan-200"
              >
                <span>
                  ({item.row},{item.col})
                </span>
                <span>
                  g:{item.g} f:{item.f}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
});
