"use client";

import { PlusCircle } from "lucide-react";
import { ParameterControl } from "@/components/simulation/ParameterControl";
import { ALL_LABS, getLabDefinition, isLabSlug } from "@/lib/labs/registry";
import type { LabSlug, ParameterSpec } from "@/types/lab";

function isSpecVisible(spec: ParameterSpec, params: Record<string, unknown>): boolean {
  if (!spec.visibleWhen) return true;
  const depVal = String(params[spec.visibleWhen.key] ?? "");
  if (spec.visibleWhen.equals !== undefined && depVal !== spec.visibleWhen.equals) return false;
  if (spec.visibleWhen.notEquals !== undefined && depVal === spec.visibleWhen.notEquals) {
    return false;
  }
  return true;
}

export interface BuilderState {
  labSlug: LabSlug;
  title: string;
  teacherName: string;
  presetParams: Record<string, unknown>;
  lockedKeys: string[];
  goal: string;
  stepsText: string;
  explorationPrompt: string;
  checkQuestion: string;
  options: [string, string, string, string];
  correctIndex: number;
  checkHint: string;
  checkExplanation: string;
}

export type BuilderAction =
  | {
      type: "setField";
      field: keyof Omit<BuilderState, "options" | "presetParams" | "lockedKeys" | "labSlug">;
      value: string | number;
    }
  | { type: "setOption"; index: 0 | 1 | 2 | 3; value: string }
  | { type: "selectLab"; slug: LabSlug; defaultParams: Record<string, unknown> }
  | {
      type: "setParam";
      key: string;
      value: unknown;
      sanitize: (slug: LabSlug, raw: unknown) => Record<string, unknown>;
    }
  | { type: "toggleLock"; key: string };

export function builderReducer(state: BuilderState, action: BuilderAction): BuilderState {
  switch (action.type) {
    case "setField":
      return { ...state, [action.field]: action.value };
    case "setOption": {
      const next: [string, string, string, string] = [...state.options];
      next[action.index] = action.value;
      return { ...state, options: next };
    }
    case "selectLab":
      return {
        ...state,
        labSlug: action.slug,
        presetParams: { ...action.defaultParams },
        lockedKeys: [],
      };
    case "setParam":
      return {
        ...state,
        presetParams: action.sanitize(state.labSlug, {
          ...state.presetParams,
          [action.key]: action.value,
        }),
      };
    case "toggleLock":
      return {
        ...state,
        lockedKeys: state.lockedKeys.includes(action.key)
          ? state.lockedKeys.filter((k) => k !== action.key)
          : [...state.lockedKeys, action.key].slice(0, 8),
      };
  }
}

interface AssignmentBuilderFormProps {
  state: BuilderState;
  dispatch: React.Dispatch<BuilderAction>;
  sanitizeParams: (slug: LabSlug, raw: unknown) => Record<string, unknown>;
  onSubmit: (e: React.FormEvent) => void;
}

