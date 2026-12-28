"use client";

import type { CSSProperties } from "react";
import {
  Award,
  Crown,
  Flame,
  Gem,
  Shield,
  Sparkles,
  Star,
  Trophy,
  Zap,
} from "lucide-react";
import {
  TITLE_PRESET_MAP,
  getReadableTextColor,
  hexToRgba,
  normalizeHexColor,
  type CustomTitle,
  type CustomTitleIconId,
} from "@/lib/titles";

interface CustomTitleBadgeProps {
  title: CustomTitle | null | undefined;
  size?: "xs" | "sm" | "md";
  className?: string;
}

function renderTitleIcon(icon: CustomTitleIconId, className: string) {
  switch (icon) {
    case "gem":
      return <Gem className={className} aria-hidden="true" />;
    case "sparkles":
      return <Sparkles className={className} aria-hidden="true" />;
    case "flame":
      return <Flame className={className} aria-hidden="true" />;
    case "crown":
      return <Crown className={className} aria-hidden="true" />;
    case "star":
      return <Star className={className} aria-hidden="true" />;
    case "zap":
      return <Zap className={className} aria-hidden="true" />;
    case "trophy":
      return <Trophy className={className} aria-hidden="true" />;
    case "award":
      return <Award className={className} aria-hidden="true" />;
    case "shield":
      return <Shield className={className} aria-hidden="true" />;
    default:
      return null;
  }
}

export function CustomTitleBadge({
  title,
  size = "sm",
  className = "",
}: CustomTitleBadgeProps) {
  if (!title || !title.label.trim()) return null;

  const preset = TITLE_PRESET_MAP[title.preset] ?? TITLE_PRESET_MAP.ruby;
  const isCustom = title.preset === "custom";

  const primaryHex = normalizeHexColor(title.color, preset.defaultColor);
  const secondaryHex = normalizeHexColor(
    title.secondaryColor ?? primaryHex,
    preset.defaultSecondary,
  );

  const backgroundImage = isCustom
    ? `linear-gradient(115deg, ${primaryHex} 0%, ${secondaryHex} 52%, ${primaryHex} 100%)`
    : preset.gradient;

  const borderColor = isCustom ? hexToRgba(secondaryHex, 0.85) : preset.border;
  const textColor = isCustom
    ? getReadableTextColor(primaryHex, secondaryHex)
    : preset.textColor;
  const glowShadow = title.shining
    ? isCustom
      ? `0 0 18px ${hexToRgba(primaryHex, 0.56)}, inset 0 1px 0 rgba(255, 255, 255, 0.55)`
      : `${preset.glow}, inset 0 1px 0 rgba(255, 255, 255, 0.58)`
    : "inset 0 1px 0 rgba(255, 255, 255, 0.35)";

  const sizeClass =
    size === "md"
      ? "px-2.5 py-0.5 text-[11px] gap-1.5"
      : size === "xs"
        ? "px-1.5 py-0.5 text-[9px] gap-1"
        : "px-2 py-0.5 text-[10px] gap-1";

  const iconClass =
    size === "md"
      ? "h-3 w-3 shrink-0"
      : size === "xs"
        ? "h-2.5 w-2.5 shrink-0"
        : "h-2.5 w-2.5 shrink-0";

  const fontClass = `custom-title-font-${title.font}`;

  const inlineStyle = {
    "--ct-bg": backgroundImage,
    "--ct-border": borderColor,
    "--ct-ink": textColor,
    "--ct-glow": glowShadow,
  } as CSSProperties;

  return (
    <span
      style={inlineStyle}
      title={title.grantedBy ? `Awarded by ${title.grantedBy}` : title.label}
      className={`custom-title-pill ${
        title.shining ? "custom-title-shining" : ""
      } ${preset.animatedGradient ? "custom-title-prism-flow" : ""} ${fontClass} ${sizeClass} ${className}`}
    >
      {renderTitleIcon(title.icon, iconClass)}
      <span className="truncate max-w-[190px]">{title.label}</span>
    </span>
  );
}
