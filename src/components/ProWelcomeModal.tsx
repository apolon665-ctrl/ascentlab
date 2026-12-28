"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  Crown,
  Flame,
  ImagePlus,
  Timer,
  Users,
  X,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { AscentLabIcon } from "@/components/AscentLabIcon";

const PRO_HIGHLIGHTS = [
  { icon: Timer, text: "Unlimited daily sessions & 20-minute deep-dive timer" },
  {
    icon: Users,
    text: "Strict Exam Grader, University Professor, Debater & Custom AI Builder",
  },
  {
    icon: ImagePlus,
    text: "Upload handwritten notes/textbook photos & Export PDF study sheets",
  },
  {
    icon: Flame,
    text: "Deep Gap-Analysis, Auto-Flashcards, Oral Exam Mode & 2 Streak Freezes/mo",
  },
];

export function ProWelcomeModal() {
  const router = useRouter();
  const { justUpgradedToPro, dismissUpgradeCelebration, profile } = useAuth();
  const dialogRef = useRef<HTMLDialogElement | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (justUpgradedToPro && !dialog.open) {
      dialog.showModal();
    } else if (!justUpgradedToPro && dialog.open) {
      dialog.close();
    }
  }, [justUpgradedToPro]);

  if (!justUpgradedToPro) return null;

  const planLabel =
    profile?.planType === "lifetime"
      ? "Lifetime Pass"
      : profile?.planType === "yearly"
        ? "Yearly Plan"
        : "Monthly Plan";

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="pro-welcome-title"
      onCancel={(e) => {
        e.preventDefault();
        dismissUpgradeCelebration();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) dismissUpgradeCelebration();
      }}
      className="m-auto w-[min(92vw,480px)] rounded-2xl border border-[#D946EF]/40 bg-[#130D20] p-0 text-[#F8FAFC] shadow-[0_28px_80px_rgba(124,58,237,0.45)] backdrop:bg-black/75 backdrop:backdrop-blur-md"
    >
      <div className="relative overflow-hidden p-6">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 left-1/2 h-44 w-72 -translate-x-1/2 rounded-full bg-gradient-to-r from-[#7C3AED]/35 to-[#D946EF]/35 blur-3xl"
        />

        <div className="relative flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#A855F7]/30 bg-[#1A1229]">
              <AscentLabIcon size={28} />
            </div>
            <div>
              <span className="inline-flex items-center gap-1 rounded-md border border-[#A855F7]/35 bg-[#7C3AED]/20 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#C4B5FD]">
                <Crown className="h-2.5 w-2.5 text-[#A855F7]" aria-hidden="true" />
                {planLabel} Active
              </span>
              <h2
                id="pro-welcome-title"
                className="mt-1 text-xl font-bold tracking-tight text-white"
              >
                Welcome to AscentLab Pro!
              </h2>
            </div>
          </div>

          <button
            type="button"
            aria-label="Close welcome modal"
            onClick={dismissUpgradeCelebration}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.08] bg-[#1a1229] text-[#94A3B8] transition-colors hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <p className="relative mt-3 text-xs leading-relaxed text-[#CBD5E1]">
          Your account upgraded automatically in real time — every Pro study
          tool, AI persona, and whiteboard vision upgrade is unlocked right now.
        </p>

        <ul className="relative mt-4 space-y-2.5">
          {PRO_HIGHLIGHTS.map((item) => {
            const Icon = item.icon;
            return (
              <li
                key={item.text}
                className="flex items-start gap-2.5 rounded-xl border border-white/[0.08] bg-[#1a1229]/90 px-3 py-2.5 text-xs text-[#E2E8F0]"
              >
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-[#7C3AED]/25 text-[#D946EF]">
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
                <span>{item.text}</span>
              </li>
            );
          })}
        </ul>

        <div className="relative mt-6 flex flex-col gap-2 sm:flex-row">
          <button
            type="button"
            onClick={() => {
              dismissUpgradeCelebration();
              router.push("/studio");
            }}
            className="inline-flex min-h-10 flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#D946EF] px-4 py-2 text-xs font-semibold text-white transition-all hover:brightness-110"
          >
            <Check className="h-4 w-4" aria-hidden="true" />
            <span>Start a Pro Session</span>
          </button>
          <button
            type="button"
            onClick={dismissUpgradeCelebration}
            className="inline-flex min-h-10 items-center justify-center rounded-xl border border-white/[0.08] bg-[#1a1229] px-4 py-2 text-xs font-medium text-[#CBD5E1] transition-colors hover:border-purple-400/25 hover:text-white"
          >
            Continue Here
          </button>
        </div>
      </div>
    </dialog>
  );
}
