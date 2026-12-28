"use client";

import { useReducedMotion } from "framer-motion";
import { STUDIO_CONFIG } from "@/config/studioConfig";

interface SnowflakeSpec {
  left: string;
  size: number;
  duration: string;
  delay: string;
  opacity: number;
  driftClass: "ascent-snow-drift-a" | "ascent-snow-drift-b";
  kind?: "dot" | "gold" | "crystal";
}

const SNOWFLAKES: readonly SnowflakeSpec[] = [
  { left: "3%", size: 4, duration: "13s", delay: "-2s", opacity: 0.65, driftClass: "ascent-snow-drift-a", kind: "dot" },
  { left: "9%", size: 11, duration: "16.5s", delay: "-8s", opacity: 0.48, driftClass: "ascent-snow-drift-b", kind: "crystal" },
  { left: "15%", size: 4.5, duration: "14s", delay: "-5s", opacity: 0.58, driftClass: "ascent-snow-drift-a", kind: "dot" },
  { left: "21%", size: 3, duration: "18.5s", delay: "-11s", opacity: 0.42, driftClass: "ascent-snow-drift-b", kind: "dot" },
  { left: "28%", size: 3.5, duration: "15s", delay: "-3.5s", opacity: 0.55, driftClass: "ascent-snow-drift-a", kind: "gold" },
  { left: "34%", size: 12, duration: "14.5s", delay: "-9s", opacity: 0.5, driftClass: "ascent-snow-drift-b", kind: "crystal" },
  { left: "41%", size: 3.5, duration: "17.5s", delay: "-1.5s", opacity: 0.45, driftClass: "ascent-snow-drift-a", kind: "dot" },
  { left: "49%", size: 4, duration: "13.5s", delay: "-6.5s", opacity: 0.58, driftClass: "ascent-snow-drift-b", kind: "dot" },
  { left: "56%", size: 10, duration: "19s", delay: "-13s", opacity: 0.44, driftClass: "ascent-snow-drift-a", kind: "crystal" },
  { left: "63%", size: 4, duration: "13s", delay: "-4s", opacity: 0.58, driftClass: "ascent-snow-drift-b", kind: "gold" },
  { left: "70%", size: 3.5, duration: "16s", delay: "-10s", opacity: 0.48, driftClass: "ascent-snow-drift-a", kind: "dot" },
  { left: "76%", size: 12, duration: "15.5s", delay: "-2.5s", opacity: 0.5, driftClass: "ascent-snow-drift-b", kind: "crystal" },
  { left: "83%", size: 4.5, duration: "12s", delay: "-7.5s", opacity: 0.62, driftClass: "ascent-snow-drift-a", kind: "dot" },
  { left: "90%", size: 3.5, duration: "15s", delay: "-12s", opacity: 0.5, driftClass: "ascent-snow-drift-b", kind: "gold" },
  { left: "96%", size: 10, duration: "17s", delay: "-4.5s", opacity: 0.46, driftClass: "ascent-snow-drift-a", kind: "crystal" },
];

interface WinterSnowfallProps {
  /** Dimmed on /studio so drawing & reading stay 100% distraction-free */
  subtle?: boolean;
}

/**
 * Refined, Google-grade GPU-composited winter snowfall overlay combining
 * soft bokeh snow dots, warm gold glints, and crystalline 6-point snowflakes.
 * Controlled by `STUDIO_CONFIG.seasonalTheme.christmasEnabled` for instant post-holiday toggle.
 */
export function WinterSnowfall({ subtle = false }: WinterSnowfallProps) {
  const prefersReduced = useReducedMotion();

  if (!STUDIO_CONFIG.seasonalTheme.christmasEnabled || prefersReduced) {
    return null;
  }

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none fixed inset-0 z-30 overflow-hidden transition-opacity duration-500 ${
        subtle ? "opacity-45" : "opacity-90"
      }`}
    >
      {SNOWFLAKES.map((flake, idx) =>
        flake.kind === "crystal" ? (
          <svg
            key={idx}
            viewBox="0 0 24 24"
            width={flake.size}
            height={flake.size}
            className={`ascent-snowflake-crystal ${flake.driftClass}`}
            style={{
              left: flake.left,
              opacity: flake.opacity,
              animationDuration: flake.duration,
              animationDelay: flake.delay,
            }}
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
          >
            <line x1="12" y1="2" x2="12" y2="22" />
            <line x1="3.34" y1="7" x2="20.66" y2="17" />
            <line x1="20.66" y1="7" x2="3.34" y2="17" />
            <circle cx="12" cy="12" r="2" fill="currentColor" stroke="none" />
          </svg>
        ) : (
          <span
            key={idx}
            className={`ascent-snowflake ${flake.driftClass} ${
              flake.kind === "gold" ? "ascent-snowflake-gold" : ""
            }`}
            style={{
              left: flake.left,
              width: flake.size,
              height: flake.size,
              opacity: flake.opacity,
              animationDuration: flake.duration,
              animationDelay: flake.delay,
            }}
          />
        ),
      )}
    </div>
  );
}
