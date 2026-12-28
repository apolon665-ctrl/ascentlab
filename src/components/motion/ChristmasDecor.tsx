"use client";

import { useReducedMotion } from "framer-motion";
import { STUDIO_CONFIG } from "@/config/studioConfig";

/**
 * Crisp geometric Google-Doodle-style Santa hat perched on top of the AscentLab A-peak icon.
 */
export function SantaHatOverlay({ size = "sm" }: { size?: "sm" | "lg" }) {
  if (!STUDIO_CONFIG.seasonalTheme.christmasEnabled) return null;

  const dims =
    size === "lg"
      ? "h-7 w-7 -top-[14px] left-1/2 -translate-x-[42%] rotate-[6deg]"
      : "h-[18px] w-[18px] -top-[9px] left-1/2 -translate-x-[42%] rotate-[6deg]";

  return (
    <svg
      viewBox="0 0 40 36"
      aria-hidden="true"
      className={`pointer-events-none absolute z-20 drop-shadow-[0_2px_6px_rgba(0,0,0,0.45)] ${dims}`}
      fill="none"
    >
      {/* Velvet crimson hat body */}
      <path
        d="M6 25 C9 11, 20 4, 31 9 C27 11, 27 16, 33 17 C24 19, 24 23, 25 26 Z"
        fill="url(#ascent-santa-red)"
      />
      {/* Highlight fold */}
      <path
        d="M11 22 C13 13, 20 8, 28 10"
        stroke="#FDA4AF"
        strokeOpacity="0.5"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      {/* Fluffy white trim cuff */}
      <rect
        x="3.5"
        y="23"
        width="23.5"
        height="6.2"
        rx="3.1"
        fill="#F8FAFC"
      />
      <rect
        x="4.5"
        y="27"
        width="21.5"
        height="2"
        rx="1"
        fill="#CBD5E1"
        fillOpacity="0.6"
      />
      {/* Fluffy pom-pom */}
      <circle cx="33.5" cy="17.5" r="3.6" fill="#FFFFFF" />
      <circle cx="32.6" cy="16.6" r="1.2" fill="#E0F2FE" />
      <defs>
        <linearGradient
          id="ascent-santa-red"
          x1="8"
          y1="6"
          x2="26"
          y2="27"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#F43F5E" />
          <stop offset="55%" stopColor="#E11D48" />
          <stop offset="100%" stopColor="#9F1239" />
        </linearGradient>
      </defs>
    </svg>
  );
}

interface FairyBulb {
  cx: number;
  cy: number;
  color: string;
  glow: string;
  delay: string;
}

const LEFT_GARLAND_BULBS: readonly FairyBulb[] = [
  { cx: 36, cy: 14, color: "#FDE68A", glow: "rgba(253,230,138,0.9)", delay: "0s" },
  { cx: 92, cy: 27, color: "#FB7185", glow: "rgba(251,113,133,0.9)", delay: "0.6s" },
  { cx: 152, cy: 33, color: "#34D399", glow: "rgba(52,211,153,0.85)", delay: "1.2s" },
  { cx: 214, cy: 30, color: "#FDE68A", glow: "rgba(253,230,138,0.9)", delay: "0.3s" },
  { cx: 274, cy: 20, color: "#7DD3FC", glow: "rgba(125,211,252,0.9)", delay: "1.7s" },
  { cx: 328, cy: 8, color: "#F472B6", glow: "rgba(244,114,182,0.85)", delay: "0.9s" },
];

const RIGHT_GARLAND_BULBS: readonly FairyBulb[] = [
  { cx: 672, cy: 8, color: "#FDE68A", glow: "rgba(253,230,138,0.9)", delay: "0.4s" },
  { cx: 726, cy: 20, color: "#FB7185", glow: "rgba(251,113,133,0.9)", delay: "1.4s" },
  { cx: 786, cy: 30, color: "#7DD3FC", glow: "rgba(125,211,252,0.9)", delay: "0.8s" },
  { cx: 848, cy: 33, color: "#FDE68A", glow: "rgba(253,230,138,0.9)", delay: "1.9s" },
  { cx: 908, cy: 27, color: "#34D399", glow: "rgba(52,211,153,0.85)", delay: "0.2s" },
  { cx: 964, cy: 14, color: "#FB7185", glow: "rgba(251,113,133,0.9)", delay: "1.1s" },
];

