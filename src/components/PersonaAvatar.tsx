"use client";

import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { GraduationCap, HelpCircle } from "lucide-react";
import { useAppearance } from "@/context/AppearanceContext";
import { PERSONA_META, type PersonaId, type VoiceStatus } from "@/lib/types";
import { SMOOTH_EASE } from "@/components/motion/MotionPrimitives";

interface PersonaAvatarProps {
  persona: PersonaId;
  size?: 28 | 44 | 48 | 56;
  voiceStatus?: VoiceStatus;
  className?: string;
}

export function PersonaAvatar({
  persona,
  size = 48,
  voiceStatus = "idle",
  className = "",
}: PersonaAvatarProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const { appearance } = useAppearance();
  const prefersReduced = useReducedMotion();
  const isBeige = false;
  const isLight = appearance !== "original";
  const meta = PERSONA_META[persona];
  const imgFailed = failedSrc === meta.avatarPath;
  const isThinking = voiceStatus === "thinking";
  const isSpeaking = voiceStatus === "speaking";

  const ringPadding = size >= 44 ? 3 : 2;
  const outerSize = size + ringPadding * 2;

  return (
    <div
      style={{ width: outerSize, height: outerSize }}
      className={`relative inline-flex shrink-0 items-center justify-center rounded-full ${className}`}
    >
      {/* AI Speaking: rhythmic glowing halo that smoothly collapses the instant SpeechSynthesis ends */}
      <AnimatePresence>
        {isSpeaking && (
          <>
            <motion.span
              key="speaking-halo-outer"
              aria-hidden="true"
              initial={{ scale: 0.85, opacity: 0 }}
              animate={
                prefersReduced
                  ? { scale: 1.05, opacity: 0.5 }
                  : { scale: [1, 1.18, 1], opacity: [0.72, 0.22, 0.72] }
              }
              exit={{
                scale: 0.82,
                opacity: 0,
                transition: { duration: 0.2, ease: SMOOTH_EASE },
              }}
              transition={{
                duration: 1.15,
                repeat: Infinity,
                ease: "easeInOut",
              }}
              className="pointer-events-none absolute -inset-1.5 rounded-full border border-[#D946EF]/75 bg-[#D946EF]/15"
            />
            <motion.span
              key="speaking-ring-inner"
              aria-hidden="true"
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 0.95 }}
              exit={{
                scale: 0.9,
                opacity: 0,
                transition: { duration: 0.18, ease: SMOOTH_EASE },
              }}
              className="pointer-events-none absolute inset-0 rounded-full"
              style={{
                background: isBeige
                  ? "linear-gradient(45deg, #9A4220, #C26B3E, #E5C19C)"
                  : "linear-gradient(45deg, #7C3AED, #D946EF, #C4B5FD)",
              }}
            />
          </>
        )}
      </AnimatePresence>

      {/* AI Thinking: smooth GPU-composited rotating purple-to-orchid conic border ring */}
      <AnimatePresence>
        {isThinking && (
          <motion.span
            key="thinking-orbit"
            aria-hidden="true"
            initial={{ opacity: 0, scale: 0.92 }}
            animate={
              prefersReduced
                ? { opacity: 1, scale: 1 }
                : { opacity: 1, scale: 1, rotate: 360 }
            }
            exit={{
              opacity: 0,
              scale: 0.92,
              transition: { duration: 0.2, ease: SMOOTH_EASE },
            }}
            transition={
              prefersReduced
                ? { duration: 0.15 }
                : {
                    opacity: { duration: 0.2 },
                    scale: { duration: 0.2 },
                    rotate: { duration: 2.1, repeat: Infinity, ease: "linear" },
                  }
            }
            className="pointer-events-none absolute inset-0 rounded-full"
            style={{
              background: isBeige
                ? "conic-gradient(from 0deg, #7A2E14, #9E4722, #D48758, #F3EADA, #9E4722, #7A2E14)"
                : "conic-gradient(from 0deg, #5F0099, #7C3AED, #D946EF, #F5D0FE, #7C3AED, #5F0099)",
            }}
          />
        )}
      </AnimatePresence>

      {/* Default / Listening subtle hairline ring */}
      {!isThinking && !isSpeaking && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-full border transition-colors duration-300"
          style={
            isBeige
              ? {
                  borderColor: "rgba(158, 71, 34, 0.34)",
                  background:
                    "linear-gradient(135deg, rgba(184, 86, 44, 0.22), rgba(227, 213, 188, 0.45))",
                }
              : isLight
                ? {
                    borderColor: "rgba(109, 40, 217, 0.28)",
                    background:
                      "linear-gradient(135deg, rgba(109, 40, 217, 0.16), rgba(234, 228, 248, 0.5))",
                  }
                : {
                    borderColor: `${meta.accentColor}80`,
                    background: `linear-gradient(135deg, ${meta.accentColor}44, rgba(95,0,153,0.22))`,
                  }
          }
        />
      )}

      {/* Inner circular mask & portrait */}
      <div
        style={{ width: size, height: size }}
        className="relative z-10 overflow-hidden rounded-full bg-[#161124] ring-2 ring-[#0D0A14]"
      >
        {imgFailed ? (
          <span className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#5F0099] to-[#7C3AED] text-white">
            {persona === "examiner" ? (
              <GraduationCap className="h-1/2 w-1/2" aria-hidden="true" />
            ) : (
              <HelpCircle className="h-1/2 w-1/2" aria-hidden="true" />
            )}
          </span>
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={meta.avatarPath}
            alt={meta.name}
            width={size}
            height={size}
            onError={() => setFailedSrc(meta.avatarPath)}
            className="h-full w-full object-cover object-top"
          />
        )}
      </div>
    </div>
  );
}
