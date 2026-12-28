"use client";

import {
  Check,
  Clock,
  Cloud,
  History,
  LogIn,
  LogOut,
  Volume2,
  VolumeX,
} from "lucide-react";
import { motion } from "framer-motion";
import { STUDIO_CONFIG } from "@/config/studioConfig";
import type { FeynmanStep } from "@/lib/types";
import {
  SMOOTH_EASE,
  SNAPPY_SPRING,
} from "@/components/motion/MotionPrimitives";
import { BrandMark } from "./BrandMark";
import type { HeaderUserSummary } from "./HeroLaunchView";

interface StudioHeaderProps {
  currentStep: FeynmanStep;
  elapsedSeconds: number;
  isMuted: boolean;
  onToggleMute: () => void;
  historyCount: number;
  isHistoryOpen: boolean;
  onOpenHistory: () => void;
  user: HeaderUserSummary | null;
  isAuthLoading: boolean;
  onOpenAuth: () => void;
  onSignOut: () => void;
  onReturnHome: () => void;
}

const STEPS: Array<{ step: FeynmanStep; label: string; shortLabel: string }> = [
  { step: 1, label: "Choose Topic", shortLabel: "Topic" },
  { step: 2, label: "Teach Simply", shortLabel: "Teach" },
  { step: 3, label: "Spot Gaps", shortLabel: "Gaps" },
  { step: 4, label: "Simplify & Refine", shortLabel: "Refine" },
];

