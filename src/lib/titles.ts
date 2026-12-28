export type CustomTitlePresetId =
  | "ruby"
  | "diamond"
  | "emerald"
  | "solar_gold"
  | "amethyst"
  | "cosmic"
  | "obsidian_flame"
  | "custom";

export type CustomTitleFontId =
  | "display"
  | "serif"
  | "mono"
  | "condensed"
  | "italic"
  | "arcane";

export type CustomTitleIconId =
  | "gem"
  | "sparkles"
  | "flame"
  | "crown"
  | "star"
  | "zap"
  | "trophy"
  | "award"
  | "shield"
  | "none";

export interface CustomTitle {
  label: string;
  preset: CustomTitlePresetId;
  color: string;
  secondaryColor?: string | null;
  font: CustomTitleFontId;
  icon: CustomTitleIconId;
  shining: boolean;
  grantedBy?: string | null;
  grantedAt?: number;
}

export interface TitlePresetOption {
  id: CustomTitlePresetId;
  name: string;
  tagline: string;
  defaultIcon: CustomTitleIconId;
  defaultColor: string;
  defaultSecondary: string;
  gradient: string;
  border: string;
  textColor: string;
  glow: string;
  animatedGradient?: boolean;
}

export const TITLE_PRESETS: ReadonlyArray<TitlePresetOption> = [
  {
    id: "ruby",
    name: "Ruby",
    tagline: "Crimson royal gem fire",
    defaultIcon: "gem",
    defaultColor: "#E11D48",
    defaultSecondary: "#FB7185",
    gradient:
      "linear-gradient(115deg, #881337 0%, #E11D48 30%, #FDA4AF 52%, #BE123C 76%, #9F1239 100%)",
    border: "rgba(253, 164, 175, 0.85)",
    textColor: "#FFF1F2",
    glow: "0 0 18px rgba(225, 29, 72, 0.58)",
  },
  {
    id: "diamond",
    name: "Diamond",
    tagline: "Crystalline prism sparkle",
    defaultIcon: "gem",
    defaultColor: "#38BDF8",
    defaultSecondary: "#E0F2FE",
    gradient:
      "linear-gradient(115deg, #7DD3FC 0%, #F0F9FF 26%, #38BDF8 50%, #FFFFFF 72%, #818CF8 100%)",
    border: "rgba(224, 242, 254, 0.96)",
    textColor: "#082F49",
    glow: "0 0 20px rgba(125, 211, 252, 0.65)",
  },
  {
    id: "emerald",
    name: "Emerald",
    tagline: "Imperial jade brilliance",
    defaultIcon: "sparkles",
    defaultColor: "#10B981",
    defaultSecondary: "#6EE7B7",
    gradient:
      "linear-gradient(115deg, #065F46 0%, #10B981 30%, #A7F3D0 52%, #059669 78%, #047857 100%)",
    border: "rgba(167, 243, 208, 0.85)",
    textColor: "#ECFDF5",
    glow: "0 0 18px rgba(16, 185, 129, 0.55)",
  },
  {
    id: "solar_gold",
    name: "Solar Gold",
    tagline: "24k liquid championship gold",
    defaultIcon: "crown",
    defaultColor: "#F59E0B",
    defaultSecondary: "#FEF08A",
    gradient:
      "linear-gradient(115deg, #D97706 0%, #FDE68A 28%, #FBBF24 52%, #FEF08A 76%, #B45309 100%)",
    border: "rgba(254, 240, 138, 0.92)",
    textColor: "#1F1302",
    glow: "0 0 18px rgba(245, 158, 11, 0.55)",
  },
  {
    id: "amethyst",
    name: "Amethyst",
    tagline: "Electric orchid crystal",
    defaultIcon: "sparkles",
    defaultColor: "#9333EA",
    defaultSecondary: "#E879F9",
    gradient:
      "linear-gradient(115deg, #581C87 0%, #9333EA 30%, #F0ABFC 52%, #7C3AED 78%, #6B21A8 100%)",
    border: "rgba(240, 171, 252, 0.85)",
    textColor: "#FAF5FF",
    glow: "0 0 18px rgba(168, 85, 247, 0.58)",
  },
  {
    id: "cosmic",
    name: "Cosmic Prism",
    tagline: "Shifting aurora hologram",
    defaultIcon: "star",
    defaultColor: "#EC4899",
    defaultSecondary: "#06B6D4",
    gradient:
      "linear-gradient(115deg, #4F46E5 0%, #EC4899 28%, #22D3EE 55%, #A855F7 80%, #4F46E5 100%)",
    border: "rgba(244, 114, 182, 0.88)",
    textColor: "#FFFFFF",
    glow: "0 0 20px rgba(236, 72, 153, 0.55)",
    animatedGradient: true,
  },
  {
    id: "obsidian_flame",
    name: "Obsidian Flame",
    tagline: "Volcanic black & molten ember",
    defaultIcon: "flame",
    defaultColor: "#EA580C",
    defaultSecondary: "#FACC15",
    gradient:
      "linear-gradient(115deg, #18181B 0%, #7C2D12 32%, #F97316 58%, #FACC15 84%, #18181B 100%)",
    border: "rgba(251, 146, 60, 0.88)",
    textColor: "#FFF7ED",
    glow: "0 0 18px rgba(249, 115, 22, 0.55)",
  },
  {
    id: "custom",
    name: "Custom Color",
    tagline: "Pick any hex color or gradient",
    defaultIcon: "sparkles",
    defaultColor: "#7C3AED",
    defaultSecondary: "#D946EF",
    gradient: "linear-gradient(115deg, #7C3AED 0%, #D946EF 100%)",
    border: "rgba(255, 255, 255, 0.45)",
    textColor: "#FFFFFF",
    glow: "0 0 16px rgba(124, 58, 237, 0.48)",
  },
] as const;

