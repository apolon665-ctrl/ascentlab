"use client";

import { useState } from "react";
import { getAvatarPresetFromValue } from "@/lib/avatars";

interface UserAvatarProps {
  name?: string | null;
  email?: string | null;
  photoURL?: string | null;
  size?: 28 | 32 | 36 | 44 | 56 | 64 | 72 | 80;
  className?: string;
}

function getInitials(name?: string | null, email?: string | null): string {
  const source = (name || email || "S").trim();
  const parts = source.split(/[\s@._-]+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export function UserAvatar({
  name,
  email,
  photoURL,
  size = 32,
  className = "",
}: UserAvatarProps) {
  // Track the exact failed URL so switching photos immediately resets error state
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  const preset = getAvatarPresetFromValue(photoURL);
  const initialsFontPx = Math.max(10, Math.round(size * 0.34));
  const emojiFontPx = Math.max(14, Math.round(size * 0.48));

  if (preset) {
    return (
      <span
        role="img"
        aria-label={`${name || "Student"} avatar (${preset.label})`}
        style={{
          width: size,
          height: size,
          background: preset.gradient,
          fontSize: emojiFontPx,
        }}
        className={`preserve-dark inline-flex shrink-0 select-none items-center justify-center rounded-full border border-white/20 shadow-sm ${className}`}
      >
        <span aria-hidden="true" className="leading-none">
          {preset.emoji}
        </span>
      </span>
    );
  }

  const usableUrl =
    photoURL && photoURL !== "none" && failedSrc !== photoURL ? photoURL : null;

  if (usableUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={usableUrl}
        alt={name || email || "Student avatar"}
        width={size}
        height={size}
        referrerPolicy="no-referrer"
        onError={() => setFailedSrc(usableUrl)}
        style={{ width: size, height: size }}
        className={`shrink-0 rounded-full border border-white/[0.14] object-cover ${className}`}
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      style={{ width: size, height: size, fontSize: initialsFontPx }}
      className={`preserve-dark inline-flex shrink-0 select-none items-center justify-center rounded-full bg-gradient-to-br from-[#7C3AED] to-[#D946EF] font-bold text-white ${className}`}
    >
      {getInitials(name, email)}
    </span>
  );
}