/**
 * Draped twinkling Christmas fairy-light garlands framing the hero sky
 * plus decorated snow-dusted pine trees on the left & right edges.
 */
export function HeroChristmasDecor() {
  const prefersReduced = useReducedMotion();
  if (!STUDIO_CONFIG.seasonalTheme.christmasEnabled) return null;

  return (
    <div
      aria-hidden="true"
      className="preserve-dark pointer-events-none absolute inset-0 z-[12] overflow-hidden"
    >
      {/* Draped Twinkling Fairy-Light Garlands (left & right arcs framing the crystal) */}
      <svg
        viewBox="0 0 1000 64"
        preserveAspectRatio="none"
        className="absolute inset-x-0 top-0 h-14 w-full sm:h-16"
        fill="none"
      >
        <path
          d="M 0 0 Q 170 46 352 0"
          stroke="rgba(226,232,240,0.28)"
          strokeWidth="1.4"
        />
        <path
          d="M 648 0 Q 830 46 1000 0"
          stroke="rgba(226,232,240,0.28)"
          strokeWidth="1.4"
        />
        {[...LEFT_GARLAND_BULBS, ...RIGHT_GARLAND_BULBS].map((b, i) => (
          <g
            key={i}
            className={prefersReduced ? "" : "ascent-fairy-bulb"}
            style={{ animationDelay: b.delay }}
          >
            <circle cx={b.cx} cy={b.cy + 4} r="9" fill={b.glow} fillOpacity="0.24" />
            <circle cx={b.cx} cy={b.cy + 4} r="3.4" fill={b.color} />
            <circle cx={b.cx - 0.8} cy={b.cy + 3.1} r="1.1" fill="#FFFFFF" fillOpacity="0.9" />
          </g>
        ))}
      </svg>

      {/* Periodically Gliding Santa Sleigh & Reindeer Silhouette across the night sky */}
      {!prefersReduced && (
        <svg
          viewBox="0 0 180 42"
          className="ascent-santa-sleigh absolute top-6 left-0 h-8 w-36 opacity-80 sm:top-8 sm:h-9 sm:w-40"
          fill="none"
        >
          {/* Faint golden stardust trail */}
          <path
            d="M 2 24 Q 24 20 46 25"
            stroke="url(#sleigh-trail)"
            strokeWidth="2"
            strokeLinecap="round"
            strokeDasharray="2 5"
          />
          {/* Sleigh runner & body */}
          <path
            d="M 48 29 C 56 32, 74 32, 82 27 C 85 25, 86 22, 84 21"
            stroke="#FDE68A"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          <path
            d="M 52 26 L 56 17 C 61 17, 65 20, 74 20 L 79 25 Z"
            fill="#F43F5E"
          />
          {/* Santa silhouette + hat */}
          <circle cx="62" cy="14" r="3" fill="#FDE68A" />
          <path d="M 59 12 L 64 9 L 65 13 Z" fill="#E11D48" />
          {/* Reins */}
          <path
            d="M 76 20 Q 108 18 148 16"
            stroke="#FDE68A"
            strokeOpacity="0.65"
            strokeWidth="0.9"
          />
          {/* Reindeer 1 */}
          <g fill="#E9D5FF">
            <ellipse cx="114" cy="20" rx="6.5" ry="3.2" />
            <circle cx="121" cy="15" r="2.2" />
            <path d="M121 13 L123 9 M122 11 L125 10" stroke="#E9D5FF" strokeWidth="1" strokeLinecap="round" />
            <path d="M110 22 L107 27 M118 22 L121 26" stroke="#E9D5FF" strokeWidth="1.2" strokeLinecap="round" />
          </g>
          {/* Lead Reindeer (Rudolph with glowing red nose!) */}
          <g fill="#F5D0FE">
            <ellipse cx="144" cy="17" rx="7" ry="3.4" />
            <circle cx="152" cy="12" r="2.4" />
            <path d="M152 10 L154 6 M153 8 L156 7" stroke="#F5D0FE" strokeWidth="1" strokeLinecap="round" />
            <path d="M140 19 L137 24 M148 19 L152 23" stroke="#F5D0FE" strokeWidth="1.2" strokeLinecap="round" />
            <circle cx="155" cy="12.5" r="1.5" fill="#FB7185" />
          </g>
          <defs>
            <linearGradient id="sleigh-trail" x1="2" y1="24" x2="46" y2="24" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FDE68A" stopOpacity="0" />
              <stop offset="100%" stopColor="#FDE68A" stopOpacity="0.85" />
            </linearGradient>
          </defs>
        </svg>
      )}

      {/* Left Decorated Snow-Dusted Christmas Pine Tree */}
      <svg
        viewBox="0 0 110 140"
        className="absolute bottom-5 left-2 hidden h-28 w-24 opacity-90 sm:block lg:left-6 lg:h-32 lg:w-28"
        fill="none"
      >
        {/* Tree trunk */}
        <rect x="49" y="114" width="12" height="18" rx="2" fill="#3B234A" />
        {/* Layered evergreen tiers */}
        <polygon points="55,18 24,62 86,62" fill="#14323F" />
        <polygon points="55,40 18,90 92,90" fill="#112A36" />
        <polygon points="55,64 12,118 98,118" fill="#0E222D" />
        {/* Crisp snow resting on pine branches */}
        <path d="M55 18 L39 41 Q47 45 55 40 Q63 45 71 41 Z" fill="#E0F2FE" fillOpacity="0.88" />
        <path d="M35 67 Q46 73 55 68 Q64 73 75 67 L70 60 Q55 65 40 60 Z" fill="#E0F2FE" fillOpacity="0.72" />
        <path d="M24 96 Q39 102 55 96 Q71 102 86 96 L80 88 Q55 94 30 88 Z" fill="#E0F2FE" fillOpacity="0.65" />
        {/* Glowing gold star topper */}
        <path
          d="M55 4 L57.5 11.5 L65 14 L57.5 16.5 L55 24 L52.5 16.5 L45 14 L52.5 11.5 Z"
          fill="#FDE68A"
          className={prefersReduced ? "" : "ascent-fairy-bulb"}
        />
        {/* Glowing ornaments */}
        <circle cx="46" cy="54" r="3" fill="#FB7185" className={prefersReduced ? "" : "ascent-fairy-bulb"} style={{ animationDelay: "0.3s" }} />
        <circle cx="64" cy="58" r="2.8" fill="#FDE68A" className={prefersReduced ? "" : "ascent-fairy-bulb"} style={{ animationDelay: "1.1s" }} />
        <circle cx="38" cy="83" r="3.2" fill="#38BDF8" className={prefersReduced ? "" : "ascent-fairy-bulb"} style={{ animationDelay: "0.7s" }} />
        <circle cx="58" cy="81" r="3" fill="#FB7185" className={prefersReduced ? "" : "ascent-fairy-bulb"} style={{ animationDelay: "1.5s" }} />
        <circle cx="72" cy="85" r="2.8" fill="#34D399" className={prefersReduced ? "" : "ascent-fairy-bulb"} style={{ animationDelay: "0.2s" }} />
        <circle cx="34" cy="108" r="3.2" fill="#FDE68A" className={prefersReduced ? "" : "ascent-fairy-bulb"} style={{ animationDelay: "0.9s" }} />
        <circle cx="55" cy="109" r="3.2" fill="#C084FC" className={prefersReduced ? "" : "ascent-fairy-bulb"} style={{ animationDelay: "1.6s" }} />
        <circle cx="75" cy="107" r="3" fill="#FB7185" className={prefersReduced ? "" : "ascent-fairy-bulb"} style={{ animationDelay: "0.5s" }} />
        {/* Snow mound at base of tree */}
        <ellipse cx="55" cy="132" rx="44" ry="8" fill="#E0F2FE" fillOpacity="0.28" />
      </svg>

      {/* Right Decorated Snow-Dusted Christmas Pine Tree */}
      <svg
        viewBox="0 0 110 140"
        className="absolute bottom-5 right-2 hidden h-24 w-20 opacity-85 md:block lg:right-6 lg:h-28 lg:w-24"
        fill="none"
      >
        <rect x="49" y="114" width="12" height="18" rx="2" fill="#3B234A" />
        <polygon points="55,18 24,62 86,62" fill="#14323F" />
        <polygon points="55,40 18,90 92,90" fill="#112A36" />
        <polygon points="55,64 12,118 98,118" fill="#0E222D" />
        <path d="M55 18 L39 41 Q47 45 55 40 Q63 45 71 41 Z" fill="#E0F2FE" fillOpacity="0.88" />
        <path d="M35 67 Q46 73 55 68 Q64 73 75 67 L70 60 Q55 65 40 60 Z" fill="#E0F2FE" fillOpacity="0.7" />
        <path d="M24 96 Q39 102 55 96 Q71 102 86 96 L80 88 Q55 94 30 88 Z" fill="#E0F2FE" fillOpacity="0.62" />
        <path
          d="M55 4 L57.5 11.5 L65 14 L57.5 16.5 L55 24 L52.5 16.5 L45 14 L52.5 11.5 Z"
          fill="#FDE68A"
          className={prefersReduced ? "" : "ascent-fairy-bulb"}
          style={{ animationDelay: "0.6s" }}
        />
        <circle cx="48" cy="56" r="2.8" fill="#FDE68A" className={prefersReduced ? "" : "ascent-fairy-bulb"} style={{ animationDelay: "0.5s" }} />
        <circle cx="64" cy="54" r="3" fill="#FB7185" className={prefersReduced ? "" : "ascent-fairy-bulb"} style={{ animationDelay: "1.3s" }} />
        <circle cx="40" cy="84" r="3" fill="#34D399" className={prefersReduced ? "" : "ascent-fairy-bulb"} style={{ animationDelay: "0.2s" }} />
        <circle cx="68" cy="83" r="3.2" fill="#38BDF8" className={prefersReduced ? "" : "ascent-fairy-bulb"} style={{ animationDelay: "1.0s" }} />
        <circle cx="38" cy="108" r="3" fill="#FB7185" className={prefersReduced ? "" : "ascent-fairy-bulb"} style={{ animationDelay: "1.4s" }} />
        <circle cx="69" cy="107" r="3" fill="#FDE68A" className={prefersReduced ? "" : "ascent-fairy-bulb"} style={{ animationDelay: "0.8s" }} />
        <ellipse cx="55" cy="132" rx="44" ry="8" fill="#E0F2FE" fillOpacity="0.26" />
      </svg>
    </div>
  );
}

