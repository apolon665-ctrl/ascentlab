"use client";

import { useReducedMotion } from "framer-motion";
import { STUDIO_CONFIG } from "@/config/studioConfig";

interface RisingMote {
  left: string;
  top: string;
  size: number;
  delay: string;
  duration: string;
  color: string;
}

const RISING_MOTES: readonly RisingMote[] = [
  { left: "14%", top: "68%", size: 3, delay: "0s", duration: "7.2s", color: "#C4B5FD" },
  { left: "22%", top: "54%", size: 2.5, delay: "1.4s", duration: "8.4s", color: "#F5D0FE" },
  { left: "31%", top: "74%", size: 3.5, delay: "2.6s", duration: "6.8s", color: "#A855F7" },
  { left: "39%", top: "62%", size: 2, delay: "0.7s", duration: "7.8s", color: "#FFFFFF" },
  { left: "44%", top: "48%", size: 2.5, delay: "3.1s", duration: "6.4s", color: "#F5D0FE" },
  { left: "56%", top: "52%", size: 3, delay: "1.9s", duration: "7.5s", color: "#C4B5FD" },
  { left: "62%", top: "70%", size: 2, delay: "0.4s", duration: "8.2s", color: "#FFFFFF" },
  { left: "71%", top: "58%", size: 3, delay: "2.2s", duration: "6.9s", color: "#D946EF" },
  { left: "79%", top: "66%", size: 2.5, delay: "3.8s", duration: "7.6s", color: "#C4B5FD" },
  { left: "86%", top: "50%", size: 2, delay: "1.1s", duration: "8.6s", color: "#F5D0FE" },
];

interface CrystalSparkle {
  left: string;
  top: string;
  size: number;
  delay: string;
  duration: string;
}

const CRYSTAL_SPARKLES: readonly CrystalSparkle[] = [
  { left: "16%", top: "24%", size: 10, delay: "0s", duration: "2.6s" },
  { left: "82%", top: "20%", size: 12, delay: "0.9s", duration: "3.1s" },
  { left: "10%", top: "64%", size: 8, delay: "1.6s", duration: "2.8s" },
  { left: "86%", top: "66%", size: 9, delay: "0.4s", duration: "3.3s" },
  { left: "50%", top: "4%", size: 11, delay: "1.2s", duration: "2.9s" },
];

/**
 * Continuous 60fps GPU-composited ambient scene for the Home hero:
 * - Floating, gently tilting, shining faceted prism crystal with rotating light rays & orbiting sparkles
 * - Drifting aurora glow fields
 * - Rising ascent motes across the starry mountain sky
 */
