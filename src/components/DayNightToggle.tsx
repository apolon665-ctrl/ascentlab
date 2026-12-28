"use client";

import { useRef } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Moon, Sun } from "lucide-react";
import { useAppearance } from "@/context/AppearanceContext";
import { SNAPPY_SPRING } from "@/components/motion/MotionPrimitives";

interface DayNightToggleProps {
  /** "menu" renders the full Day/Night pill row in the main sidebar; "icon" renders a compact square toggle for collapsed sidebar / mobile header. */
  variant?: "menu" | "icon";
  className?: string;
}

export function DayNightToggle({
  variant = "menu",
  className = "",
}: DayNightToggleProps) {
  const { isNightMode, toggleDayNight } = useAppearance();
  const prefersReduced = useReducedMotion();
  const buttonRef = useRef<HTMLButtonElement | null>(null);

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    const rect = buttonRef.current?.getBoundingClientRect();
    const x = rect ? rect.left + rect.width / 2 : e.clientX;
    const y = rect ? rect.top + rect.height / 2 : e.clientY;
    toggleDayNight({ x, y });
  };

  if (variant === "icon") {
    return (
      <motion.button
        ref={buttonRef}
        type="button"
        whileTap={prefersReduced ? undefined : { scale: 0.9 }}
        onClick={handleClick}
        aria-label={isNightMode ? "Switch to Day Mode" : "Switch to Night Mode"}
        title={isNightMode ? "Switch to Day Mode" : "Switch to Night Mode"}
        className={`relative inline-flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-white/[0.1] bg-[#1a1229] transition-colors hover:border-purple-400/40 ${className}`}
      >
        <AnimatePresence mode="wait" initial={false}>
          {isNightMode ? (
            <motion.span
              key="moon-icon"
              initial={prefersReduced ? false : { rotate: -70, scale: 0.5, opacity: 0 }}
              animate={{ rotate: 0, scale: 1, opacity: 1 }}
              exit={prefersReduced ? { opacity: 0 } : { rotate: 70, scale: 0.5, opacity: 0 }}
              transition={SNAPPY_SPRING}
              className="inline-flex items-center justify-center text-[#C4B5FD]"
            >
              <Moon className="h-4 w-4 fill-[#C4B5FD]/25" aria-hidden="true" />
            </motion.span>
          ) : (
            <motion.span
              key="sun-icon"
              initial={prefersReduced ? false : { rotate: 70, scale: 0.5, opacity: 0 }}
              animate={{ rotate: 0, scale: 1, opacity: 1 }}
              exit={prefersReduced ? { opacity: 0 } : { rotate: -70, scale: 0.5, opacity: 0 }}
              transition={SNAPPY_SPRING}
              className="inline-flex items-center justify-center text-amber-500"
            >
              <Sun className="h-4 w-4 fill-amber-400/30" aria-hidden="true" />
            </motion.span>
          )}
        </AnimatePresence>
      </motion.button>
    );
  }

  return (
    <motion.button
      ref={buttonRef}
      type="button"
      whileTap={prefersReduced ? undefined : { scale: 0.97 }}
      onClick={handleClick}
      aria-label={isNightMode ? "Switch to Day Mode" : "Switch to Night Mode"}
      aria-pressed={isNightMode}
      className={`group relative flex min-h-10 w-full items-center justify-between gap-2.5 rounded-xl border border-white/[0.08] bg-[#1a1229]/85 px-3 py-2 text-xs font-semibold transition-colors hover:border-purple-400/35 ${className}`}
    >
      <span className="flex min-w-0 items-center gap-2.5">
        <span
          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg transition-colors ${
            isNightMode
              ? "bg-[#7C3AED]/25 text-[#C4B5FD]"
              : "bg-amber-400/20 text-amber-500"
          }`}
        >
          <AnimatePresence mode="wait" initial={false}>
            {isNightMode ? (
              <motion.span
                key="menu-moon"
                initial={prefersReduced ? false : { rotate: -60, scale: 0.6, opacity: 0 }}
                animate={{ rotate: 0, scale: 1, opacity: 1 }}
                exit={prefersReduced ? { opacity: 0 } : { rotate: 60, scale: 0.6, opacity: 0 }}
                transition={SNAPPY_SPRING}
              >
                <Moon className="h-3.5 w-3.5 fill-[#C4B5FD]/30" aria-hidden="true" />
              </motion.span>
            ) : (
              <motion.span
                key="menu-sun"
                initial={prefersReduced ? false : { rotate: 60, scale: 0.6, opacity: 0 }}
                animate={{ rotate: 0, scale: 1, opacity: 1 }}
                exit={prefersReduced ? { opacity: 0 } : { rotate: -60, scale: 0.6, opacity: 0 }}
                transition={SNAPPY_SPRING}
              >
                <Sun className="h-3.5 w-3.5 fill-amber-400/30" aria-hidden="true" />
              </motion.span>
            )}
          </AnimatePresence>
        </span>
        <span className="truncate text-[#F8FAFC]">
          {isNightMode ? "Night Mode" : "Day Mode"}
        </span>
      </span>

      {/* Tactile Sliding Day / Night Pill Track */}
      <span
        aria-hidden="true"
        className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border p-0.5 transition-colors duration-300 ${
          isNightMode
            ? "border-[#A855F7]/50 bg-[#2E1065]"
            : "border-amber-400/60 bg-amber-100"
        }`}
      >
        <motion.span
          layout
          transition={SNAPPY_SPRING}
          className={`flex h-3.5 w-3.5 items-center justify-center rounded-full shadow-sm ${
            isNightMode
              ? "ml-auto bg-gradient-to-br from-[#C4B5FD] to-[#7C3AED]"
              : "mr-auto bg-gradient-to-br from-amber-400 to-orange-500"
          }`}
        />
      </span>
    </motion.button>
  );
}