/**
 * Sculpted soft snowdrifts + delicate hanging icicles settled right on top
 * of the floating Launch Card (or sidebar cards).
 */
export function CardSnowdrifts({ variant = "launch" }: { variant?: "launch" | "compact" }) {
  if (!STUDIO_CONFIG.seasonalTheme.christmasEnabled) return null;

  if (variant === "compact") {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 220 18"
        preserveAspectRatio="none"
        className="pointer-events-none absolute -top-2.5 inset-x-0 z-20 h-4 w-full"
        fill="none"
      >
        <path
          d="M 6 12 C 18 2, 46 1, 68 8 C 84 12, 102 4, 128 7 C 148 10, 174 1, 198 6 C 207 8, 214 10, 216 12 C 210 14, 194 12, 182 15 C 174 17, 168 12, 152 13 C 122 14, 96 13, 66 14 C 52 15, 42 17, 34 14 C 24 12, 14 15, 6 12 Z"
          fill="url(#compact-snow-grad)"
        />
        <defs>
          <linearGradient id="compact-snow-grad" x1="0" y1="0" x2="0" y2="18" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95" />
            <stop offset="65%" stopColor="#E0F2FE" stopOpacity="0.88" />
            <stop offset="100%" stopColor="#BAE6FD" stopOpacity="0.45" />
          </linearGradient>
        </defs>
      </svg>
    );
  }

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute -top-3.5 inset-x-0 z-30 h-8 overflow-visible"
    >
      <svg
        viewBox="0 0 900 34"
        preserveAspectRatio="none"
        className="h-full w-full drop-shadow-[0_3px_8px_rgba(186,230,253,0.22)]"
        fill="none"
      >
        {/* Left sculpted snowbank sitting on top-left corner of the launch card */}
        <path
          d="M 10 18 C 22 4, 62 1, 108 7 C 142 11, 172 3, 212 9 C 238 13, 258 14, 272 18 C 254 21, 232 18, 214 22 C 202 25, 194 18, 172 19 C 148 20, 134 26, 124 20 C 102 18, 76 23, 56 26 C 48 28, 42 20, 26 21 C 18 22, 12 21, 10 18 Z"
          fill="url(#launch-snow-grad)"
        />
        {/* Subtle icicle droplets under left snowdrift */}
        <path d="M 52 24 L 55 33 L 58 24 Z" fill="#BAE6FD" fillOpacity="0.72" />
        <path d="M 122 19 L 124.5 29 L 127 19 Z" fill="#E0F2FE" fillOpacity="0.65" />
        <path d="M 204 20 L 206 27 L 208 20 Z" fill="#BAE6FD" fillOpacity="0.58" />

        {/* Center-right gentle snow ridge */}
        <path
          d="M 412 17 C 436 9, 474 7, 510 12 C 534 15, 558 11, 580 17 C 556 20, 524 19, 496 22 C 472 24, 444 19, 412 17 Z"
          fill="url(#launch-snow-grad)"
          fillOpacity="0.88"
        />

        {/* Right sculpted snowbank sitting on top-right corner of the launch card */}
        <path
          d="M 654 18 C 676 11, 706 6, 744 9 C 778 12, 808 2, 846 6 C 870 9, 886 13, 892 18 C 886 22, 872 20, 862 25 C 852 28, 842 20, 822 21 C 796 22, 774 26, 760 20 C 736 19, 712 23, 692 20 C 676 18, 662 20, 654 18 Z"
          fill="url(#launch-snow-grad)"
        />
        {/* Subtle icicle droplets under right snowdrift */}
        <path d="M 758 20 L 760.5 29 L 763 20 Z" fill="#BAE6FD" fillOpacity="0.68" />
        <path d="M 858 22 L 861 32 L 864 22 Z" fill="#E0F2FE" fillOpacity="0.78" />

        <defs>
          <linearGradient id="launch-snow-grad" x1="0" y1="0" x2="0" y2="30" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.96" />
            <stop offset="55%" stopColor="#E0F2FE" stopOpacity="0.9" />
            <stop offset="100%" stopColor="#93C5FD" stopOpacity="0.45" />
          </linearGradient>
        </defs>
      </svg>
    </div>
  );
}

