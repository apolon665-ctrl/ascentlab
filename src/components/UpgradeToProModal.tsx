"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowRight,
  Check,
  KeyRound,
  Loader2,
  Lock,
  Sparkles,
  X,
} from "lucide-react";
import { STUDIO_CONFIG } from "@/config/studioConfig";
import { AscentLabIcon } from "@/components/AscentLabIcon";
import { MODAL_CARD_TRANSITION } from "@/components/motion/MotionPrimitives";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import type { PaymentProvider, PlanType } from "@/lib/types";

export interface UpgradeModalPayload {
  featureName?: string;
  reason?: string;
}

interface UpgradeToProModalProps {
  isOpen: boolean;
  payload: UpgradeModalPayload | null;
  onClose: () => void;
}

const COMPARISON_ROWS: Array<{
  label: string;
  free: string;
  pro: string;
}> = [
  { label: "Daily Sessions", free: "3 / day", pro: "Unlimited" },
  { label: "Session Timer", free: "5 min", pro: "20 min" },
  { label: "AI Personas", free: "2 Default", pro: "All 5 + Custom Builder" },
  { label: "Whiteboard Vision", free: "Hand-drawn", pro: "+ Photo Upload & PDF Export" },
  { label: "Study Tools", free: "Basic Report", pro: "Deep Gaps, Flashcards, Oral Exam" },
  { label: "Study Queue & Streaks", free: "5 topics · 0 freezes", pro: "Unlimited · 2 freezes/mo" },
];