export function HeroAmbientScene() {
  const prefersReduced = useReducedMotion();
  const isChristmas = STUDIO_CONFIG.seasonalTheme.christmasEnabled;

  return (
    <div
      aria-hidden="true"
      className="preserve-dark pointer-events-none absolute inset-0 z-[5] overflow-hidden"
    >
      {/* Drifting Ambient Aurora Fields (GPU transform-only) */}
      <div
        className={`absolute -left-24 -top-20 h-64 w-80 rounded-full opacity-35 ${
          prefersReduced ? "" : "ascent-aurora-left"
        }`}
        style={{
          background: isChristmas
            ? "radial-gradient(circle, rgba(56,189,248,0.34) 0%, rgba(124,58,237,0.28) 48%, transparent 74%)"
            : "radial-gradient(circle, rgba(124,58,237,0.45) 0%, rgba(168,85,247,0.16) 45%, transparent 72%)",
        }}
      />
      <div
        className={`absolute -right-24 -top-16 h-64 w-80 rounded-full opacity-35 ${
          prefersReduced ? "" : "ascent-aurora-right"
        }`}
        style={{
          background: isChristmas
            ? "radial-gradient(circle, rgba(251,191,36,0.26) 0%, rgba(217,70,239,0.24) 46%, transparent 74%)"
            : "radial-gradient(circle, rgba(217,70,239,0.38) 0%, rgba(124,58,237,0.16) 48%, transparent 72%)",
        }}
      />

      {/* Subtle Winter Northern-Lights Shimmer Ribbon across the mountain ridge */}
      {isChristmas && (
        <div
          className={`absolute inset-x-0 top-0 h-32 opacity-40 ${
            prefersReduced ? "" : "ascent-winter-aurora"
          }`}
          style={{
            background:
              "linear-gradient(110deg, transparent 8%, rgba(56,189,248,0.16) 28%, rgba(168,85,247,0.22) 52%, rgba(251,191,36,0.16) 74%, transparent 92%)",
          }}
        />
      )}

      {/* Rising Ascent Light Motes across the night sky */}
      {!prefersReduced &&
        RISING_MOTES.map((mote, i) => (
          <span
            key={i}
            className="ascent-rising-mote absolute rounded-full"
            style={{
              left: mote.left,
              top: mote.top,
              width: mote.size,
              height: mote.size,
              backgroundColor: mote.color,
              boxShadow: `0 0 ${mote.size * 3}px ${mote.color}`,
              animationDelay: mote.delay,
              animationDuration: mote.duration,
            }}
          />
        ))}

      {/* Living Levitating & Shining Prism Crystal (upper-center sky) */}
      <div className="absolute left-1/2 top-[10px] -translate-x-1/2 sm:top-[16px] lg:top-[20px]">
        <div className="relative flex h-[96px] w-[96px] items-center justify-center sm:h-[112px] sm:w-[112px]">
          {/* Rhythmic Pulsing Energy Halo */}
          <div
            className={`absolute inset-0 rounded-full ${
              prefersReduced ? "opacity-65" : "ascent-crystal-halo"
            }`}
            style={{
              background:
                "radial-gradient(circle, rgba(245,208,254,0.52) 0%, rgba(217,70,239,0.34) 32%, rgba(124,58,237,0.14) 58%, transparent 76%)",
            }}
          />

          {/* Slowly Rotating Starburst Light Rays */}
          <div
            className={`absolute -inset-4 opacity-50 ${
              prefersReduced ? "" : "ascent-crystal-rays"
            }`}
            style={{
              background:
                "conic-gradient(from 0deg, transparent 0deg, rgba(245,208,254,0.28) 14deg, transparent 32deg, transparent 60deg, rgba(196,181,253,0.22) 76deg, transparent 96deg, transparent 135deg, rgba(217,70,239,0.26) 152deg, transparent 172deg, transparent 215deg, rgba(245,208,254,0.24) 232deg, transparent 252deg, transparent 295deg, rgba(168,85,247,0.25) 312deg, transparent 334deg, transparent 360deg)",
              WebkitMaskImage:
                "radial-gradient(circle, rgba(0,0,0,1) 18%, rgba(0,0,0,0.45) 48%, transparent 72%)",
              maskImage:
                "radial-gradient(circle, rgba(0,0,0,1) 18%, rgba(0,0,0,0.45) 48%, transparent 72%)",
            }}
          />

          {/* Twinkling 4-Point Diamond Sparkles around the Crystal */}
          {!prefersReduced &&
            CRYSTAL_SPARKLES.map((sp, i) => (
              <svg
                key={i}
                viewBox="0 0 24 24"
                width={sp.size}
                height={sp.size}
                className="ascent-crystal-sparkle absolute"
                style={{
                  left: sp.left,
                  top: sp.top,
                  animationDelay: sp.delay,
                  animationDuration: sp.duration,
                }}
              >
                <path
                  d="M12 1 L14.4 9.6 L23 12 L14.4 14.4 L12 23 L9.6 14.4 L1 12 L9.6 9.6 Z"
                  fill={isChristmas && i % 2 === 1 ? "#FDE68A" : "#F5D0FE"}
                />
              </svg>
            ))}

          {/* Floating & Gently Tilting Faceted SVG Crystal */}
          <div
            className={`relative z-10 flex items-center justify-center ${
              prefersReduced ? "" : "ascent-crystal-float"
            }`}
          >
            <svg
              viewBox="0 0 80 116"
              className="h-[66px] w-[46px] drop-shadow-[0_0_16px_rgba(217,70,239,0.72)] sm:h-[78px] sm:w-[54px]"
              fill="none"
            >
              <defs>
                <clipPath id="ascent-crystal-clip">
                  <polygon points="40,4 66,34 62,78 40,112 18,78 14,34" />
                </clipPath>
                <linearGradient id="crystal-top-left" x1="14" y1="4" x2="40" y2="56" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#FDF4FF" />
                  <stop offset="55%" stopColor="#E879F9" />
                  <stop offset="100%" stopColor="#A855F7" />
                </linearGradient>
                <linearGradient id="crystal-top-right" x1="40" y1="4" x2="66" y2="52" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#FFFFFF" />
                  <stop offset="50%" stopColor="#F5D0FE" />
                  <stop offset="100%" stopColor="#C084FC" />
                </linearGradient>
                <linearGradient id="crystal-mid-left" x1="14" y1="34" x2="40" y2="86" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#9333EA" />
                  <stop offset="100%" stopColor="#6D28D9" />
                </linearGradient>
                <linearGradient id="crystal-mid-center" x1="28" y1="30" x2="54" y2="84" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#FAF5FF" />
                  <stop offset="45%" stopColor="#F0ABFC" />
                  <stop offset="100%" stopColor="#A855F7" />
                </linearGradient>
                <linearGradient id="crystal-mid-right" x1="48" y1="34" x2="66" y2="82" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#E879F9" />
                  <stop offset="100%" stopColor="#7C3AED" />
                </linearGradient>
                <linearGradient id="crystal-bot-left" x1="18" y1="78" x2="40" y2="112" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#7C3AED" />
                  <stop offset="100%" stopColor="#4C1D95" />
                </linearGradient>
                <linearGradient id="crystal-bot-right" x1="40" y1="78" x2="62" y2="112" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#C084FC" />
                  <stop offset="100%" stopColor="#6D28D9" />
                </linearGradient>
                <linearGradient id="crystal-shine-beam" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0" />
                  <stop offset="45%" stopColor="#FFFFFF" stopOpacity="0.72" />
                  <stop offset="55%" stopColor="#FDF4FF" stopOpacity="0.85" />
                  <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
                </linearGradient>
              </defs>

              {/* Main Facets */}
              <polygon points="40,4 28,38 14,34" fill="url(#crystal-top-left)" />
              <polygon points="40,4 66,34 52,38" fill="url(#crystal-top-right)" />
              <polygon points="40,4 52,38 28,38" fill="#FFFFFF" fillOpacity="0.92" />

              <polygon points="14,34 28,38 26,76 18,78" fill="url(#crystal-mid-left)" />
              <polygon points="28,38 52,38 54,76 26,76" fill="url(#crystal-mid-center)" />
              <polygon points="52,38 66,34 62,78 54,76" fill="url(#crystal-mid-right)" />

              <polygon points="18,78 26,76 40,112" fill="url(#crystal-bot-left)" />
              <polygon points="26,76 54,76 40,112" fill="#A855F7" />
              <polygon points="54,76 62,78 40,112" fill="url(#crystal-bot-right)" />

              {/* Crisp Inner Facet Edge Highlights */}
              <polyline
                points="40,4 28,38 26,76 40,112 54,76 52,38 40,4"
                stroke="#FFFFFF"
                strokeOpacity="0.55"
                strokeWidth="0.9"
                fill="none"
              />
              <line x1="14" y1="34" x2="66" y2="34" stroke="#F5D0FE" strokeOpacity="0.35" strokeWidth="0.7" />
              <line x1="18" y1="78" x2="62" y2="78" stroke="#E879F9" strokeOpacity="0.35" strokeWidth="0.7" />

              {/* Continuous Diagonal Specular Shine Sweep across Crystal Facets */}
              {!prefersReduced && (
                <g clipPath="url(#ascent-crystal-clip)">
                  <rect
                    x="-46"
                    y="-10"
                    width="34"
                    height="140"
                    fill="url(#crystal-shine-beam)"
                    className="ascent-crystal-shine"
                  />
                </g>
              )}
            </svg>
          </div>
        </div>
      </div>
    </div>
  );
}