const STUDIO_BULBS: readonly FairyBulb[] = [
  { cx: 45, cy: 10, color: "#FDE68A", glow: "rgba(253,230,138,0.85)", delay: "0s" },
  { cx: 135, cy: 15, color: "#FB7185", glow: "rgba(251,113,133,0.85)", delay: "0.7s" },
  { cx: 225, cy: 10, color: "#34D399", glow: "rgba(52,211,153,0.85)", delay: "1.4s" },
  { cx: 315, cy: 15, color: "#7DD3FC", glow: "rgba(125,211,252,0.85)", delay: "0.4s" },
  { cx: 405, cy: 10, color: "#FDE68A", glow: "rgba(253,230,138,0.85)", delay: "1.1s" },
  { cx: 495, cy: 15, color: "#F472B6", glow: "rgba(244,114,182,0.85)", delay: "1.8s" },
  { cx: 585, cy: 10, color: "#FB7185", glow: "rgba(251,113,133,0.85)", delay: "0.2s" },
  { cx: 675, cy: 15, color: "#FDE68A", glow: "rgba(253,230,138,0.85)", delay: "0.9s" },
  { cx: 765, cy: 10, color: "#34D399", glow: "rgba(52,211,153,0.85)", delay: "1.5s" },
  { cx: 855, cy: 15, color: "#7DD3FC", glow: "rgba(125,211,252,0.85)", delay: "0.5s" },
  { cx: 945, cy: 10, color: "#FB7185", glow: "rgba(251,113,133,0.85)", delay: "1.2s" },
];