export function UpgradeToProModal({
  isOpen,
  payload,
  onClose,
}: UpgradeToProModalProps) {
  const router = useRouter();
  const { user, refreshCloudData } = useAuth();
  const { showToast } = useToast();
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const prefersReduced = useReducedMotion();

  const [selectedPlan, setSelectedPlan] = useState<PlanType>("yearly");
  const [currency, setCurrency] = useState<"USD" | "UZS">("USD");
  const [provider, setProvider] = useState<PaymentProvider>("polar");
  const [isCheckingOut, setIsCheckingOut] = useState(false);

  const [showPromoBox, setShowPromoBox] = useState(false);
  const [promoCode, setPromoCode] = useState("");
  const [isRedeeming, setIsRedeeming] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (isOpen && !dialog.open) {
      dialog.showModal();
    }
  }, [isOpen]);

  const plans = STUDIO_CONFIG.monetization.plans;
  const activePlanCfg = plans[selectedPlan];

  const formatPrice = (planType: PlanType) => {
    const p = plans[planType];
    if (currency === "UZS") {
      return `${p.priceUzs.toLocaleString("en-US")} UZS`;
    }
    return `$${p.priceUsd}`;
  };

  const handleCheckout = async () => {
    if (!user) {
      onClose();
      router.push(`/auth?next=${encodeURIComponent("/pricing")}`);
      return;
    }

    setIsCheckingOut(true);
    try {
      const idToken = await user.getIdToken();
      const res = await fetch("/api/create-checkout", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          uid: user.uid,
          email: user.email ?? "",
          planType: selectedPlan,
          provider:
            currency === "UZS" &&
            (provider === "polar" ||
              provider === "paddle" ||
              provider === "stripe")
              ? "payme"
              : provider,
          currency,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        checkoutUrl?: string;
        testModeCompleted?: boolean;
        paymentId?: string;
        error?: string;
      };

      if (!res.ok) {
        showToast(
          data.error || "Could not start checkout right now. Please try again.",
          "error",
        );
        return;
      }

      if (data.testModeCompleted) {
        showToast("Test Mode checkout completed — unlocking AscentLab Pro!", "success");
        await refreshCloudData();
        onClose();
        return;
      }

      if (data.checkoutUrl) {
        window.location.assign(data.checkoutUrl);
        return;
      }

      showToast("Checkout created. Waiting for payment confirmation...", "info");
    } catch {
      showToast("Network error starting checkout. Please try again.", "error");
    } finally {
      setIsCheckingOut(false);
    }
  };

  const handleRedeemCode = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = promoCode.trim().toUpperCase();
    if (!cleaned) return;
    if (!user) {
      onClose();
      router.push(`/auth?next=${encodeURIComponent("/pricing")}`);
      return;
    }

    setIsRedeeming(true);
    try {
      const idToken = await user.getIdToken();
      const res = await fetch("/api/redeem-code", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ code: cleaned }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        message?: string;
        error?: string;
      };
      if (!res.ok) {
        showToast(data.error || "Invalid or expired activation code.", "error");
        return;
      }
      showToast(data.message || "Activation code applied — AscentLab Pro unlocked!", "success");
      setPromoCode("");
      await refreshCloudData();
      onClose();
    } catch {
      showToast("Network error redeeming code. Please try again.", "error");
    } finally {
      setIsRedeeming(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="upgrade-pro-modal-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (cardRef.current && !cardRef.current.contains(e.target as Node)) {
          onClose();
        }
      }}
      className="studio-modal"
    >
      <AnimatePresence
        onExitComplete={() => {
          if (dialogRef.current?.open) {
            dialogRef.current.close();
          }
        }}
      >
        {isOpen && (
          <motion.div
            key="upgrade-modal-shell"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="flex min-h-full w-full items-center justify-center p-3 sm:p-5"
          >
            <motion.div
              ref={cardRef}
              initial={
                prefersReduced
                  ? { opacity: 1, scale: 1, y: 0 }
                  : { opacity: 0, scale: 0.96, y: 10 }
              }
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={
                prefersReduced
                  ? { opacity: 0 }
                  : { opacity: 0, scale: 0.96, y: 6 }
              }
              transition={MODAL_CARD_TRANSITION}
              className="studio-modal-card max-h-[92dvh] w-[min(94vw,680px)] overflow-y-auto rounded-2xl border border-purple-400/25 bg-[#130D20] text-[#F8FAFC] shadow-[0_28px_80px_rgba(0,0,0,0.75)]"
            >
              <div className="p-5 sm:p-6">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#A855F7]/35 bg-[#7C3AED]/15 px-2.5 py-0.5 text-[11px] font-semibold text-[#C4B5FD]">
              <AscentLabIcon size={14} />
              <span>{STUDIO_CONFIG.monetization.proBrandName}</span>
            </span>
            <h2
              id="upgrade-pro-modal-title"
              className="mt-2 text-xl font-bold tracking-tight text-white"
            >
              {payload?.featureName
                ? `Unlock ${payload.featureName}`
                : "Upgrade to AscentLab Pro"}
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[#94A3B8]">
              {payload?.reason ||
                "Remove daily limits, unlock all AI examiners, upload handwritten notes to the whiteboard, and generate automatic flashcards."}
            </p>
          </div>

          <button
            type="button"
            aria-label="Close upgrade dialog"
            onClick={onClose}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/[0.08] bg-[#1a1229] text-[#94A3B8] transition-colors hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Plan Selector + Currency Toggle */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-[#94A3B8]">
            Choose your pass
          </span>
          <div
            role="group"
            aria-label="Currency selector"
            className="inline-flex rounded-lg border border-white/[0.08] bg-[#1a1229] p-0.5 text-[11px]"
          >
            {(["USD", "UZS"] as const).map((curr) => (
              <button
                key={curr}
                type="button"
                onClick={() => {
                  setCurrency(curr);
                  setProvider(curr === "UZS" ? "payme" : "polar");
                }}
                className={`rounded-md px-2.5 py-1 font-semibold transition-colors ${
                  currency === curr
                    ? "bg-[#7C3AED] text-white"
                    : "text-[#94A3B8] hover:text-white"
                }`}
              >
                {curr}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          {(["monthly", "yearly", "lifetime"] as PlanType[]).map((type) => {
            const plan = plans[type];
            const selected = selectedPlan === type;
            return (
              <button
                key={type}
                type="button"
                onClick={() => setSelectedPlan(type)}
                className={`flex flex-col justify-between rounded-xl border p-3.5 text-left transition-all ${
                  selected
                    ? "border-[#D946EF]/60 bg-[#1B1530] ring-1 ring-[#D946EF]/35"
                    : "border-white/[0.08] bg-[#1a1229]/75 hover:border-purple-400/25"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-semibold text-white">
                      {plan.label}
                    </span>
                    <span
                      className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
                        type === "yearly"
                          ? "bg-[#D946EF]/20 text-[#F5D0FE]"
                          : "bg-white/[0.06] text-[#C4B5FD]"
                      }`}
                    >
                      {plan.badge}
                    </span>
                  </div>
                  <div className="mt-2 flex items-baseline gap-1">
                    <span className="font-mono text-lg font-bold text-white">
                      {formatPrice(type)}
                    </span>
                    <span className="text-[11px] text-[#94A3B8]">
                      {plan.billingSuffix}
                    </span>
                  </div>
                </div>
                <p className="mt-2 text-[11px] leading-snug text-[#94A3B8]">
                  {plan.description}
                </p>
              </button>
            );
          })}
        </div>

        {/* Free vs Pro Compact Comparison Table */}
        <div className="mt-5 overflow-hidden rounded-xl border border-white/[0.08] bg-[#0D0916]/80">
          <div className="grid grid-cols-[1.1fr_0.9fr_1.15fr] border-b border-white/[0.08] bg-[#1a1229]/80 px-3.5 py-2 text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8]">
            <span>Feature</span>
            <span>Free</span>
            <span className="text-[#F5D0FE]">AscentLab Pro</span>
          </div>
          <div className="divide-y divide-white/[0.06]">
            {COMPARISON_ROWS.map((row) => (
              <div
                key={row.label}
                className="grid grid-cols-[1.1fr_0.9fr_1.15fr] items-center gap-2 px-3.5 py-2 text-xs"
              >
                <span className="font-medium text-[#E2E8F0]">{row.label}</span>
                <span className="flex items-center gap-1 text-[#94A3B8]">
                  <Lock className="h-3 w-3 shrink-0 opacity-50" aria-hidden="true" />
                  <span>{row.free}</span>
                </span>
                <span className="flex items-center gap-1 font-medium text-[#F5D0FE]">
                  <Check className="h-3.5 w-3.5 shrink-0 text-[#D946EF]" aria-hidden="true" />
                  <span>{row.pro}</span>
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Payment Provider Pills */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-medium text-[#94A3B8]">
            Payment method:
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              currency === "UZS"
                ? ([
                    { id: "payme", label: "Payme (UZS)" },
                    { id: "click", label: "Click (UZS)" },
                  ] as const)
                : ([
                    { id: "polar", label: "Polar / Card" },
                    { id: "paddle", label: "Paddle" },
                    { id: "stripe", label: "Stripe" },
                  ] as const)
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setProvider(opt.id)}
                className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                  provider === opt.id
                    ? "border-purple-400/50 bg-[#1B1530] text-white"
                    : "border-white/[0.08] bg-[#1a1229] text-[#94A3B8] hover:text-white"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Primary Checkout CTA */}
        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          <button
            type="button"
            disabled={isCheckingOut}
            onClick={() => void handleCheckout()}
            className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#D946EF] px-4 py-2.5 text-sm font-semibold text-white transition-all hover:brightness-110 disabled:opacity-50"
          >
            {isCheckingOut ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Preparing Checkout...</span>
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                <span>
                  {user
                    ? `Upgrade to ${activePlanCfg.label} (${formatPrice(selectedPlan)})`
                    : "Sign In & Upgrade to AscentLab Pro"}
                </span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </>
            )}
          </button>

          <Link
            href="/pricing"
            onClick={onClose}
            className="inline-flex min-h-11 items-center justify-center rounded-xl border border-white/[0.08] bg-[#1a1229] px-4 py-2.5 text-xs font-semibold text-[#CBD5E1] transition-colors hover:border-purple-400/25 hover:text-white"
          >
            Full Pricing
          </Link>
        </div>

        {/* Promo / Activation Code Section */}
        <div className="mt-4 border-t border-white/[0.08] pt-3.5">
          {!showPromoBox ? (
            <button
              type="button"
              onClick={() => setShowPromoBox(true)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#C4B5FD] transition-colors hover:text-white"
            >
              <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Have an activation or school promo code?</span>
            </button>
          ) : (
            <form
              onSubmit={(e) => void handleRedeemCode(e)}
              className="flex flex-col gap-2 sm:flex-row"
            >
              <input
                type="text"
                value={promoCode}
                onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
                placeholder="Enter code (e.g. ASCENT-BETA30)"
                className="min-h-9 flex-1 rounded-lg border border-white/[0.08] bg-[#1a1229] px-3 py-1.5 font-mono text-xs uppercase text-white placeholder:normal-case placeholder:text-[#94A3B8]/60 focus:border-[#7C3AED] focus:outline-none"
              />
              <button
                type="submit"
                disabled={isRedeeming || !promoCode.trim()}
                className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg border border-purple-400/35 bg-[#1B1530] px-3.5 py-1.5 text-xs font-semibold text-[#F5D0FE] transition-colors hover:bg-[#261845] disabled:opacity-45"
              >
                {isRedeeming ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>Redeem</span>
              </button>
            </form>
          )}
        </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </dialog>
  );
}
