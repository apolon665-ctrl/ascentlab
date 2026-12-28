"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Check,
  Flame,
  KeyRound,
  Loader2,
  Lock,
  ShieldCheck,
  Sparkles,
  Zap,
} from "lucide-react";
import { STUDIO_CONFIG } from "@/config/studioConfig";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { useEntitlements } from "@/hooks/useEntitlements";
import type { PaymentCurrency, PaymentProvider, PlanType } from "@/lib/types";
import { AppShell } from "./AppShell";
import { AscentLabIcon } from "./AscentLabIcon";

const FEATURE_MATRIX: Array<{
  category: string;
  feature: string;
  free: string;
  pro: string;
}> = [
  {
    category: "Sessions",
    feature: "Daily Feynman Sessions",
    free: "3 per day",
    pro: "Unlimited",
  },
  {
    category: "Sessions",
    feature: "Max Session Timer",
    free: "5 minutes",
    pro: "20 minutes",
  },
  {
    category: "Sessions",
    feature: "Timed Oral Exam Simulator",
    free: "Locked",
    pro: "Included",
  },
  {
    category: "AI Personas",
    feature: "Curious 5th-Grader & Skeptical Examiner",
    free: "Included",
    pro: "Included",
  },
  {
    category: "AI Personas",
    feature: "Strict Exam Grader, University Professor & Debater",
    free: "Locked",
    pro: "All Unlocked",
  },
  {
    category: "AI Personas",
    feature: "Custom Persona Builder",
    free: "Locked",
    pro: "Unlimited Custom Prompts",
  },
  {
    category: "Whiteboard",
    feature: "Live Hand-Drawn Whiteboard + Gemini Vision",
    free: "Included",
    pro: "Included",
  },
  {
    category: "Whiteboard",
    feature: "Handwritten Notes & Textbook Photo Upload",
    free: "Locked",
    pro: "Included",
  },
  {
    category: "Whiteboard",
    feature: "Export Whiteboard & Notes as PDF",
    free: "Locked",
    pro: "Included",
  },
  {
    category: "Feedback",
    feature: "Deep Gap-Analysis & Auto-Generated Flashcards",
    free: "Locked",
    pro: "Every Graded Session",
  },
  {
    category: "Progress",
    feature: "Study Queue Capacity",
    free: "Up to 5 topics",
    pro: "Unlimited",
  },
  {
    category: "Progress",
    feature: "Monthly Streak Freezes",
    free: "0 / month",
    pro: "2 / month",
  },
];

