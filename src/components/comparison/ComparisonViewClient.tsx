"use client";

import { ArrowRightLeft, Check, Copy } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { LineChart } from "@/components/simulation/LineChart";
import { ParameterControl } from "@/components/simulation/ParameterControl";
import { useLabProgress } from "@/hooks/useLabProgress";
import { decodeParamsToken, encodeParamsToken } from "@/lib/assignments/codec";
import {
  ALL_LABS,
  evaluateLabSimulation,
  getLabDefinition,
  isLabSlug,
  sanitizeLabParams,
} from "@/lib/labs/registry";
import { explainSimulationDelta, formatMetricDeltaBadge } from "@/lib/learning/explainDelta";
import { saveComparisonSlot } from "@/lib/storage/progressStore";
import { copyToClipboard } from "@/lib/utils/browserActions";
import type { LabSlug } from "@/types/lab";

interface ComparisonViewClientProps {
  initialSlug?: string;
  initialAToken?: string;
  initialBToken?: string;
}

export function ComparisonViewClient({
  initialSlug,
  initialAToken,
  initialBToken,
}: ComparisonViewClientProps) {
  const progress = useLabProgress();
  const startingSlug: LabSlug = initialSlug && isLabSlug(initialSlug) ? initialSlug : "sorting";

  const [slug, setSlug] = useState<LabSlug>(startingSlug);
  const lab = getLabDefinition(slug) ?? ALL_LABS[0];

  const [draftA, setDraftA] = useState<Record<string, unknown> | null>(() =>
    initialAToken ? decodeParamsToken(startingSlug, initialAToken) : null,
  );
  const [draftB, setDraftB] = useState<Record<string, unknown> | null>(() =>
    initialBToken ? decodeParamsToken(startingSlug, initialBToken) : null,
  );
  const [presetAId, setPresetAId] = useState("");
  const [presetBId, setPresetBId] = useState("");

  const [copied, setCopied] = useState(false);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  // Hydrate saved Slot A/B cleanly from progress unless overridden by URL token or local edit
  const savedComp = progress.savedComparisons[slug];
  const paramsA = useMemo(
    () =>
      draftA ??
      sanitizeLabParams(slug, savedComp?.slotA ?? lab?.presets[0]?.params ?? lab?.defaultParams),
    [draftA, lab, savedComp?.slotA, slug],
  );
  const paramsB = useMemo(
    () =>
      draftB ??
      sanitizeLabParams(slug, savedComp?.slotB ?? lab?.presets[1]?.params ?? lab?.defaultParams),
    [draftB, lab, savedComp?.slotB, slug],
  );

  const handleSelectLab = (nextSlug: LabSlug) => {
    const nextLab = getLabDefinition(nextSlug) ?? ALL_LABS[0];
    if (!nextLab) return;
    setSlug(nextSlug);
    setDraftA(null);
    setDraftB(null);
    setPresetAId("");
    setPresetBId("");
  };

  const traceA = useMemo(() => evaluateLabSimulation(slug, paramsA), [slug, paramsA]);
  const traceB = useMemo(() => evaluateLabSimulation(slug, paramsB), [slug, paramsB]);
  const delta = useMemo(() => explainSimulationDelta(traceA, traceB), [traceA, traceB]);

  const combinedChartSeries = useMemo(() => {
    const seriesA = traceA.chartSeries[0];
    const seriesB = traceB.chartSeries[0];
    const list = [];
    if (seriesA) {
      list.push({
        ...seriesA,
        id: "config-a",
        label: `Config A (${seriesA.label})`,
        color: "#1d4ed8",
        strokeDasharray: undefined,
      });
    }
    if (seriesB) {
      list.push({
        ...seriesB,
        id: "config-b",
        label: `Config B (${seriesB.label})`,
        color: "#0f766e",
        strokeDasharray: "6 4",
      });
    }
    return list;
  }, [traceA.chartSeries, traceB.chartSeries]);

  const handleCopyCompareLink = async () => {
    if (typeof window === "undefined") return;
    const tokA = encodeParamsToken(slug, paramsA);
    const tokB = encodeParamsToken(slug, paramsB);
    const url = `${window.location.origin}/compare?slug=${slug}&a=${tokA}&b=${tokB}`;
    const ok = await copyToClipboard(url);
    if (ok) {
      setCopied(true);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopied(false), 2000);
    }
  };

  if (!lab) return null;

  return (
    <div className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:px-6">
      <div className="animate-mw-fade-up flex flex-col justify-between gap-3 rounded-2xl border border-slate-700/80 bg-slate-900/90 p-5 shadow-xl sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-bold text-white sm:text-2xl">
            Side-by-Side Variable Comparator (Config A vs. Config B)
          </h1>
          <p className="mt-0.5 text-sm text-slate-300">
            Isolate one CS variable at a time and observe the exact metric and Big-O delta.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="compare-lab-select" className="sr-only">
            Select simulation lab
          </label>
          <select
            id="compare-lab-select"
            value={slug}
            onChange={(e) => handleSelectLab(e.target.value as LabSlug)}
            className="rounded-lg border border-slate-500 bg-slate-950 px-3 py-2 text-sm font-semibold text-slate-100"
          >
            {ALL_LABS.map((l) => (
              <option key={l.slug} value={l.slug} className="bg-slate-950 text-slate-100">
                {l.title}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => void handleCopyCompareLink()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-500 bg-slate-800 px-3 py-2 text-xs font-bold text-slate-100 hover:border-cyan-400/70 hover:bg-slate-700"
          >
            {copied ? (
              <Check className="h-4 w-4 text-emerald-400" aria-hidden="true" />
            ) : (
              <Copy className="h-4 w-4" aria-hidden="true" />
            )}
            {copied ? "Comparison Copied" : "Share A vs B"}
          </button>
        </div>
      </div>

      {/* Config A & Config B Panels */}
      <div className="grid gap-4 lg:grid-cols-2">
        <section
          aria-label="Configuration A"
          className="space-y-3 rounded-2xl border border-cyan-400/45 bg-slate-900/90 p-4 shadow-xl"
        >
          <div className="flex items-center justify-between border-b border-slate-800 pb-2">
            <h2 className="text-base font-bold text-cyan-200">Configuration A (Baseline)</h2>
            <select
              aria-label="Load preset into Configuration A"
              value={presetAId}
              onChange={(e) => {
                const nextId = e.target.value;
                const preset = lab.presets.find((p) => p.id === nextId);
                if (preset) {
                  const nextParams = sanitizeLabParams(slug, preset.params);
                  setPresetAId(nextId);
                  setDraftA(nextParams);
                  saveComparisonSlot(slug, "slotA", nextParams);
                }
              }}
              className="rounded-lg border border-slate-500 bg-slate-950 px-2.5 py-1 text-xs font-semibold text-slate-200"
            >
              <option value="" disabled className="bg-slate-950 text-slate-400">
                Load Preset...
              </option>
              {lab.presets.map((p) => (
                <option key={p.id} value={p.id} className="bg-slate-950 text-slate-100">
                  {p.label}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-2">
            {lab.parameters.map((spec) => (
              <ParameterControl
                key={`a-${spec.key}`}
                idPrefix="cmp-a"
                spec={spec}
                value={paramsA[spec.key]}
                allParams={paramsA}
                onChange={(k, v) => {
                  const nextParams = sanitizeLabParams(slug, { ...(draftA ?? paramsA), [k]: v });
                  setPresetAId("");
                  setDraftA(nextParams);
                  saveComparisonSlot(slug, "slotA", nextParams);
                }}
              />
            ))}
          </div>
          <p className="rounded-xl border border-cyan-400/45 bg-cyan-950/45 p-2.5 text-xs font-semibold text-cyan-100">
            Outcome A: {traceA.finalOutcomeSummary}
          </p>
        </section>

        <section
          aria-label="Configuration B"
          className="space-y-3 rounded-2xl border border-emerald-400/45 bg-slate-900/90 p-4 shadow-xl"
        >
          <div className="flex items-center justify-between border-b border-slate-800 pb-2">
            <h2 className="text-base font-bold text-emerald-200">Configuration B (Experiment)</h2>
            <select
              aria-label="Load preset into Configuration B"
              value={presetBId}
              onChange={(e) => {
                const nextId = e.target.value;
                const preset = lab.presets.find((p) => p.id === nextId);
                if (preset) {
                  const nextParams = sanitizeLabParams(slug, preset.params);
                  setPresetBId(nextId);
                  setDraftB(nextParams);
                  saveComparisonSlot(slug, "slotB", nextParams);
                }
              }}
              className="rounded-lg border border-slate-500 bg-slate-950 px-2.5 py-1 text-xs font-semibold text-slate-200"
            >
              <option value="" disabled className="bg-slate-950 text-slate-400">
                Load Preset...
              </option>
              {lab.presets.map((p) => (
                <option key={p.id} value={p.id} className="bg-slate-950 text-slate-100">
                  {p.label}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-2">
            {lab.parameters.map((spec) => (
              <ParameterControl
                key={`b-${spec.key}`}
                idPrefix="cmp-b"
                spec={spec}
                value={paramsB[spec.key]}
                allParams={paramsB}
                onChange={(k, v) => {
                  const nextParams = sanitizeLabParams(slug, { ...(draftB ?? paramsB), [k]: v });
                  setPresetBId("");
                  setDraftB(nextParams);
                  saveComparisonSlot(slug, "slotB", nextParams);
                }}
              />
            ))}
          </div>
          <p className="rounded-xl border border-emerald-400/35 bg-emerald-950/45 p-2.5 text-xs font-semibold text-emerald-100">
            Outcome B: {traceB.finalOutcomeSummary}
          </p>
        </section>
      </div>

      {/* Causal Comparison Summary & Accessible Table */}
      <section className="space-y-4 rounded-2xl border border-slate-700/80 bg-slate-900/90 p-4 shadow-xl">
        <div className="flex items-center gap-2">
          <ArrowRightLeft className="h-5 w-5 text-cyan-300" aria-hidden="true" />
          <h2 className="text-base font-bold text-white">
            Causal Difference Analysis ({delta.headline})
          </h2>
        </div>
        <p className="text-sm font-medium text-slate-200">{delta.causalExplanation}</p>

        <div
          tabIndex={0}
          role="region"
          aria-label="Config A vs Config B metric comparison table"
          className="overflow-x-auto rounded-lg"
        >
          <table className="w-full border-collapse text-left text-xs sm:text-sm">
            <caption className="mb-2 text-left text-xs font-bold uppercase tracking-wide text-slate-300">
              Metric Comparison: Config A vs. Config B
            </caption>
            <thead>
              <tr className="border-b border-slate-700 bg-slate-950">
                <th scope="col" className="px-3 py-2 font-bold text-slate-200">
                  Metric
                </th>
                <th scope="col" className="px-3 py-2 font-bold text-cyan-200">
                  Config A
                </th>
                <th scope="col" className="px-3 py-2 font-bold text-emerald-200">
                  Config B
                </th>
                <th scope="col" className="px-3 py-2 font-bold text-slate-200">
                  Difference (B − A)
                </th>
              </tr>
            </thead>
            <tbody>
              {delta.metricDeltas.map((m) => {
                const badge = formatMetricDeltaBadge(m);
                return (
                  <tr key={m.key} className="border-b border-slate-800 hover:bg-slate-800/40">
                    <td className="px-3 py-2 font-semibold text-slate-100">{m.label}</td>
                    <td className="px-3 py-2 font-mono text-slate-200">{m.before}</td>
                    <td className="px-3 py-2 font-mono text-slate-200">{m.after}</td>
                    <td className={`px-3 py-2 font-mono font-bold ${badge.colorClass}`}>
                      {badge.text}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <LineChart
          title="Overlaid Primary Operations Curve: Config A vs. Config B"
          xLabel="Execution Step"
          yLabel="Operations"
          series={combinedChartSeries}
        />
      </section>
    </div>
  );
}