export const TITLE_PRESET_MAP: Record<CustomTitlePresetId, TitlePresetOption> =
  TITLE_PRESETS.reduce(
    (acc, item) => {
      acc[item.id] = item;
      return acc;
    },
    {} as Record<CustomTitlePresetId, TitlePresetOption>,
  );

export interface TitleFontOption {
  id: CustomTitleFontId;
  label: string;
  sample: string;
  className: string;
}

export const TITLE_FONTS: ReadonlyArray<TitleFontOption> = [
  {
    id: "display",
    label: "Modern Bold",
    sample: "Ascent",
    className: "custom-title-font-display",
  },
  {
    id: "serif",
    label: "Royal Serif",
    sample: "Royal",
    className: "custom-title-font-serif",
  },
  {
    id: "mono",
    label: "Cyber Mono",
    sample: "0xLAB",
    className: "custom-title-font-mono",
  },
  {
    id: "condensed",
    label: "Esports Wide",
    sample: "CHAMP",
    className: "custom-title-font-condensed",
  },
  {
    id: "italic",
    label: "Luxury Italic",
    sample: "Élite",
    className: "custom-title-font-italic",
  },
  {
    id: "arcane",
    label: "Arcane Caps",
    sample: "MYTHIC",
    className: "custom-title-font-arcane",
  },
] as const;

export const TITLE_ICONS: ReadonlyArray<{
  id: CustomTitleIconId;
  label: string;
}> = [
  { id: "gem", label: "Gem" },
  { id: "sparkles", label: "Sparkles" },
  { id: "flame", label: "Flame" },
  { id: "crown", label: "Crown" },
  { id: "star", label: "Star" },
  { id: "zap", label: "Bolt" },
  { id: "trophy", label: "Trophy" },
  { id: "award", label: "Medal" },
  { id: "shield", label: "Shield" },
  { id: "none", label: "None" },
] as const;

export interface QuickTitleTemplate {
  label: string;
  preset: CustomTitlePresetId;
  font: CustomTitleFontId;
  icon: CustomTitleIconId;
  shining: boolean;
}

export const QUICK_TITLE_TEMPLATES: ReadonlyArray<QuickTitleTemplate> = [
  {
    label: "Ruby Legend",
    preset: "ruby",
    font: "serif",
    icon: "gem",
    shining: true,
  },
  {
    label: "Diamond Mind",
    preset: "diamond",
    font: "condensed",
    icon: "gem",
    shining: true,
  },
  {
    label: "Emerald Scholar",
    preset: "emerald",
    font: "display",
    icon: "sparkles",
    shining: true,
  },
  {
    label: "Golden Genius",
    preset: "solar_gold",
    font: "arcane",
    icon: "crown",
    shining: true,
  },
  {
    label: "Cosmic Prodigy",
    preset: "cosmic",
    font: "italic",
    icon: "star",
    shining: true,
  },
  {
    label: "Obsidian Master",
    preset: "obsidian_flame",
    font: "mono",
    icon: "flame",
    shining: true,
  },
  {
    label: "Top Explainer",
    preset: "amethyst",
    font: "display",
    icon: "trophy",
    shining: true,
  },
] as const;

