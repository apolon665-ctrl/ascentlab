/**
 * Curated AscentLab Studio Avatar Presets + Username validation helpers.
 * Stored cleanly as short `"preset:<id>"` strings or compressed `<50 KB` JPEG/WebP
 * data URLs — 100% Firebase Spark ($0) compatible with zero paid Cloud Storage.
 */

export interface StudioAvatarPreset {
  id: string;
  label: string;
  gradient: string;
  accent: string;
  emoji: string;
}

export const STUDIO_AVATAR_PRESETS: ReadonlyArray<StudioAvatarPreset> = [
  {
    id: "violet-peak",
    label: "Violet Peak",
    gradient: "linear-gradient(135deg, #5F0099 0%, #7C3AED 55%, #D946EF 100%)",
    accent: "#F5D0FE",
    emoji: "⛰️",
  },
  {
    id: "terracotta-sun",
    label: "Warm Summit",
    gradient: "linear-gradient(135deg, #9A4220 0%, #C25D34 55%, #F59E0B 100%)",
    accent: "#FEF3C7",
    emoji: "🌅",
  },
  {
    id: "ocean-prism",
    label: "Ocean Prism",
    gradient: "linear-gradient(135deg, #0369A1 0%, #0EA5E9 55%, #38BDF8 100%)",
    accent: "#E0F2FE",
    emoji: "🌊",
  },
  {
    id: "emerald-spark",
    label: "Alpine Pine",
    gradient: "linear-gradient(135deg, #065F46 0%, #059669 55%, #34D399 100%)",
    accent: "#D1FAE5",
    emoji: "🌲",
  },
  {
    id: "solar-gold",
    label: "Golden Crown",
    gradient: "linear-gradient(135deg, #B45309 0%, #D97706 55%, #FBBF24 100%)",
    accent: "#FEF9C3",
    emoji: "✨",
  },
  {
    id: "cosmic-owl",
    label: "Night Scholar",
    gradient: "linear-gradient(135deg, #1E1B4B 0%, #4338CA 55%, #818CF8 100%)",
    accent: "#E0E7FF",
    emoji: "🦉",
  },
  {
    id: "ruby-comet",
    label: "Ruby Comet",
    gradient: "linear-gradient(135deg, #9F1239 0%, #E11D48 55%, #FB7185 100%)",
    accent: "#FFE4E6",
    emoji: "☄️",
  },
  {
    id: "amethyst-lab",
    label: "Lab Alchemist",
    gradient: "linear-gradient(135deg, #4C1D95 0%, #9333EA 55%, #EC4899 100%)",
    accent: "#FAE8FF",
    emoji: "🧪",
  },
] as const;

export const STUDIO_AVATAR_PRESET_MAP: Record<string, StudioAvatarPreset> =
  Object.fromEntries(STUDIO_AVATAR_PRESETS.map((p) => [p.id, p]));

export function isAvatarPresetValue(value: string | null | undefined): boolean {
  if (!value || !value.startsWith("preset:")) return false;
  const id = value.slice("preset:".length);
  return Boolean(STUDIO_AVATAR_PRESET_MAP[id]);
}

export function getAvatarPresetFromValue(
  value: string | null | undefined,
): StudioAvatarPreset | null {
  if (!value || !value.startsWith("preset:")) return null;
  const id = value.slice("preset:".length);
  return STUDIO_AVATAR_PRESET_MAP[id] ?? null;
}

export const RESERVED_USERNAMES = new Set([
  "admin",
  "administrator",
  "owner",
  "ascentlab",
  "ascent",
  "support",
  "help",
  "system",
  "official",
  "moderator",
  "mod",
  "staff",
  "root",
  "leaderboard",
  "studio",
  "settings",
  "pricing",
  "vault",
  "queue",
  "auth",
  "api",
  "null",
  "undefined",
]);

export function sanitizeUsernameInput(raw: string): string {
  return raw
    .trim()
    .replace(/^@+/, "")
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, "");
}

export function validateUsername(raw: string): {
  valid: boolean;
  normalized: string;
  error?: string;
} {
  const normalized = sanitizeUsernameInput(raw);
  if (!normalized) {
    return { valid: true, normalized: "" };
  }
  if (normalized.length < 3) {
    return {
      valid: false,
      normalized,
      error: "Username must be at least 3 characters.",
    };
  }
  if (normalized.length > 20) {
    return {
      valid: false,
      normalized,
      error: "Username must be 20 characters or fewer.",
    };
  }
  if (!/^[a-z][a-z0-9_]{2,19}$/.test(normalized)) {
    return {
      valid: false,
      normalized,
      error: "Start with a letter; use only lowercase letters, numbers, and underscores.",
    };
  }
  if (RESERVED_USERNAMES.has(normalized)) {
    return {
      valid: false,
      normalized,
      error: "That username is reserved. Please pick another handle.",
    };
  }
  return { valid: true, normalized };
}

export function isValidCustomPhotoDataUrl(val: string): boolean {
  if (!val || val.length > 52_000) return false;
  return (
    val.startsWith("data:image/jpeg;base64,") ||
    val.startsWith("data:image/webp;base64,") ||
    val.startsWith("data:image/png;base64,")
  );
}