export function formatDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function getUserInitials(user: HeaderUserSummary): string {
  const source = user.displayName || user.email || "S";
  const parts = source.trim().split(/[\s@._-]+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export function StudioHeader({
  currentStep,
  elapsedSeconds,
  isMuted,
  onToggleMute,
  historyCount,
  isHistoryOpen,
  onOpenHistory,
  user,
  isAuthLoading,
  onOpenAuth,
  onSignOut,
  onReturnHome,
}: StudioHeaderProps) {
  return (
    <header className="ascent-glass-strong sticky top-0 z-30 border-x-0 border-t-0">
      <div className="mx-auto flex min-h-16 max-w-[1800px] flex-wrap items-center justify-between gap-2.5 px-4 py-2 xl:flex-nowrap xl:px-6">
        {/* Clickable AscentLab Brand Button (returns smoothly to panoramic hero) */}
        <button
          type="button"
          onClick={onReturnHome}
          title="Return to AscentLab home & pick a new topic"
          className="group flex items-center gap-2.5 rounded-xl px-1.5 py-1 text-left transition-all duration-300 hover:bg-white/5"
        >
          <BrandMark size={34} />
          <div>
            <span className="block text-base font-bold tracking-tight text-white leading-tight transition-colors group-hover:text-[#F5D0FE]">
              {STUDIO_CONFIG.appName}
            </span>
            <span className="block text-[11px] font-medium text-[#C4B5FD]/80">
              Change topic
            </span>
          </div>
        </button>

        {/* 4-Step Feynman Progress Indicator */}
        <nav
          aria-label="Feynman method progress"
          className="order-3 w-full overflow-x-auto pb-0.5 xl:order-2 xl:w-auto xl:overflow-visible xl:pb-0"
        >
          <ol className="flex items-center gap-1.5 sm:gap-2">
            {STEPS.map((item, idx) => {
              const isCompleted = item.step < currentStep;
              const isActive = item.step === currentStep;
              return (
                <li
                  key={item.step}
                  aria-current={isActive ? "step" : undefined}
                  className="flex shrink-0 items-center gap-1.5 sm:gap-2"
                >
                  <div
                    className={`relative flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${
                      isActive
                        ? "border-transparent text-white"
                        : isCompleted
                          ? "border-[#7C3AED]/45 bg-[#5F0099]/25 text-[#C4B5FD]"
                          : "border-[#C084FC]/14 bg-[#0D0A14]/55 text-[#9CA3AF]"
                    }`}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="studio-header-feynman-step"
                        transition={SNAPPY_SPRING}
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 z-0 rounded-full border border-[#D946EF]/80 bg-[#7C3AED]/25 shadow-[0_0_18px_rgba(217,70,239,0.28)]"
                      />
                    )}
                    <span
                      aria-hidden="true"
                      className={`relative z-10 flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-bold ${
                        isActive
                          ? "bg-gradient-to-br from-[#7C3AED] to-[#D946EF] text-white"
                          : isCompleted
                            ? "bg-[#7C3AED] text-white"
                            : "bg-[#414361] text-[#C4B5FD]"
                      }`}
                    >
                      {isCompleted ? <Check className="h-2.5 w-2.5" /> : item.step}
                    </span>
                    <span className="relative z-10 hidden sm:inline">
                      {item.label}
                    </span>
                    <span className="relative z-10 sm:hidden">
                      {item.shortLabel}
                    </span>
                  </div>
                  {idx < STEPS.length - 1 && (
                    <span
                      aria-hidden="true"
                      className="relative h-[2px] w-3 overflow-hidden rounded-full bg-[#414361]/60 sm:w-4"
                    >
                      <motion.span
                        initial={false}
                        animate={{ scaleX: isCompleted ? 1 : 0 }}
                        transition={{ duration: 0.3, ease: SMOOTH_EASE }}
                        className="absolute inset-0 origin-left bg-[#7C3AED]"
                      />
                    </span>
                  )}
                </li>
              );
            })}
          </ol>
        </nav>

        {/* Right Controls: Timer, Mute, History, Auth Sync */}
        <div className="order-2 flex flex-wrap items-center gap-2 xl:order-3">
          {/* Session Timer */}
          <div
            aria-label={`Session timer ${formatDuration(elapsedSeconds)}`}
            className="flex items-center gap-1.5 rounded-full border border-[#C084FC]/16 bg-[#0D0A14]/65 px-3 py-1.5 font-mono text-xs font-semibold tabular-nums text-[#E9D5FF]"
          >
            <Clock className="h-3.5 w-3.5 text-[#D946EF]" aria-hidden="true" />
            <span>{formatDuration(elapsedSeconds)}</span>
          </div>

          {/* AI Voice Mute Toggle */}
          <button
            type="button"
            aria-pressed={isMuted}
            aria-label={isMuted ? "Unmute AI voice" : "Mute AI voice"}
            title={isMuted ? "Unmute AI voice" : "Mute AI voice"}
            onClick={onToggleMute}
            className={`inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-all duration-300 ${
              isMuted
                ? "border-rose-400/45 bg-rose-500/15 text-rose-200 hover:bg-rose-500/25"
                : "border-[#C084FC]/16 bg-[#0D0A14]/65 text-[#E9D5FF] hover:border-[#D946EF]/50 hover:text-white"
            }`}
          >
            {isMuted ? (
              <VolumeX className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Volume2 className="h-4 w-4 text-[#D946EF]" aria-hidden="true" />
            )}
            <span className="hidden md:inline">
              {isMuted ? "Muted" : "Voice"}
            </span>
          </button>

          {/* History Drawer Button */}
          <button
            type="button"
            aria-controls="history-drawer"
            aria-expanded={isHistoryOpen}
            onClick={onOpenHistory}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-[#C084FC]/16 bg-[#0D0A14]/65 px-3 py-1.5 text-xs font-medium text-[#E9D5FF] transition-all duration-300 hover:border-[#7C3AED] hover:bg-[#7C3AED]/15 hover:text-white"
          >
            <History className="h-4 w-4 text-[#C4B5FD]" aria-hidden="true" />
            <span>History</span>
            {historyCount > 0 && (
              <span className="rounded-full bg-[#7C3AED]/40 px-1.5 py-0.5 text-[10px] font-bold text-white">
                {historyCount}
              </span>
            )}
          </button>

          {/* Student Auth / Cloud Sync Control */}
          {user ? (
            <div className="flex items-center gap-1.5 rounded-full border border-[#7C3AED]/45 bg-[#5F0099]/25 py-1 pr-1.5 pl-2">
              <span
                aria-hidden="true"
                className="flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-br from-[#7C3AED] to-[#D946EF] text-[10px] font-bold text-white"
              >
                {getUserInitials(user)}
              </span>
              <div className="hidden text-left sm:block">
                <p className="max-w-[110px] truncate text-[11px] font-semibold leading-tight text-white">
                  {user.displayName || user.email?.split("@")[0] || "Student"}
                </p>
                <p className="flex items-center gap-1 text-[10px] font-medium text-[#C4B5FD]">
                  <Cloud className="h-2.5 w-2.5 text-[#D946EF]" aria-hidden="true" />
                  <span>Cloud Sync</span>
                </p>
              </div>
              <button
                type="button"
                aria-label="Sign out"
                title="Sign out"
                onClick={onSignOut}
                className="inline-flex min-h-7 min-w-7 items-center justify-center rounded-full text-[#C4B5FD] transition-colors hover:bg-white/10 hover:text-white"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={isAuthLoading}
              onClick={onOpenAuth}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-[#D946EF]/45 bg-[#5F0099]/30 px-3 py-1.5 text-xs font-semibold text-[#F5D0FE] transition-all duration-300 hover:border-[#D946EF] hover:bg-[#7C3AED]/40 hover:text-white disabled:opacity-50"
            >
              <LogIn className="h-3.5 w-3.5 text-[#D946EF]" aria-hidden="true" />
              <span className="hidden sm:inline">Sign In to Sync</span>
              <span className="sm:hidden">Sign In</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