export function PricingView() {
  const router = useRouter();
  const { user, refreshCloudData } = useAuth();
  const { showToast } = useToast();
  const entitlements = useEntitlements();

  const [currency, setCurrency] = useState<PaymentCurrency>("USD");
  const [provider, setProvider] = useState<PaymentProvider>("polar");
  const [checkoutPlanLoading, setCheckoutPlanLoading] =
    useState<PlanType | null>(null);

  const [promoCode, setPromoCode] = useState("");
  const [isRedeeming, setIsRedeeming] = useState(false);
  const [showExtendPlans, setShowExtendPlans] = useState(false);

  const plans = STUDIO_CONFIG.monetization.plans;

  const formatPrice = (planType: PlanType) => {
    const plan = plans[planType];
    if (currency === "UZS") {
      return `${plan.priceUzs.toLocaleString("en-US")} UZS`;
    }
    return `$${plan.priceUsd}`;
  };

  const handleCheckout = async (planType: PlanType) => {
    if (!user) {
      router.push(`/auth?next=${encodeURIComponent("/pricing")}`);
      return;
    }

    setCheckoutPlanLoading(planType);
    try {
      const idToken = await user.getIdToken();
      const effectiveProvider: PaymentProvider =
        currency === "UZS"
          ? provider === "click"
            ? "click"
            : "payme"
          : provider === "paddle" || provider === "stripe"
            ? provider
            : "polar";

      const res = await fetch("/api/create-checkout", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          uid: user.uid,
          email: user.email ?? "",
          planType,
          provider: effectiveProvider,
          currency,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        checkoutUrl?: string;
        testModeCompleted?: boolean;
        error?: string;
      };

      if (!res.ok) {
        showToast(
          data.error || "Could not create checkout session right now.",
          "error",
        );
        return;
      }

      if (data.testModeCompleted) {
        showToast("Test Mode payment confirmed — AscentLab Pro unlocked!", "success");
        await refreshCloudData();
        return;
      }

      if (data.checkoutUrl) {
        window.location.assign(data.checkoutUrl);
        return;
      }

      showToast("Checkout initialized. Waiting for payment confirmation...", "info");
    } catch {
      showToast("Network error starting checkout. Please try again.", "error");
    } finally {
      setCheckoutPlanLoading(null);
    }
  };

  const handleRedeemPromo = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = promoCode.trim().toUpperCase();
    if (!cleaned) return;
    if (!user) {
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
        showToast(data.error || "Activation code is invalid or expired.", "error");
        return;
      }
      showToast(data.message || "AscentLab Pro activated!", "success");
      setPromoCode("");
      await refreshCloudData();
    } catch {
      showToast("Network error redeeming activation code.", "error");
    } finally {
      setIsRedeeming(false);
    }
  };

  return (
    <AppShell>
      <div className="space-y-8 pb-8">
        {/* Hero Header */}
        <section className="relative overflow-hidden rounded-2xl border border-white/[0.08] bg-[#130D20] px-6 py-8 text-center sm:px-10">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 left-1/2 h-56 w-[460px] -translate-x-1/2 rounded-full bg-gradient-to-r from-[#7C3AED]/25 via-[#A855F7]/20 to-[#7C3AED]/25 blur-3xl"
          />

          <div className="relative mx-auto max-w-2xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-[#A855F7]/35 bg-[#7C3AED]/15 px-3.5 py-1 text-xs font-semibold text-[#C4B5FD]">
              <AscentLabIcon size={16} />
              <span>
                {entitlements.isPro
                  ? "AscentLab Pro Active"
                  : "AscentLab Pro · Unlimited Active Recall"}
              </span>
            </span>

            {entitlements.isPro ? (
              <>
                <h1 className="mt-3 text-3xl font-bold tracking-tight text-[#F8FAFC] sm:text-4xl">
                  You Already Have{" "}
                  <span className="bg-gradient-to-r from-[#C4B5FD] via-[#A855F7] to-[#F5D0FE] bg-clip-text text-transparent">
                    AscentLab Pro
                  </span>
                </h1>
                <p className="mt-2.5 text-sm leading-relaxed text-[#94A3B8]">
                  {entitlements.isAdminOverride && !entitlements.hasActiveSubscription
                    ? "Your Owner / Admin account includes full AscentLab Pro access across every persona, whiteboard tool, and exam mode."
                    : entitlements.planType === "lifetime"
                      ? "Your Lifetime AscentLab Pro pass is active forever — zero renewals needed."
                      : entitlements.planExpiresAt
                        ? `Your ${entitlements.planType ?? "Pro"} membership is active through ${new Date(entitlements.planExpiresAt).toLocaleDateString()}${entitlements.daysUntilExpiry !== null ? ` (${entitlements.daysUntilExpiry} day${entitlements.daysUntilExpiry === 1 ? "" : "s"} remaining)` : ""}.`
                        : "Every AscentLab Pro persona, whiteboard vision tool, and deep exam report is unlocked on your account."}
                </p>

                <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                  <Link
                    href="/studio"
                    className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#A855F7] px-5 py-2 text-xs font-semibold text-white transition-all hover:brightness-110"
                  >
                    <Sparkles className="h-4 w-4" aria-hidden="true" />
                    <span>Open Pro Studio</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                  <Link
                    href="/settings"
                    className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-white/[0.1] bg-[#1a1229] px-4 py-2 text-xs font-medium text-[#E2E8F0] transition-colors hover:border-purple-400/35 hover:text-white"
                  >
                    <ShieldCheck className="h-4 w-4 text-emerald-300" aria-hidden="true" />
                    <span>Manage Profile &amp; Plan</span>
                  </Link>
                </div>

                <div className="mt-6 grid grid-cols-1 gap-2.5 text-left sm:grid-cols-2">
                  {[
                    "Unlimited daily sessions & 20-minute deep-dive timer",
                    "All 6 AI personas + Custom AI Interviewer builder",
                    "Drag-and-drop Photo/Notes Vision + PDF study sheets",
                    "Deep Gap-Analysis, Auto-Flashcards & Oral Exam Mode",
                  ].map((perk) => (
                    <div
                      key={perk}
                      className="flex items-center gap-2 rounded-xl border border-emerald-400/20 bg-emerald-500/[0.06] px-3 py-2 text-xs text-emerald-100"
                    >
                      <Check
                        className="h-3.5 w-3.5 shrink-0 text-emerald-300"
                        aria-hidden="true"
                      />
                      <span>{perk}</span>
                    </div>
                  ))}
                </div>

                {!entitlements.isAdminOverride &&
                  entitlements.planType !== "lifetime" && (
                    <div className="mt-5">
                      <button
                        type="button"
                        onClick={() => setShowExtendPlans((prev) => !prev)}
                        className="text-xs font-medium text-[#C4B5FD] underline underline-offset-4 transition-colors hover:text-white"
                      >
                        {showExtendPlans
                          ? "Hide plan options"
                          : "Want to extend your pass or upgrade to Lifetime?"}
                      </button>
                    </div>
                  )}
              </>
            ) : (
              <>
                <h1 className="mt-3 text-3xl font-bold tracking-tight text-[#F8FAFC] sm:text-4xl">
                  Master Every Exam Faster with{" "}
                  <span className="bg-gradient-to-r from-[#C4B5FD] via-[#D946EF] to-[#F5D0FE] bg-clip-text text-transparent">
                    AscentLab Pro
                  </span>
                </h1>
                <p className="mt-2.5 text-sm leading-relaxed text-[#94A3B8]">
                  Start free with 3 daily Feynman sessions, or unlock unlimited
                  practice, strict exam personas, handwritten-note vision,
                  auto-flashcards, and oral exam simulations.
                </p>
              </>
            )}
          </div>
        </section>

        {/* Hide checkout purchase cards when student already has AscentLab Pro (unless timed user opts to extend) */}
        {(!entitlements.isPro || showExtendPlans) && (
          <>
            {/* Currency & Payment Provider Selector */}
            <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/[0.08] bg-[#130D20] px-5 py-3.5">
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#94A3B8]">
              Currency
            </span>
            <div
              role="group"
              aria-label="Select billing currency"
              className="inline-flex rounded-xl border border-white/[0.08] bg-[#1a1229] p-1 text-xs"
            >
              {(["USD", "UZS"] as const).map((curr) => (
                <button
                  key={curr}
                  type="button"
                  onClick={() => {
                    setCurrency(curr);
                    setProvider(curr === "UZS" ? "payme" : "polar");
                  }}
                  className={`rounded-lg px-3 py-1 font-semibold transition-colors ${
                    currency === curr
                      ? "bg-[#7C3AED] text-white"
                      : "text-[#94A3B8] hover:text-white"
                  }`}
                >
                  {curr === "USD" ? "USD ($)" : "UZS (So'm)"}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-[#94A3B8]">
              Checkout via:
            </span>
            {(
              currency === "UZS"
                ? ([
                    { id: "payme", label: "Payme" },
                    { id: "click", label: "Click" },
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
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                  provider === opt.id
                    ? "border-purple-400/50 bg-[#1B1530] text-white"
                    : "border-white/[0.08] bg-[#1a1229] text-[#94A3B8] hover:text-white"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </section>

        {/* Pricing Tier Cards */}
        <section
          aria-label="AscentLab Pro pricing plans"
          className="grid grid-cols-1 gap-4 lg:grid-cols-3"
        >
          {(["monthly", "yearly", "lifetime"] as PlanType[]).map((type) => {
            const plan = plans[type];
            const isPopular = type === "yearly";
            const isLoading = checkoutPlanLoading === type;
            return (
              <div
                key={type}
                className={`relative flex flex-col justify-between rounded-2xl border p-6 transition-all ${
                  isPopular
                    ? "border-[#D946EF]/50 bg-[#161128] shadow-[0_18px_50px_rgba(124,58,237,0.22)]"
                    : "border-white/[0.08] bg-[#130D20] hover:border-purple-400/25"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-base font-bold tracking-tight text-white">
                      {plan.name}
                    </h2>
                    <span
                      className={`shrink-0 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                        isPopular
                          ? "bg-gradient-to-r from-[#7C3AED] to-[#D946EF] text-white"
                          : "border border-white/[0.08] bg-[#1a1229] text-[#C4B5FD]"
                      }`}
                    >
                      {plan.badge}
                    </span>
                  </div>

                  <div className="mt-4 flex items-baseline gap-1.5">
                    <span className="font-mono text-3xl font-extrabold tracking-tight text-white">
                      {formatPrice(type)}
                    </span>
                    <span className="text-xs text-[#94A3B8]">
                      {plan.billingSuffix}
                    </span>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-[#94A3B8]">
                    {plan.description}
                  </p>

                  <ul className="mt-5 space-y-2.5 border-t border-white/[0.08] pt-5 text-xs text-[#E2E8F0]">
                    <li className="flex items-center gap-2">
                      <Check className="h-4 w-4 shrink-0 text-[#D946EF]" aria-hidden="true" />
                      <span>Unlimited daily sessions &amp; 20-min timer</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <Check className="h-4 w-4 shrink-0 text-[#D946EF]" aria-hidden="true" />
                      <span>All 5 AI Personas + Custom Persona Builder</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <Check className="h-4 w-4 shrink-0 text-[#D946EF]" aria-hidden="true" />
                      <span>Photo/Diagram Upload &amp; PDF Study Export</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <Check className="h-4 w-4 shrink-0 text-[#D946EF]" aria-hidden="true" />
                      <span>Deep Gap-Analysis, Auto-Flashcards &amp; Oral Exam Mode</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <Check className="h-4 w-4 shrink-0 text-[#D946EF]" aria-hidden="true" />
                      <span>Unlimited Study Queue + 2 Streak Freezes / mo</span>
                    </li>
                  </ul>
                </div>

                <button
                  type="button"
                  disabled={checkoutPlanLoading !== null}
                  onClick={() => void handleCheckout(type)}
                  className={`mt-6 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition-all disabled:opacity-50 ${
                    isPopular
                      ? "bg-gradient-to-r from-[#7C3AED] to-[#D946EF] text-white hover:brightness-110"
                      : "border border-purple-400/35 bg-[#1a1229] text-white hover:border-[#D946EF]/60 hover:bg-[#1B1530]"
                  }`}
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      <span>Processing...</span>
                    </>
                  ) : (
                    <>
                      <Zap className="h-4 w-4" aria-hidden="true" />
                      <span>
                        {user ? `Get ${plan.label}` : `Sign In for ${plan.label}`}
                      </span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </>
                  )}
                </button>
              </div>
            );
          })}
        </section>
          </>
        )}

        {/* Activation / Promo Code Redemption Card (hidden for Lifetime & Owner/Admin) */}
        {(!entitlements.isPro ||
          (!entitlements.isAdminOverride &&
            entitlements.planType !== "lifetime")) && (
        <section
          aria-label="Redeem activation code"
          className="rounded-2xl border border-purple-400/25 bg-[#130D20] p-6"
        >
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="max-w-lg">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#C4B5FD]">
                <KeyRound className="h-3.5 w-3.5 text-[#D946EF]" aria-hidden="true" />
                <span>Have an activation code?</span>
              </div>
              <h2 className="mt-1 text-lg font-bold tracking-tight text-white">
                Redeem a School Pass or Promo Code
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-[#94A3B8]">
                Received a 30-day pass, scholarship key, or beta tester code?
                Enter it below to unlock AscentLab Pro instantaneously with zero
                reload.
              </p>
            </div>

            <form
              onSubmit={(e) => void handleRedeemPromo(e)}
              className="flex w-full max-w-md flex-col gap-2 sm:flex-row"
            >
              <label htmlFor="pricing-promo-input" className="visually-hidden">
                Activation code
              </label>
              <input
                id="pricing-promo-input"
                type="text"
                value={promoCode}
                onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
                placeholder="ASCENT-PRO30"
                className="min-h-11 flex-1 rounded-xl border border-white/[0.08] bg-[#1a1229] px-4 py-2 font-mono text-sm uppercase tracking-wider text-white placeholder:normal-case placeholder:tracking-normal placeholder:text-[#94A3B8]/60 focus:border-[#7C3AED] focus:outline-none"
              />
              <button
                type="submit"
                disabled={isRedeeming || !promoCode.trim()}
                className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#D946EF] px-5 py-2 text-xs font-semibold text-white transition-all hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45"
              >
                {isRedeeming ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                )}
                <span>Redeem Code</span>
              </button>
            </form>
          </div>
        </section>
        )}

        {/* Full Free vs Pro Feature Matrix */}
        <section
          aria-label="Free versus AscentLab Pro comparison"
          className="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#130D20]"
        >
          <div className="border-b border-white/[0.08] px-6 py-4">
            <h2 className="flex items-center gap-2 text-base font-bold tracking-tight text-white">
              <Flame className="h-4 w-4 text-[#D946EF]" aria-hidden="true" />
              <span>Compare Free vs. AscentLab Pro</span>
            </h2>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[540px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-white/[0.08] bg-[#1a1229]/70 text-[11px] uppercase tracking-wider text-[#94A3B8]">
                  <th className="px-6 py-3 font-semibold">Capability</th>
                  <th className="px-4 py-3 font-semibold">Free</th>
                  <th className="px-6 py-3 font-semibold text-[#F5D0FE]">
                    AscentLab Pro
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {FEATURE_MATRIX.map((row) => (
                  <tr key={row.feature} className="hover:bg-white/[0.02]">
                    <td className="px-6 py-3">
                      <span className="mr-2 rounded bg-white/[0.06] px-1.5 py-0.5 text-[10px] font-medium text-[#C4B5FD]">
                        {row.category}
                      </span>
                      <span className="font-medium text-[#F8FAFC]">
                        {row.feature}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-[#94A3B8]">
                      {row.free === "Locked" ? (
                        <span className="inline-flex items-center gap-1 text-[#64748B]">
                          <Lock className="h-3 w-3" aria-hidden="true" />
                          Locked
                        </span>
                      ) : (
                        row.free
                      )}
                    </td>
                    <td className="px-6 py-3 font-semibold text-[#F5D0FE]">
                      <span className="inline-flex items-center gap-1.5">
                        <Check
                          className="h-3.5 w-3.5 text-[#D946EF]"
                          aria-hidden="true"
                        />
                        {row.pro}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