export function AssignmentBuilderForm({
  state,
  dispatch,
  sanitizeParams,
  onSubmit,
}: AssignmentBuilderFormProps) {
  const lab = getLabDefinition(state.labSlug) ?? ALL_LABS[0];
  if (!lab) return null;

  return (
    <form
      onSubmit={onSubmit}
      className="space-y-4 rounded-2xl border border-slate-700/80 bg-slate-900/90 p-5 shadow-xl lg:col-span-7"
    >
      <h2 className="flex items-center gap-2 text-lg font-bold text-white">
        <PlusCircle className="h-5 w-5 text-cyan-300" aria-hidden="true" />
        Create Classroom Activity
      </h2>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="asgn-title" className="block text-xs font-bold text-slate-200">
            Activity Title
          </label>
          <input
            id="asgn-title"
            type="text"
            required
            minLength={3}
            maxLength={100}
            value={state.title}
            onChange={(e) => dispatch({ type: "setField", field: "title", value: e.target.value })}
            className="mt-1 w-full rounded-lg border border-slate-500 bg-slate-950 px-3 py-1.5 text-sm text-slate-100 focus:border-cyan-400"
          />
        </div>

        <div>
          <label htmlFor="asgn-teacher" className="block text-xs font-bold text-slate-200">
            Teacher / Author Name
          </label>
          <input
            id="asgn-teacher"
            type="text"
            required
            minLength={2}
            maxLength={60}
            value={state.teacherName}
            onChange={(e) =>
              dispatch({ type: "setField", field: "teacherName", value: e.target.value })
            }
            className="mt-1 w-full rounded-lg border border-slate-500 bg-slate-950 px-3 py-1.5 text-sm text-slate-100 focus:border-cyan-400"
          />
        </div>
      </div>

      <div>
        <label htmlFor="asgn-lab" className="block text-xs font-bold text-slate-200">
          Target CS Simulation
        </label>
        <select
          id="asgn-lab"
          value={state.labSlug}
          onChange={(e) => {
            const raw = e.target.value;
            if (!isLabSlug(raw)) return;
            const nextLab = getLabDefinition(raw);
            if (nextLab) {
              dispatch({
                type: "selectLab",
                slug: raw,
                defaultParams: nextLab.defaultParams,
              });
            }
          }}
          className="mt-1 w-full rounded-lg border border-slate-500 bg-slate-950 px-3 py-1.5 text-sm font-semibold text-slate-100"
        >
          {ALL_LABS.map((l) => (
            <option key={l.slug} value={l.slug} className="bg-slate-950 text-slate-100">
              {l.title} ({l.difficulty})
            </option>
          ))}
        </select>
      </div>

      <div className="space-y-2 rounded-xl border border-slate-800 bg-slate-950/75 p-3">
        <p className="text-xs font-bold text-white">Starting Variables &amp; Parameter Locks</p>
        <div className="grid gap-2 sm:grid-cols-2">
          {lab.parameters
            .filter((spec) => isSpecVisible(spec, state.presetParams))
            .map((spec) => (
              <div key={spec.key} className="space-y-1">
                <ParameterControl
                  spec={spec}
                  value={state.presetParams[spec.key]}
                  allParams={state.presetParams}
                  onChange={(k, v) =>
                    dispatch({ type: "setParam", key: k, value: v, sanitize: sanitizeParams })
                  }
                />
                <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-slate-300">
                  <input
                    type="checkbox"
                    checked={state.lockedKeys.includes(spec.key)}
                    onChange={() => dispatch({ type: "toggleLock", key: spec.key })}
                    className="h-3.5 w-3.5 accent-indigo-400"
                  />
                  Lock {spec.label} for students
                </label>
              </div>
            ))}
        </div>
      </div>

      <div>
        <label htmlFor="asgn-goal" className="block text-xs font-bold text-slate-200">
          Learning Goal
        </label>
        <textarea
          id="asgn-goal"
          rows={2}
          required
          minLength={10}
          maxLength={400}
          value={state.goal}
          onChange={(e) => dispatch({ type: "setField", field: "goal", value: e.target.value })}
          className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-sm text-slate-100 focus:border-cyan-400"
        />
      </div>

      <div>
        <label htmlFor="asgn-steps" className="block text-xs font-bold text-slate-200">
          Guided Steps (one per line, min 4 chars each, up to 5)
        </label>
        <textarea
          id="asgn-steps"
          rows={3}
          required
          minLength={4}
          value={state.stepsText}
          onChange={(e) =>
            dispatch({ type: "setField", field: "stepsText", value: e.target.value })
          }
          className="mt-1 w-full rounded-lg border border-slate-500 bg-slate-950 px-3 py-1.5 text-sm text-slate-100 focus:border-cyan-400"
        />
      </div>

      <div>
        <label htmlFor="asgn-explore" className="block text-xs font-bold text-slate-200">
          Exploration Question
        </label>
        <input
          id="asgn-explore"
          type="text"
          required
          minLength={8}
          maxLength={300}
          value={state.explorationPrompt}
          onChange={(e) =>
            dispatch({ type: "setField", field: "explorationPrompt", value: e.target.value })
          }
          className="mt-1 w-full rounded-lg border border-slate-500 bg-slate-950 px-3 py-1.5 text-sm text-slate-100 focus:border-cyan-400"
        />
      </div>

      <div className="space-y-2 rounded-xl border border-indigo-400/50 bg-indigo-950/35 p-3">
        <p className="text-xs font-bold text-indigo-200">Custom Knowledge Check Question</p>
        <div>
          <label htmlFor="asgn-q" className="block text-xs font-semibold text-slate-200">
            Question Prompt
          </label>
          <input
            id="asgn-q"
            type="text"
            required
            minLength={8}
            maxLength={260}
            value={state.checkQuestion}
            onChange={(e) =>
              dispatch({ type: "setField", field: "checkQuestion", value: e.target.value })
            }
            className="mt-1 w-full rounded-lg border border-slate-500 bg-slate-950 px-2.5 py-1.5 text-sm text-slate-100"
          />
        </div>

        <div className="grid gap-2 sm:grid-cols-2">
          {([0, 1, 2, 3] as const).map((idx) => (
            <div key={`opt-${idx}`}>
              <label
                htmlFor={`asgn-opt-${idx}`}
                className="block text-xs font-semibold text-slate-200"
              >
                Option {String.fromCharCode(65 + idx)}
              </label>
              <input
                id={`asgn-opt-${idx}`}
                type="text"
                required
                maxLength={140}
                value={state.options[idx]}
                onChange={(e) => dispatch({ type: "setOption", index: idx, value: e.target.value })}
                className="mt-0.5 w-full rounded-lg border border-slate-500 bg-slate-950 px-2.5 py-1 text-xs text-slate-100"
              />
            </div>
          ))}
        </div>

        <div className="grid gap-2 sm:grid-cols-2">
          <div>
            <label htmlFor="asgn-correct" className="block text-xs font-semibold text-slate-200">
              Correct Option
            </label>
            <select
              id="asgn-correct"
              value={state.correctIndex}
              onChange={(e) =>
                dispatch({ type: "setField", field: "correctIndex", value: Number(e.target.value) })
              }
              className="mt-0.5 w-full rounded-lg border border-slate-500 bg-slate-950 px-2.5 py-1 text-xs font-semibold text-slate-100"
            >
              <option value={0} className="bg-slate-950 text-slate-100">
                Option A
              </option>
              <option value={1} className="bg-slate-950 text-slate-100">
                Option B
              </option>
              <option value={2} className="bg-slate-950 text-slate-100">
                Option C
              </option>
              <option value={3} className="bg-slate-950 text-slate-100">
                Option D
              </option>
            </select>
          </div>
          <div>
            <label htmlFor="asgn-hint" className="block text-xs font-semibold text-slate-200">
              Student Hint
            </label>
            <input
              id="asgn-hint"
              type="text"
              required
              minLength={4}
              maxLength={220}
              value={state.checkHint}
              onChange={(e) =>
                dispatch({ type: "setField", field: "checkHint", value: e.target.value })
              }
              className="mt-0.5 w-full rounded-lg border border-slate-500 bg-slate-950 px-2.5 py-1 text-xs text-slate-100"
            />
          </div>
        </div>

        <div>
          <label htmlFor="asgn-expl" className="block text-xs font-semibold text-slate-200">
            Explanation
          </label>
          <input
            id="asgn-expl"
            type="text"
            required
            minLength={4}
            maxLength={300}
            value={state.checkExplanation}
            onChange={(e) =>
              dispatch({ type: "setField", field: "checkExplanation", value: e.target.value })
            }
            className="mt-0.5 w-full rounded-lg border border-slate-500 bg-slate-950 px-2.5 py-1 text-xs text-slate-100"
          />
        </div>
      </div>

      <button
        type="submit"
        className="w-full rounded-lg bg-cyan-400 px-4 py-2.5 text-sm font-bold text-slate-950 shadow-sm shadow-cyan-500/20 hover:bg-cyan-300"
      >
        Save &amp; Generate Shareable Assignment Link
      </button>
    </form>
  );
}
