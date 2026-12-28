"use client";

import { useId, useMemo, useState } from "react";
import { useAppearance } from "@/context/AppearanceContext";
import type { SavedSessionRecord } from "@/lib/types";

interface ClarityTrendChartProps {
  sessions: SavedSessionRecord[];
}

function formatAxisDate(timestamp: number): string {
  try {
    return new Intl.DateTimeFormat(undefined, {
      month: "short",
      day: "numeric",
    }).format(new Date(timestamp));
  } catch {
    return "";
  }
}

export function ClarityTrendChart({ sessions }: ClarityTrendChartProps) {
  const { appearance } = useAppearance();
  const lineGradId = useId();
  const areaGradId = useId();
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const chartPalette =
    appearance === "white"
        ? {
            lineStart: "#6D28D9",
            lineEnd: "#9333EA",
            areaColor: "#6D28D9",
            gridStroke: "rgba(17, 13, 31, 0.09)",
            axisFill: "#524B66",
            dotStroke: "#FFFFFF",
            dotActive: "#7E22CE",
            dotBase: "#6D28D9",
          }
        : {
            lineStart: "#7C3AED",
            lineEnd: "#D946EF",
            areaColor: "#7C3AED",
            gridStroke: "rgba(255,255,255,0.06)",
            axisFill: "#94A3B8",
            dotStroke: "#0D0916",
            dotActive: "#D946EF",
            dotBase: "#7C3AED",
          };

  // Chronological oldest -> newest (up to latest 16 sessions)
  const pointsData = useMemo(() => {
    return [...sessions]
      .sort((a, b) => a.createdAt - b.createdAt)
      .slice(-16);
  }, [sessions]);

  if (pointsData.length === 0) {
    return (
      <div className="flex h-48 flex-col items-center justify-center rounded-xl border border-dashed border-white/[0.08] bg-[#0D0916]/50 text-center">
        <p className="text-sm font-medium text-[#F8FAFC]">
          No trend data yet
        </p>
        <p className="mt-1 max-w-xs text-xs text-[#94A3B8]">
          Complete your first graded session to plot your Clarity Score
          progression over time.
        </p>
      </div>
    );
  }

  const width = 680;
  const height = 210;
  const padLeft = 36;
  const padRight = 20;
  const padTop = 18;
  const padBottom = 32;
  const innerW = width - padLeft - padRight;
  const innerH = height - padTop - padBottom;

  const coords = pointsData.map((session, idx) => {
    const x =
      pointsData.length === 1
        ? padLeft + innerW / 2
        : padLeft + (idx / (pointsData.length - 1)) * innerW;
    const score = Math.max(
      0,
      Math.min(100, session.clarityReport.clarity_score),
    );
    const y = padTop + innerH - (score / 100) * innerH;
    return { x, y, score, session };
  });

  const linePath = coords
    .map((pt, idx) => `${idx === 0 ? "M" : "L"} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
    .join(" ");

  const areaPath =
    coords.length > 1
      ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(padTop + innerH).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padTop + innerH).toFixed(1)} Z`
      : "";

  const activePoint =
    hoveredIdx !== null && coords[hoveredIdx]
      ? coords[hoveredIdx]
      : coords[coords.length - 1];

  return (
    <div className="space-y-3">
      {/* Compact Active Point Readout */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-[#D946EF]" />
          <span className="font-semibold text-[#F8FAFC]">
            {activePoint.session.topic}
          </span>
          <span className="text-[#94A3B8]">
            Round {activePoint.session.roundNumber} •{" "}
            {formatAxisDate(activePoint.session.createdAt)}
          </span>
        </div>
        <span className="font-mono text-sm font-bold text-[#F8FAFC]">
          {activePoint.score}
          <span className="text-[11px] font-normal text-[#94A3B8]">/100</span>
        </span>
      </div>

      {/* Responsive SVG Area/Line Chart */}
      <div className="w-full overflow-x-auto">
        <svg
          role="img"
          aria-label={`Clarity score trend across ${pointsData.length} sessions`}
          viewBox={`0 0 ${width} ${height}`}
          className="h-52 w-full min-w-[380px]"
        >
          <defs>
            <linearGradient id={lineGradId} x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor={chartPalette.lineStart} />
              <stop offset="100%" stopColor={chartPalette.lineEnd} />
            </linearGradient>
            <linearGradient id={areaGradId} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor={chartPalette.areaColor} stopOpacity="0.24" />
              <stop offset="100%" stopColor={chartPalette.areaColor} stopOpacity="0" />
            </linearGradient>
          </defs>

          {/* Horizontal Y-Axis Gridlines */}
          {[0, 25, 50, 75, 100].map((tick) => {
            const y = padTop + innerH - (tick / 100) * innerH;
            return (
              <g key={tick}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke={chartPalette.gridStroke}
                  strokeWidth="1"
                />
                <text
                  x={padLeft - 8}
                  y={y + 3.5}
                  textAnchor="end"
                  fill={chartPalette.axisFill}
                  fontSize="10"
                  fontFamily="var(--font-mono)"
                >
                  {tick}
                </text>
              </g>
            );
          })}

          {/* Area Fill */}
          {areaPath && <path d={areaPath} fill={`url(#${areaGradId})`} />}

          {/* Trend Line */}
          {coords.length > 1 && (
            <path
              d={linePath}
              fill="none"
              stroke={`url(#${lineGradId})`}
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {/* Data Points & X-Axis Labels */}
          {coords.map((pt, idx) => {
            const isHighlighted =
              hoveredIdx === idx ||
              (hoveredIdx === null && idx === coords.length - 1);
            const showLabel =
              coords.length <= 7 ||
              idx === 0 ||
              idx === coords.length - 1 ||
              idx % Math.ceil(coords.length / 6) === 0;

            return (
              <g key={pt.session.id}>
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={isHighlighted ? 5.5 : 3.75}
                  fill={
                    isHighlighted
                      ? chartPalette.dotActive
                      : chartPalette.dotBase
                  }
                  stroke={chartPalette.dotStroke}
                  strokeWidth="2"
                  className="cursor-pointer transition-all"
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                />
                {/* Larger invisible hit area for effortless hovering */}
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r="14"
                  fill="transparent"
                  className="cursor-pointer"
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                />
                {showLabel && (
                  <text
                    x={pt.x}
                    y={height - 10}
                    textAnchor="middle"
                    fill={chartPalette.axisFill}
                    fontSize="10"
                    fontFamily="var(--font-mono)"
                  >
                    {formatAxisDate(pt.session.createdAt)}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
