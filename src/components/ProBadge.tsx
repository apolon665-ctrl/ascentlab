"use client";

import { Crown, Lock } from "lucide-react";

interface ProBadgeProps {
  locked?: boolean;
  label?: string;
  size?: "xs" | "sm";
  className?: string;
}

export function ProBadge({
  locked = true,
  label = "Pro",
  size = "xs",
  className = "",
}: ProBadgeProps) {
  const sizeClass =
    size === "sm"
      ? "px-2 py-0.5 text-[11px] gap-1"
      : "px-1.5 py-0.5 text-[10px] gap-1";

  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-md border font-semibold tracking-wide ${
        locked
          ? "border-[#D946EF]/35 bg-[#D946EF]/12 text-[#F5D0FE]"
          : "border-[#7C3AED]/45 bg-gradient-to-r from-[#7C3AED]/25 to-[#D946EF]/25 text-[#F5D0FE]"
      } ${sizeClass} ${className}`}
    >
      {locked ? (
        <Lock className="h-2.5 w-2.5 text-[#D946EF]" aria-hidden="true" />
      ) : (
        <Crown className="h-2.5 w-2.5 text-[#F5D0FE]" aria-hidden="true" />
      )}
      <span>{label}</span>
    </span>
  );
}