/**
 * Slim, unobtrusive twinkling fairy-light string draped along the top edge of the Studio sub-header.
 */
export function StudioFairyLights() {
  const prefersReduced = useReducedMotion();
  if (!STUDIO_CONFIG.seasonalTheme.christmasEnabled) return null;

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 1000 22"
      preserveAspectRatio="none"
      className="pointer-events-none absolute inset-x-0 top-0 z-10 h-5 w-full opacity-85"
      fill="none"
    >
      <path
        d="M 0 2 Q 125 18 250 3 Q 375 18 500 3 Q 625 18 750 3 Q 875 18 1000 2"
        stroke="rgba(226,232,240,0.22)"
        strokeWidth="1.2"
      />
      {STUDIO_BULBS.map((b, i) => (
        <g
          key={i}
          className={prefersReduced ? "" : "ascent-fairy-bulb"}
          style={{ animationDelay: b.delay }}
        >
          <circle cx={b.cx} cy={b.cy} r="6.5" fill={b.glow} fillOpacity="0.24" />
          <circle cx={b.cx} cy={b.cy} r="2.6" fill={b.color} />
          <circle cx={b.cx - 0.6} cy={b.cy - 0.6} r="0.9" fill="#FFFFFF" fillOpacity="0.9" />
        </g>
      ))}
    </svg>
  );
}
