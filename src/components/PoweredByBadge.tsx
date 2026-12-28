"use client";

import { ArrowUpRight } from "lucide-react";
import { STUDIO_CONFIG } from "@/config/studioConfig";

interface PoweredByBadgeProps {
  /** "hero" keeps crisp dark-glass styling over the dark hero sky; "page" adapts to Original/White/Beige themes. */
  variant?: "hero" | "page";
  className?: string;
}

export function PoweredByBadge({
  variant = "hero",
  className = "",
}: PoweredByBadgeProps) {
  const { prefix, name, url } = STUDIO_CONFIG.poweredBy;

  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`${prefix} ${name} (opens Instagram in a new tab)`}
      className={`group inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] leading-none backdrop-blur-md transition-all duration-200 hover:-translate-y-[1px] ${
        variant === "hero"
          ? "preserve-dark border-white/[0.15] bg-[#130D20]/75 text-[#CBD5E1] shadow-[0_8px_24px_rgba(0,0,0,0.35)] hover:border-[#D946EF]/55 hover:bg-[#1a1229]/90"
          : "border-white/[0.1] bg-[#130D20]/85 text-[#94A3B8] hover:border-purple-400/40 hover:text-[#F8FAFC]"
      } ${className}`}
    >
      {/* Crisp minimal Instagram icon */}
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-3.5 w-3.5 shrink-0 text-[#D946EF] transition-transform duration-200 group-hover:scale-110"
        aria-hidden="true"
      >
        <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
        <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
        <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
      </svg>

      <span className="whitespace-nowrap">
        <span className="opacity-80">{prefix} </span>
        <span
          className={`font-semibold transition-colors ${
            variant === "hero"
              ? "text-white group-hover:text-[#F5D0FE]"
              : "text-[#F8FAFC] group-hover:text-[#D946EF]"
          }`}
        >
          {name}
        </span>
      </span>

      <ArrowUpRight
        className="h-3 w-3 shrink-0 opacity-65 transition-transform duration-200 group-hover:translate-x-[1px] group-hover:-translate-y-[1px] group-hover:opacity-100"
        aria-hidden="true"
      />
    </a>
  );
}
