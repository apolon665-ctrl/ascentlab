"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  Check,
  Coffee,
  Crown,
  Heart,
  Loader2,
  LogIn,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trophy,
  Users,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import {
  DONATION_TIER_MAP,
  DONATION_TIERS,
  formatSupporterBadge,
  type DonationSupporterEntry,
  type DonationTierId,
  type DonationsBoardResponse,
} from "@/lib/donations";
import {
  AnimatedNumber,
  SMOOTH_EASE,
  SNAPPY_SPRING,
} from "@/components/motion/MotionPrimitives";
import { AppShell } from "./AppShell";
import { Skeleton } from "./Skeleton";
import { UserAvatar } from "./UserAvatar";

const QUANTITIES = [1, 2, 3, 5] as const;

function formatRelativeTime(ms: number): string {
  if (!ms) return "Just now";
  const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  if (diffSec < 60) return "Just now";
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return `${Math.floor(diffSec / 86400)}d ago`;
}

export function SupportView() {
  const { user, refreshCloudData } = useAuth();
  const { showToast } = useToast();
  const prefersReduced = useReducedMotion();

  const [selectedTierId, setSelectedTierId] = useState<DonationTierId>("coffee");
  const [quantity, setQuantity] = useState<number>(1);
  const [note, setNote] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [board, setBoard] = useState<DonationsBoardResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const selectedTier = DONATION_TIER_MAP[selectedTierId];
  const totalUsd = Math.round(selectedTier.priceUsd * quantity * 100) / 100;

  const fetchBoard = useCallback(async (silent = false) => {
    if (!silent) setIsRefreshing(true);
    try {
      const res = await fetch("/api/donations", { cache: "no-store" });
      if (!res.ok) throw new Error("Failed to load supporters");
      const data = (await res.json()) as DonationsBoardResponse;
      setBoard(data);
    } catch {
      if (!silent) {
        showToast("Could not refresh supporter leaderboard right now.", "error");
      }
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [showToast]);

  useEffect(() => {
    void fetchBoard(true);
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      if (params.get("thanks") === "1") {
        showToast(
          "Thank you for supporting AscentLab! Your Supporter badge & Leaderboard rank will appear as soon as Polar confirms your payment.",
          "success",
        );
        void refreshCloudData();
        window.history.replaceState({}, "", "/support");
      }
    }
  }, [fetchBoard, refreshCloudData, showToast]);

  const handleDonate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      showToast("Sign in first so we can attach your Supporter badge to your profile.", "info");
      return;
    }
    if (isSubmitting) return;

    setIsSubmitting(true);
    try {
      const idToken = await user.getIdToken();
      const res = await fetch("/api/donations", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          tierId: selectedTierId,
          quantity,
          note: note.trim(),
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        checkoutUrl?: string;
        lastDonationLabel?: string;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || "Could not complete support.");
      }
      if (data.checkoutUrl) {
        window.location.href = data.checkoutUrl;
        return;
      }

      throw new Error("Payment checkout URL was not returned. Please try again.");
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Could not record donation.",
        "error",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const mySupporterRow: DonationSupporterEntry | null =
    user && board
      ? board.supporters.find((s) => s.uid === user.uid) ?? null
      : null;

  const top3 = board?.supporters.slice(0, 3) ?? [];

  return (
    <AppShell>
      <div className="space-y-6 pb-12">
        {/* Hero Banner */}
        <section className="relative overflow-hidden rounded-3xl border border-amber-400/20 bg-gradient-to-br from-[#1B122C] via-[#130D20] to-[#1A1024] p-6 sm:p-8">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-20 -right-16 h-64 w-64 rounded-full opacity-35"
            style={{
              background:
                "radial-gradient(circle, rgba(251,191,36,0.4) 0%, rgba(217,70,239,0.18) 48%, transparent 72%)",
            }}
          />

          <div className="relative z-10 flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <div className="max-w-xl">
              <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/35 bg-amber-500/15 px-3 py-1 text-[11px] font-semibold text-amber-200">
                <Coffee className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Buy Me a Coffee · Community Support</span>
              </div>
              <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-[#F8FAFC] sm:text-3xl">
                Fuel AscentLab&apos;s Next Breakthrough
              </h1>
              <p className="mt-1.5 text-sm leading-relaxed text-[#94A3B8]">
                Every treat helps keep AscentLab fast, ad-free, and accessible for students.
                Supporters automatically unlock a permanent{" "}
                <strong className="text-amber-200">Supporter Badge</strong> on their profile
                (like <em>&ldquo;Bought a Coffee ☕&rdquo;</em>) and a ranked spot on the
                Supporter Leaderboard below.
              </p>
            </div>

            {/* Live Totals Strip */}
            <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
              <div className="rounded-2xl border border-white/[0.08] bg-[#130D20]/85 px-3.5 py-2.5 text-center backdrop-blur-md">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-[#94A3B8]">
                  Raised
                </p>
                <p className="mt-0.5 font-mono text-lg font-extrabold text-amber-300">
                  $
                  <AnimatedNumber value={board?.totals.totalRaisedUsd ?? 0} />
                </p>
              </div>
              <div className="rounded-2xl border border-white/[0.08] bg-[#130D20]/85 px-3.5 py-2.5 text-center backdrop-blur-md">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-[#94A3B8]">
                  Supporters
                </p>
                <p className="mt-0.5 font-mono text-lg font-extrabold text-[#F8FAFC]">
                  <AnimatedNumber value={board?.totals.totalSupporters ?? 0} />
                </p>
              </div>
              <div className="rounded-2xl border border-white/[0.08] bg-[#130D20]/85 px-3.5 py-2.5 text-center backdrop-blur-md">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-[#94A3B8]">
                  Treats
                </p>
                <p className="mt-0.5 font-mono text-lg font-extrabold text-[#F5D0FE]">
                  <AnimatedNumber value={board?.totals.totalTreats ?? 0} />
                </p>
              </div>
            </div>
          </div>

          {mySupporterRow && (
            <div className="relative z-10 mt-5 inline-flex flex-wrap items-center gap-2 rounded-2xl border border-amber-400/30 bg-amber-500/12 px-3.5 py-2 text-xs text-amber-100">
              <Heart className="h-3.5 w-3.5 fill-amber-300 text-amber-300" aria-hidden="true" />
              <span className="font-semibold">
                Your Active Profile Badge:{" "}
                {formatSupporterBadge({
                  totalDonatedUsd: mySupporterRow.totalDonatedUsd,
                  donationCount: mySupporterRow.donationCount,
                  treats: mySupporterRow.treats,
                  lastDonationLabel: mySupporterRow.lastDonationLabel,
                  lastDonationAt: mySupporterRow.lastDonationAt,
                })}
              </span>
              <span className="font-mono text-amber-300">
                (${mySupporterRow.totalDonatedUsd} total)
              </span>
            </div>
          )}
        </section>

        {/* Main Split Grid: Treat Picker (Left) + Supporter Leaderboard (Right) */}
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,44%)_minmax(0,56%)]">
          {/* Left: Buy Me a Coffee Treat Picker */}
          <section className="rounded-3xl border border-white/[0.08] bg-[#130D20] p-5 sm:p-6">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold tracking-tight text-[#F8FAFC]">
                Choose a Treat
              </h2>
              <span className="rounded-full border border-white/[0.08] bg-[#1a1229] px-2.5 py-0.5 font-mono text-[10px] text-[#C4B5FD]">
                Instant Profile Badge
              </span>
            </div>

            <form onSubmit={handleDonate} className="mt-4 space-y-4">
              {/* 5 Treat Tiers */}
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {DONATION_TIERS.map((tier) => {
                  const isSelected = selectedTierId === tier.id;
                  return (
                    <motion.button
                      key={tier.id}
                      type="button"
                      whileHover={prefersReduced ? undefined : { y: -2 }}
                      whileTap={prefersReduced ? undefined : { scale: 0.98 }}
                      onClick={() => setSelectedTierId(tier.id)}
                      className={`relative flex items-start gap-3 rounded-2xl border p-3.5 text-left transition-colors ${
                        isSelected
                          ? "border-transparent bg-[#1c1430]"
                          : "border-white/[0.08] bg-[#1a1229]/75 hover:border-amber-400/30"
                      } ${tier.id === "diamond" ? "sm:col-span-2" : ""}`}
                    >
                      {isSelected && (
                        <motion.span
                          layoutId="active-donation-tier"
                          transition={SNAPPY_SPRING}
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0 rounded-2xl border-2 border-amber-400/75 shadow-[0_0_24px_rgba(251,191,36,0.16)]"
                        />
                      )}
                      <span
                        className="relative z-10 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-2xl shadow-inner"
                        style={{
                          background: `linear-gradient(135deg, ${tier.accentFrom}28, ${tier.accentTo}22)`,
                          border: `1px solid ${tier.accentFrom}45`,
                        }}
                      >
                        {tier.emoji}
                      </span>
                      <div className="relative z-10 min-w-0 flex-1 pr-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-bold text-[#F8FAFC]">
                            {tier.name}
                          </span>
                          <span className="shrink-0 font-mono text-xs font-extrabold text-amber-300">
                            ${tier.priceUsd}
                          </span>
                        </div>
                        <p className="mt-0.5 text-[11px] leading-snug text-[#94A3B8]">
                          {tier.tagline}
                        </p>
                      </div>
                      {isSelected && (
                        <span className="absolute top-2 right-2 z-20 flex h-4.5 w-4.5 items-center justify-center rounded-full bg-amber-400 text-[#130D20] shadow">
                          <Check className="h-2.5 w-2.5 stroke-[3]" aria-hidden="true" />
                        </span>
                      )}
                    </motion.button>
                  );
                })}
              </div>

              {/* Quantity Selector */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/[0.08] bg-[#1a1229] px-4 py-3">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#CBD5E1]">
                  <span className="text-lg">{selectedTier.emoji}</span>
                  <span>Quantity</span>
                </div>
                <div className="flex items-center gap-1.5">
                  {QUANTITIES.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => setQuantity(q)}
                      className={`min-w-9 rounded-lg border px-2.5 py-1 font-mono text-xs font-bold transition-colors ${
                        quantity === q
                          ? "border-amber-400/70 bg-amber-400/20 text-amber-200"
                          : "border-white/[0.08] bg-[#130D20] text-[#94A3B8] hover:text-white"
                      }`}
                    >
                      ×{q}
                    </button>
                  ))}
                </div>
              </div>

              {/* Optional Supporter Note */}
              <div>
                <label
                  htmlFor="donation-note"
                  className="mb-1.5 block text-xs font-semibold text-[#94A3B8]"
                >
                  Leave a supporter note (optional)
                </label>
                <input
                  id="donation-note"
                  type="text"
                  maxLength={160}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Say something nice — appears on the Supporter Feed!"
                  className="min-h-11 w-full rounded-xl border border-white/[0.08] bg-[#1a1229] px-3.5 py-2 text-sm text-[#F8FAFC] placeholder:text-[#94A3B8]/65 focus:border-amber-400/60 focus:outline-none"
                />
              </div>

              {/* Submit / Sign-In CTA */}
              {user ? (
                <motion.button
                  type="submit"
                  disabled={isSubmitting}
                  whileTap={{ scale: 0.98 }}
                  transition={SNAPPY_SPRING}
                  className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 px-5 py-3 text-sm font-bold text-white shadow-[0_12px_30px_rgba(245,158,11,0.28)] transition-all hover:brightness-110 disabled:opacity-50"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      <span>Opening Polar Checkout...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4" aria-hidden="true" />
                      <span>
                        Pay ${totalUsd} via Polar ·{" "}
                        {quantity === 1
                          ? selectedTier.actionLabel
                          : `Buy ${quantity}× ${selectedTier.pluralName}`}{" "}
                        {selectedTier.emoji}
                      </span>
                    </>
                  )}
                </motion.button>
              ) : (
                <Link
                  href="/auth?next=/support"
                  className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#D946EF] px-5 py-3 text-sm font-bold text-white transition-all hover:brightness-110"
                >
                  <LogIn className="h-4 w-4" aria-hidden="true" />
                  <span>Sign In to Support &amp; Unlock Your Profile Badge</span>
                </Link>
              )}

              <p className="text-center text-[11px] text-[#94A3B8]">
                Your badge (e.g.{" "}
                <span className="text-amber-200">
                  {selectedTier.pastTenseLabel} {selectedTier.emoji}
                </span>
                ) appears immediately on your Leaderboard profile &amp; Supporter Wall.
              </p>
            </form>
          </section>

          {/* Right: Live Supporter Leaderboard & Recent Treats */}
          <section className="space-y-5">
            <div className="rounded-3xl border border-white/[0.08] bg-[#130D20] p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="flex items-center gap-2 text-base font-bold tracking-tight text-[#F8FAFC]">
                    <Trophy className="h-4 w-4 text-amber-300" aria-hidden="true" />
                    <span>Top Supporters Leaderboard</span>
                  </h2>
                  <p className="mt-0.5 text-xs text-[#94A3B8]">
                    Ranked by total treats gifted to AscentLab
                  </p>
                </div>
                <button
                  type="button"
                  disabled={isRefreshing}
                  onClick={() => void fetchBoard(false)}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-white/[0.08] bg-[#1a1229] px-3 py-1.5 text-xs font-semibold text-[#CBD5E1] transition-colors hover:border-amber-400/35 hover:text-white disabled:opacity-50"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 text-amber-300 ${
                      isRefreshing ? "animate-spin" : ""
                    }`}
                    aria-hidden="true"
                  />
                  <span>Refresh</span>
                </button>
              </div>

              {isLoading ? (
                <div className="mt-4 space-y-2.5">
                  <Skeleton className="h-16 rounded-2xl" />
                  <Skeleton className="h-16 rounded-2xl" />
                  <Skeleton className="h-16 rounded-2xl" />
                </div>
              ) : !board || board.supporters.length === 0 ? (
                <div className="mt-5 rounded-2xl border border-dashed border-white/[0.1] bg-[#1a1229]/60 px-5 py-10 text-center">
                  <Coffee className="mx-auto h-8 w-8 text-amber-300/80" aria-hidden="true" />
                  <p className="mt-2.5 text-sm font-bold text-[#F8FAFC]">
                    Be the #1 Founding Supporter!
                  </p>
                  <p className="mt-1 text-xs text-[#94A3B8]">
                    Pick an Apple, Coffee, or Pizza on the left to claim the #1 spot on the
                    Supporter Leaderboard and unlock your profile badge.
                  </p>
                </div>
              ) : (
                <>
                  {/* Top 3 Mini Podium */}
                  {top3.length > 0 && (
                    <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                      {top3.map((supporter, idx) => {
                        const medalColors = [
                          "border-amber-400/45 bg-gradient-to-b from-amber-500/18 to-[#1a1229]",
                          "border-slate-300/35 bg-gradient-to-b from-slate-300/12 to-[#1a1229]",
                          "border-orange-400/35 bg-gradient-to-b from-orange-500/12 to-[#1a1229]",
                        ][idx];
                        const badgeText = formatSupporterBadge({
                          totalDonatedUsd: supporter.totalDonatedUsd,
                          donationCount: supporter.donationCount,
                          treats: supporter.treats,
                          lastDonationLabel: supporter.lastDonationLabel,
                          lastDonationAt: supporter.lastDonationAt,
                        });
                        return (
                          <div
                            key={supporter.uid}
                            className={`flex flex-col items-center rounded-2xl border p-3.5 text-center ${medalColors}`}
                          >
                            <span className="font-mono text-[10px] font-extrabold uppercase tracking-wider text-amber-200">
                              #{idx + 1} Supporter
                            </span>
                            <div className="mt-2">
                              <UserAvatar
                                name={supporter.displayName}
                                photoURL={supporter.photoURL}
                                size={44}
                              />
                            </div>
                            <p className="mt-2 max-w-full truncate text-xs font-bold text-[#F8FAFC]">
                              {supporter.displayName}
                            </p>
                            <p className="mt-0.5 font-mono text-sm font-extrabold text-amber-300">
                              ${supporter.totalDonatedUsd.toLocaleString("en-US")}
                            </p>
                            {badgeText && (
                              <p className="mt-1 line-clamp-1 text-[10px] text-[#CBD5E1]">
                                {badgeText}
                              </p>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Full Ranked Supporters List */}
                  <div className="mt-4 space-y-2">
                    <AnimatePresence mode="popLayout">
                      {board.supporters.map((supporter, index) => (
                        <motion.div
                          key={supporter.uid}
                          layout
                          initial={prefersReduced ? false : { opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ duration: 0.22, ease: SMOOTH_EASE }}
                          className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-3.5 py-2.5 ${
                            user?.uid === supporter.uid
                              ? "border-amber-400/45 bg-amber-500/10"
                              : "border-white/[0.08] bg-[#1a1229]/75"
                          }`}
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <span className="w-6 shrink-0 text-center font-mono text-xs font-bold text-[#94A3B8]">
                              #{index + 1}
                            </span>
                            <UserAvatar
                              name={supporter.displayName}
                              photoURL={supporter.photoURL}
                              size={36}
                            />
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="truncate text-sm font-bold text-[#F8FAFC]">
                                  {supporter.displayName}
                                </span>
                                {supporter.roleBadge === "owner" && (
                                  <span className="inline-flex items-center gap-0.5 rounded bg-amber-400/20 px-1.5 py-0.5 text-[9px] font-bold uppercase text-amber-200">
                                    <Crown className="h-2.5 w-2.5" aria-hidden="true" />
                                    Owner
                                  </span>
                                )}
                                {supporter.roleBadge === "admin" && (
                                  <span className="inline-flex items-center gap-0.5 rounded bg-purple-400/20 px-1.5 py-0.5 text-[9px] font-bold uppercase text-purple-200">
                                    <ShieldCheck className="h-2.5 w-2.5" aria-hidden="true" />
                                    Admin
                                  </span>
                                )}
                              </div>
                              <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                                {DONATION_TIERS.filter(
                                  (t) => (supporter.treats[t.id] ?? 0) > 0,
                                ).map((t) => (
                                  <span
                                    key={t.id}
                                    className="inline-flex items-center gap-0.5 rounded-full border border-white/[0.08] bg-[#130D20] px-2 py-0.5 text-[10px] font-medium text-[#CBD5E1]"
                                  >
                                    <span>{t.emoji}</span>
                                    <span>×{supporter.treats[t.id]}</span>
                                  </span>
                                ))}
                              </div>
                              {supporter.lastDonationNote && (
                                <p className="mt-1 truncate text-[11px] italic text-[#94A3B8]">
                                  &ldquo;{supporter.lastDonationNote}&rdquo;
                                </p>
                              )}
                            </div>
                          </div>

                          <div className="text-right">
                            <p className="font-mono text-sm font-extrabold text-amber-300">
                              ${supporter.totalDonatedUsd.toLocaleString("en-US")}
                            </p>
                            <p className="text-[10px] text-[#94A3B8]">
                              {supporter.donationCount}{" "}
                              {supporter.donationCount === 1 ? "gift" : "gifts"}
                            </p>
                          </div>
                        </motion.div>
                      ))}
                    </AnimatePresence>
                  </div>
                </>
              )}
            </div>

            {/* Recent Treats Feed */}
            {board && board.recentDonations.length > 0 && (
              <div className="rounded-3xl border border-white/[0.08] bg-[#130D20] p-5 sm:p-6">
                <h3 className="flex items-center gap-2 text-sm font-bold text-[#F8FAFC]">
                  <Users className="h-4 w-4 text-[#C4B5FD]" aria-hidden="true" />
                  <span>Recent Treats Gifted</span>
                </h3>
                <div className="mt-3 space-y-2">
                  {board.recentDonations.slice(0, 8).map((item) => {
                    const tier = DONATION_TIER_MAP[item.tierId];
                    return (
                      <div
                        key={item.id}
                        className="flex items-start justify-between gap-3 rounded-xl border border-white/[0.06] bg-[#1a1229]/65 px-3.5 py-2.5 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="text-[#CBD5E1]">
                            <strong className="text-[#F8FAFC]">{item.displayName}</strong>{" "}
                            bought{" "}
                            <span className="font-semibold text-amber-200">
                              {item.quantity > 1
                                ? `${item.quantity}× ${tier.pluralName}`
                                : `a ${tier.name}`}{" "}
                              {tier.emoji}
                            </span>
                          </p>
                          {item.note && (
                            <p className="mt-0.5 text-[11px] italic text-[#94A3B8]">
                              &ldquo;{item.note}&rdquo;
                            </p>
                          )}
                        </div>
                        <div className="shrink-0 text-right">
                          <span className="font-mono font-bold text-amber-300">
                            ${item.amountUsd}
                          </span>
                          <p className="text-[10px] text-[#94A3B8]">
                            {formatRelativeTime(item.createdAt)}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </section>
        </div>
      </div>
    </AppShell>
  );
}