export const CUSTOM_COLOR_SWATCHES: ReadonlyArray<{
  name: string;
  primary: string;
  secondary: string;
}> = [
  { name: "Crimson", primary: "#E11D48", secondary: "#FB7185" },
  { name: "Ice Blue", primary: "#0284C7", secondary: "#7DD3FC" },
  { name: "Neon Mint", primary: "#059669", secondary: "#34D399" },
  { name: "Sunset", primary: "#EA580C", secondary: "#FACC15" },
  { name: "Magenta", primary: "#C026D3", secondary: "#F472B6" },
  { name: "Indigo", primary: "#4338CA", secondary: "#818CF8" },
  { name: "Rose Gold", primary: "#BE185D", secondary: "#FBCFE8" },
  { name: "Titanium", primary: "#334155", secondary: "#CBD5E1" },
] as const;

const HEX_COLOR_REGEX = /^#[0-9a-fA-F]{6}$/;

const VALID_PRESETS = new Set<string>(TITLE_PRESETS.map((p) => p.id));
const VALID_FONTS = new Set<string>(TITLE_FONTS.map((f) => f.id));
const VALID_ICONS = new Set<string>(TITLE_ICONS.map((i) => i.id));

export function normalizeHexColor(value: unknown, fallback = "#7C3AED"): string {
  if (typeof value !== "string") return fallback;
  const trimmed = value.trim();
  if (HEX_COLOR_REGEX.test(trimmed)) return trimmed.toUpperCase();
  return fallback;
}

/**
 * Computes WCAG-friendly foreground ink (#0B0914 vs #FFFFFF) for any custom hex pair.
 */
export function getReadableTextColor(primaryHex: string, secondaryHex?: string | null): string {
  const lum = (hex: string): number => {
    const clean = hex.replace("#", "");
    const r = parseInt(clean.slice(0, 2), 16) / 255;
    const g = parseInt(clean.slice(2, 4), 16) / 255;
    const b = parseInt(clean.slice(4, 6), 16) / 255;
    const chan = (c: number) =>
      c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    return 0.2126 * chan(r) + 0.7152 * chan(g) + 0.0722 * chan(b);
  };
  const primary = normalizeHexColor(primaryHex, "#7C3AED");
  const secondary = secondaryHex ? normalizeHexColor(secondaryHex, primary) : primary;
  const avgLum = (lum(primary) + lum(secondary)) / 2;
  return avgLum > 0.44 ? "#0B0914" : "#FFFFFF";
}

export function hexToRgba(hex: string, alpha: number): string {
  const clean = normalizeHexColor(hex, "#7C3AED").replace("#", "");
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/**
 * Validates and normalizes any raw customTitle object from Firestore or API input.
 * Returns null if missing or invalid.
 */
export function parseCustomTitle(raw: unknown): CustomTitle | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  const label =
    typeof obj.label === "string"
      ? obj.label.replace(/\s+/g, " ").trim().slice(0, 28)
      : "";
  if (label.length < 1) return null;

  const preset: CustomTitlePresetId =
    typeof obj.preset === "string" && VALID_PRESETS.has(obj.preset)
      ? (obj.preset as CustomTitlePresetId)
      : "ruby";

  const presetMeta = TITLE_PRESET_MAP[preset];
  const color = normalizeHexColor(obj.color, presetMeta.defaultColor);
  const secondaryColor = obj.secondaryColor
    ? normalizeHexColor(obj.secondaryColor, presetMeta.defaultSecondary)
    : presetMeta.defaultSecondary;

  const font: CustomTitleFontId =
    typeof obj.font === "string" && VALID_FONTS.has(obj.font)
      ? (obj.font as CustomTitleFontId)
      : "display";

  const icon: CustomTitleIconId =
    typeof obj.icon === "string" && VALID_ICONS.has(obj.icon)
      ? (obj.icon as CustomTitleIconId)
      : presetMeta.defaultIcon;

  const shining = typeof obj.shining === "boolean" ? obj.shining : true;
  const grantedBy =
    typeof obj.grantedBy === "string" && obj.grantedBy.trim()
      ? obj.grantedBy.trim().slice(0, 100)
      : null;
  const grantedAt =
    typeof obj.grantedAt === "number" && Number.isFinite(obj.grantedAt)
      ? obj.grantedAt
      : undefined;

  return {
    label,
    preset,
    color,
    secondaryColor,
    font,
    icon,
    shining,
    grantedBy,
    grantedAt,
  };
}
