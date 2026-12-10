"use client";

import { Lock } from "lucide-react";
import { memo, useEffect, useState } from "react";
import type { ParameterSpec } from "@/types/lab";

interface ParameterControlProps {
  spec: ParameterSpec;
  value: unknown;
  allParams: Record<string, unknown>;
  idPrefix?: string;
  locked?: boolean;
  warningText?: string;
  onChange: (key: string, nextValue: unknown) => void;
}

export const ParameterControl = memo(function ParameterControl({
  spec,
  value,
  allParams,
  idPrefix,
  locked = false,
  warningText,
  onChange,
}: ParameterControlProps) {
  const [numberDraft, setNumberDraft] = useState<string | null>(null);
  const [numberError, setNumberError] = useState<string | null>(null);

  const committedNumber = Number(value ?? spec.defaultValue);

  useEffect(() => {
    setNumberDraft((prev) => {
      if (prev === null) return null;
      return Number(prev) === committedNumber ? prev : null;
    });
    setNumberError((prev) => (prev === null ? null : null));
  }, [committedNumber]);

  if (spec.visibleWhen) {
    const depVal = String(allParams[spec.visibleWhen.key] ?? "");
    if (spec.visibleWhen.equals !== undefined && depVal !== spec.visibleWhen.equals) {
      return null;
    }
    if (spec.visibleWhen.notEquals !== undefined && depVal === spec.visibleWhen.notEquals) {
      return null;
    }
  }

  const inputId = idPrefix ? `${idPrefix}-${spec.key}` : `param-${spec.key}`;
  const descId = `${inputId}-desc`;
  const describedByNumber = numberError ? `${descId} ${inputId}-num-err` : descId;
  const describedByText = warningText ? `${descId} ${inputId}-warning` : descId;

  return (
    <div className="rounded-xl border border-slate-600/80 bg-slate-950/75 p-3">
      <div className="flex items-start justify-between gap-2">
        <label htmlFor={inputId} className="text-xs font-bold text-slate-100">
          {spec.label}
        </label>
        {locked ? (
          <span className="inline-flex shrink-0 items-center gap-1 rounded border border-amber-400/50 bg-amber-950/70 px-1.5 py-0.5 text-[11px] font-semibold text-amber-200">
            <Lock className="h-3 w-3" aria-hidden="true" />
            Locked
          </span>
        ) : null}
      </div>
      <p id={descId} className="mt-0.5 text-xs text-slate-300">
        {spec.description}
      </p>

      {spec.kind === "select" ? (
        <select
          id={inputId}
          value={String(value ?? spec.defaultValue)}
          disabled={locked}
          aria-describedby={descId}
          onChange={(e) => onChange(spec.key, e.target.value)}
          className="mt-2 w-full rounded-lg border border-slate-500 bg-slate-900 px-2.5 py-1.5 text-sm font-medium text-slate-100 disabled:bg-slate-950 disabled:text-slate-400"
        >
          {spec.options.map((opt) => (
            <option key={opt.value} value={opt.value} className="bg-slate-950 text-slate-100">
              {opt.label}
            </option>
          ))}
        </select>
      ) : null}

      {spec.kind === "range" ? (
        <div className="mt-2 space-y-1.5">
          <div className="flex items-center gap-2">
            <input
              id={inputId}
              type="range"
              min={spec.min}
              max={spec.max}
              step={spec.step}
              disabled={locked}
              aria-describedby={descId}
              aria-valuetext={`${committedNumber}${spec.unit ? ` ${spec.unit}` : ""}`}
              value={committedNumber}
              onChange={(e) => onChange(spec.key, Number(e.target.value))}
              className="h-2 w-full cursor-pointer accent-cyan-400 disabled:cursor-not-allowed"
            />
            <span className="shrink-0 whitespace-nowrap rounded-md border border-slate-500 bg-slate-900 px-2.5 py-0.5 text-center font-mono text-xs font-bold text-cyan-200">
              {String(value ?? spec.defaultValue)}
              {spec.unit ? ` ${spec.unit}` : ""}
            </span>
          </div>
        </div>
      ) : null}

      {spec.kind === "number" ? (
        <>
          <input
            id={inputId}
            type="number"
            min={spec.min}
            max={spec.max}
            step={spec.step}
            disabled={locked}
            aria-invalid={numberError !== null}
            aria-describedby={describedByNumber}
            value={numberDraft ?? String(committedNumber)}
            onChange={(e) => {
              const raw = e.target.value;
              setNumberDraft(raw);
              if (raw.trim() === "") {
                setNumberError(`Enter a value between ${spec.min} and ${spec.max}.`);
                return;
              }
              const parsed = Number(raw);
              if (!Number.isInteger(parsed) || parsed < spec.min || parsed > spec.max) {
                setNumberError(`Must be an integer between ${spec.min} and ${spec.max}.`);
                return;
              }
              setNumberError(null);
              onChange(spec.key, parsed);
            }}
            onBlur={() => {
              setNumberDraft(null);
              setNumberError(null);
            }}
            className="mt-2 w-full rounded-lg border border-slate-500 bg-slate-900 px-2.5 py-1.5 font-mono text-sm font-semibold text-slate-100 disabled:bg-slate-950 disabled:text-slate-400"
          />
          {numberError ? (
            <p id={`${inputId}-num-err`} className="mt-1 text-[11px] font-semibold text-amber-200">
              {numberError}
            </p>
          ) : null}
        </>
      ) : null}

      {spec.kind === "boolean" ? (
        <label className="mt-2 inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-slate-100">
          <input
            id={inputId}
            type="checkbox"
            disabled={locked}
            aria-describedby={descId}
            checked={Boolean(value ?? spec.defaultValue)}
            onChange={(e) => onChange(spec.key, e.target.checked)}
            className="h-4 w-4 rounded border-slate-500 accent-cyan-400"
          />
          <span>{Boolean(value ?? spec.defaultValue) ? "Enabled" : "Disabled"}</span>
        </label>
      ) : null}

      {spec.kind === "text" ? (
        <>
          <input
            id={inputId}
            type="text"
            disabled={locked}
            maxLength={spec.maxLength}
            value={String(value ?? spec.defaultValue)}
            placeholder={spec.placeholder}
            aria-describedby={describedByText}
            onChange={(e) => onChange(spec.key, e.target.value)}
            className="mt-2 w-full rounded-lg border border-slate-500 bg-slate-900 px-2.5 py-1.5 font-mono text-xs text-slate-100 placeholder:text-slate-400 disabled:bg-slate-950 disabled:text-slate-400"
          />
          {warningText ? (
            <p
              id={`${inputId}-warning`}
              className="mt-1.5 rounded border border-amber-400/50 bg-amber-950/60 px-2 py-1 text-[11px] font-semibold text-amber-200"
            >
              {warningText}
            </p>
          ) : null}
        </>
      ) : null}
    </div>
  );
});
