"use client";

import { memo } from "react";
import type { LabSlug } from "@/types/lab";

/**
 * Decorative mini oscilloscope SVG preview rendered on Concept Library Bento cards.
 * Pure SVG geometry & CSS keyframe classes — zero inline style props under strict CSP.
 */
export const ConceptThumbnail = memo(function ConceptThumbnail({ slug }: { slug: LabSlug }) {
  return (
    <div
      aria-hidden="true"
      className="oscilloscope-stage relative overflow-hidden rounded-xl border border-slate-800/90 px-3 py-2.5"
    >
      {slug === "sorting" ? (
        <svg viewBox="0 0 240 80" className="h-20 w-full">
          {[
            { x: 18, h: 20, fill: "#34d399" },
            { x: 42, h: 30, fill: "#34d399" },
            { x: 66, h: 38, fill: "#34d399" },
            { x: 90, h: 48, fill: "#475569" },
            { x: 114, h: 58, fill: "#22d3ee", pulse: true },
            { x: 138, h: 28, fill: "#fbbf24", pulse: true },
            { x: 162, h: 64, fill: "#475569" },
            { x: 186, h: 70, fill: "#475569" },
            { x: 210, h: 74, fill: "#475569" },
          ].map((bar, idx) => (
            <rect
              key={idx}
              x={bar.x}
              y={76 - bar.h}
              width="14"
              height={bar.h}
              rx="3"
              fill={bar.fill}
              className={bar.pulse ? "animate-mw-pulse-subtle" : undefined}
            />
          ))}
          <path
            d="M 24 54 Q 95 22 216 10"
            fill="none"
            stroke="#22d3ee"
            strokeWidth="1.5"
            strokeDasharray="4 4"
            className="animate-mw-dash"
          />
        </svg>
      ) : null}

      {slug === "searching" ? (
        <svg viewBox="0 0 240 80" className="h-20 w-full">
          {[12, 38, 64, 90, 116, 142, 168, 194].map((x, idx) => {
            const active = idx === 4;
            const discarded = idx < 2;
            return (
              <rect
                key={idx}
                x={x}
                y="26"
                width="22"
                height="26"
                rx="4"
                fill={active ? "#22d3ee" : discarded ? "#0f172a" : "#1e293b"}
                stroke={active ? "#67e8f9" : discarded ? "#475569" : "#64748b"}
                strokeWidth={active ? "2" : "1.2"}
                className={active ? "animate-mw-pulse-subtle" : undefined}
              />
            );
          })}
          <path
            d="M 60 18 L 60 12 L 194 12 L 194 18"
            fill="none"
            stroke="#34d399"
            strokeWidth="1.6"
          />
          <path d="M 127 4 L 127 22" stroke="#22d3ee" strokeWidth="2" />
          <polygon points="122,19 132,19 127,25" fill="#22d3ee" />
          <text x="64" y="68" fill="#34d399" className="font-mono text-[9px] font-bold">
            low
          </text>
          <text x="119" y="68" fill="#22d3ee" className="font-mono text-[9px] font-bold">
            mid
          </text>
          <text x="180" y="68" fill="#34d399" className="font-mono text-[9px] font-bold">
            high
          </text>
        </svg>
      ) : null}

      {slug === "pathfinding" ? (
        <svg viewBox="0 0 240 80" className="h-20 w-full">
          {Array.from({ length: 4 }).map((_, r) =>
            Array.from({ length: 8 }).map((__, c) => {
              const key = `${r}-${c}`;
              const isStart = r === 2 && c === 1;
              const isGoal = r === 1 && c === 6;
              const isWall = (r === 1 && c === 3) || (r === 2 && c === 3);
              const isVisited =
                (r === 2 && c === 2) || (r === 3 && c === 2) || (r === 0 && c === 4);
              const fill = isStart
                ? "#22d3ee"
                : isGoal
                  ? "#34d399"
                  : isWall
                    ? "#020617"
                    : isVisited
                      ? "#164e63"
                      : "#1e293b";
              return (
                <rect
                  key={key}
                  x={44 + c * 20}
                  y={8 + r * 17}
                  width="16"
                  height="14"
                  rx="3"
                  fill={fill}
                  stroke={isWall ? "#94a3b8" : "#64748b"}
                  strokeWidth="1"
                />
              );
            }),
          )}
          <path
            d="M 72 49 L 92 49 L 92 15 L 152 15 L 172 32"
            fill="none"
            stroke="#34d399"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray="6 4"
            className="animate-mw-dash"
          />
        </svg>
      ) : null}

      {slug === "recursion-dp" ? (
        <svg viewBox="0 0 240 80" className="h-20 w-full">
          <g stroke="#64748b" strokeWidth="1.5">
            <line x1="120" y1="18" x2="72" y2="42" />
            <line
              x1="120"
              y1="18"
              x2="168"
              y2="42"
              stroke="#34d399"
              strokeDasharray="4 3"
              className="animate-mw-dash"
            />
            <line x1="72" y1="42" x2="46" y2="66" />
            <line x1="72" y1="42" x2="98" y2="66" />
          </g>
          {[
            { x: 120, y: 18, fill: "#22d3ee", stroke: "#67e8f9" },
            { x: 72, y: 42, fill: "#1e293b", stroke: "#38bdf8" },
            { x: 168, y: 42, fill: "#064e3b", stroke: "#34d399", hit: true },
            { x: 46, y: 66, fill: "#1e293b", stroke: "#64748b" },
            { x: 98, y: 66, fill: "#064e3b", stroke: "#34d399", hit: true },
          ].map((node, i) => (
            <circle
              key={i}
              cx={node.x}
              cy={node.y}
              r="9"
              fill={node.fill}
              stroke={node.stroke}
              strokeWidth="2"
              className={node.hit ? "animate-mw-pulse-subtle" : undefined}
            />
          ))}
        </svg>
      ) : null}

      {slug === "trees" ? (
        <svg viewBox="0 0 240 80" className="h-20 w-full">
          <g stroke="#64748b" strokeWidth="1.6">
            <line x1="120" y1="18" x2="76" y2="44" />
            <line x1="120" y1="18" x2="164" y2="44" />
            <line x1="76" y1="44" x2="54" y2="66" />
            <line x1="164" y1="44" x2="188" y2="66" />
          </g>
          <path
            d="M 146 22 Q 178 14 186 38"
            fill="none"
            stroke="#fbbf24"
            strokeWidth="1.8"
            strokeDasharray="3 3"
            className="animate-mw-dash"
          />
          {[
            { x: 120, y: 18, t: "40", c: "#22d3ee", fg: "#020617" },
            { x: 76, y: 44, t: "20", c: "#1e293b", fg: "#e2e8f0" },
            { x: 164, y: 44, t: "60", c: "#fbbf24", fg: "#020617" },
            { x: 54, y: 66, t: "10", c: "#064e3b", fg: "#6ee7b7" },
            { x: 188, y: 66, t: "80", c: "#1e293b", fg: "#e2e8f0" },
          ].map((n, i) => (
            <g key={i}>
              <circle cx={n.x} cy={n.y} r="10" fill={n.c} stroke="#64748b" strokeWidth="1.5" />
              <text
                x={n.x}
                y={n.y + 3.5}
                textAnchor="middle"
                fill={n.fg}
                className="font-mono text-[9px] font-bold"
              >
                {n.t}
              </text>
            </g>
          ))}
        </svg>
      ) : null}

      {slug === "cache" ? (
        <svg viewBox="0 0 240 80" className="h-20 w-full">
          {[
            { y: 12, label: "HIT", bg: "#064e3b", border: "#34d399", text: "#a7f3d0" },
            { y: 31, label: "HIT", bg: "#064e3b", border: "#34d399", text: "#a7f3d0" },
            { y: 50, label: "MISS", bg: "#4c0519", border: "#fb7185", text: "#fecdd3" },
          ].map((row, idx) => (
            <g key={idx}>
              <rect
                x="32"
                y={row.y}
                width="64"
                height="15"
                rx="4"
                fill={row.bg}
                stroke={row.border}
                strokeWidth="1.5"
              />
              <text
                x="64"
                y={row.y + 10.5}
                textAnchor="middle"
                fill={row.text}
                className="font-mono text-[9px] font-bold"
              >
                {row.label}
              </text>
            </g>
          ))}
          <path
            d="M 104 38 L 140 38"
            stroke="#22d3ee"
            strokeWidth="2"
            strokeDasharray="4 3"
            className="animate-mw-dash"
          />
          <rect
            x="146"
            y="14"
            width="62"
            height="50"
            rx="6"
            fill="#1e293b"
            stroke="#22d3ee"
            strokeWidth="1.5"
          />
          <line x1="154" y1="30" x2="200" y2="30" stroke="#475569" strokeWidth="2" />
          <line x1="154" y1="42" x2="200" y2="42" stroke="#34d399" strokeWidth="2" />
          <line x1="154" y1="54" x2="188" y2="54" stroke="#fbbf24" strokeWidth="2" />
        </svg>
      ) : null}
    </div>
  );
});
