"use client";

import { useMemo, useState } from "react";
import {
  Check,
  Copy,
  Crown,
  Download,
  KeyRound,
  Loader2,
  Pause,
  Play,
  Plus,
  Receipt,
  Sparkles,
  Trash2,
  TrendingUp,
  Users,
} from "lucide-react";
import {
  createPromoCodeAsOwner,
  deletePromoCodeAsOwner,
  togglePromoCodeAsOwner,
  type AdminActor,
} from "@/lib/db";
import type {
  PaymentRecord,
  PaymentStatus,
  PlanType,
  PromoCodeRecord,
  UserProfile,
} from "@/lib/types";
import { useToast } from "@/context/ToastContext";
import { ConfirmModal } from "@/components/ConfirmModal";
import { isSubscriptionActive } from "@/hooks/useEntitlements";
import {
  downloadTextFile,
  formatShortDateTime,
  objectsToCsv,
} from "./adminUtils";

interface RevenueProTabProps {
  users: UserProfile[];
  payments: PaymentRecord[];
  promoCodes: PromoCodeRecord[];
  actor: AdminActor;
  onPromoCodesChanged: (next: PromoCodeRecord[]) => void;
  onAuditLogged: () => void;
}

function generateRandomCode(prefix = "ASCENT"): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let suffix = "";
  for (let i = 0; i < 6; i += 1) {
    suffix += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return `${prefix}-${suffix}`;
}

export function RevenueProTab({
  users,
  payments,
  promoCodes,
  actor,
  onPromoCodesChanged,
  onAuditLogged,
}: RevenueProTabProps) {
  const { showToast } = useToast();
  const [mountNowMs] = useState<number>(() => Date.now());

  const [codeInput, setCodeInput] = useState("");
  const [planType, setPlanType] = useState<PlanType>("monthly");
  const [durationDays, setDurationDays] = useState<number>(30);
  const [maxUses, setMaxUses] = useState<number>(1);
  const [noteInput, setNoteInput] = useState("");
  const [isCreatingCode, setIsCreatingCode] = useState(false);

  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [mutatingCode, setMutatingCode] = useState<string | null>(null);
  const [pendingDeleteCode, setPendingDeleteCode] = useState<string | null>(
    null,
  );
  const [statusFilter, setStatusFilter] = useState<PaymentStatus | "all">(
    "all",
  );

  const kpis = useMemo(() => {
    const paidPayments = payments.filter((p) => p.status === "paid");
    const revenueUsd = paidPayments
      .filter((p) => p.currency === "USD")
      .reduce((acc, p) => acc + p.amount, 0);
    const revenueUzs = paidPayments
      .filter((p) => p.currency === "UZS")
      .reduce((acc, p) => acc + p.amount, 0);

    const activeProCount = users.filter((u) =>
      isSubscriptionActive(u.plan, u.planExpiresAt, mountNowMs),
    ).length;

    const studentTotal = Math.max(1, users.length);
    const conversionPct = Math.round((activeProCount / studentTotal) * 1000) / 10;

    const totalPromoRedemptions = promoCodes.reduce(
      (acc, c) => acc + c.usedCount,
      0,
    );

    return {
      revenueUsd,
      revenueUzs,
      paidCount: paidPayments.length,
      activeProCount,
      conversionPct,
      activeCodesCount: promoCodes.filter((c) => c.active).length,
      totalPromoRedemptions,
    };
  }, [mountNowMs, payments, promoCodes, users]);

  const filteredPayments = useMemo(() => {
    if (statusFilter === "all") return payments;
    return payments.filter((p) => p.status === statusFilter);
  }, [payments, statusFilter]);

  const handlePlanTypePreset = (nextType: PlanType) => {
    setPlanType(nextType);
    if (nextType === "monthly") setDurationDays(30);
    else if (nextType === "yearly") setDurationDays(365);
    else setDurationDays(36500);
  };

  const handleCreatePromoCode = async (e: React.FormEvent) => {
    e.preventDefault();
    const rawCode = codeInput.trim() || generateRandomCode("PRO30");
    setIsCreatingCode(true);
    try {
      const created = await createPromoCodeAsOwner(actor, {
        code: rawCode,
        durationDays,
        planType,
        maxUses,
        note: noteInput.trim() || null,
      });
      onPromoCodesChanged([created, ...promoCodes]);
      onAuditLogged();
      setCodeInput("");
      setNoteInput("");
      showToast(`Created activation code "${created.code}".`, "success");
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Could not create promo code.",
        "error",
      );
    } finally {
      setIsCreatingCode(false);
    }
  };

  const handleToggleCode = async (item: PromoCodeRecord) => {
    setMutatingCode(item.code);
    try {
      await togglePromoCodeAsOwner(actor, item.code, !item.active);
      onPromoCodesChanged(
        promoCodes.map((c) =>
          c.code === item.code ? { ...c, active: !item.active } : c,
        ),
      );
      onAuditLogged();
      showToast(
        item.active
          ? `Paused code "${item.code}".`
          : `Activated code "${item.code}".`,
        "info",
      );
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Could not update promo code.",
        "error",
      );
    } finally {
      setMutatingCode(null);
    }
  };

  const handleConfirmDeleteCode = async () => {
    if (!pendingDeleteCode) return;
    const codeToDelete = pendingDeleteCode;
    setPendingDeleteCode(null);
    setMutatingCode(codeToDelete);
    try {
      await deletePromoCodeAsOwner(actor, codeToDelete);
      onPromoCodesChanged(promoCodes.filter((c) => c.code !== codeToDelete));
      onAuditLogged();
      showToast(`Deleted promo code "${codeToDelete}".`, "info");
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Could not delete promo code.",
        "error",
      );
    } finally {
      setMutatingCode(null);
    }
  };

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      showToast(`Copied "${code}" to clipboard.`, "info");
      window.setTimeout(() => setCopiedCode(null), 1800);
    } catch {
      showToast(`Code: ${code}`, "info");
    }
  };

  const handleExportPaymentsCsv = () => {
    const rows = payments.map((p) => ({
      id: p.id,
      uid: p.uid,
      email: p.email,
      amount: p.amount,
      currency: p.currency,
      provider: p.provider,
      status: p.status,
      planType: p.planType,
      promoCode: p.promoCode ?? "",
      createdAt: new Date(p.createdAt).toISOString(),
    }));
    const stamp = new Date().toISOString().slice(0, 10);
    downloadTextFile(
      `ascentlab-payments-${stamp}.csv`,
      objectsToCsv(rows),
      "text/csv;charset=utf-8",
    );
    showToast("Exported payments ledger as CSV.", "success");
  };

  return (
    <div className="space-y-6">
      {/* Owner-Only Revenue KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-white/[0.08] bg-[#130D20] p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#94A3B8]">
              Total Revenue
            </span>
            <Receipt className="h-4 w-4 text-emerald-300" aria-hidden="true" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-white">
            ${kpis.revenueUsd.toLocaleString("en-US")}
          </p>
          <p className="mt-0.5 font-mono text-[11px] text-[#94A3B8]">
            {kpis.revenueUzs > 0
              ? `+ ${kpis.revenueUzs.toLocaleString("en-US")} UZS · `
              : ""}
            {kpis.paidCount} paid tx
          </p>
        </div>

        <div className="rounded-2xl border border-white/[0.08] bg-[#130D20] p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#94A3B8]">
              Active Pro Subscribers
            </span>
            <Crown className="h-4 w-4 text-[#D946EF]" aria-hidden="true" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-[#F5D0FE]">
            {kpis.activeProCount}
          </p>
          <p className="mt-0.5 text-[11px] text-[#94A3B8]">
            Out of {users.length} loaded accounts
          </p>
        </div>

        <div className="rounded-2xl border border-white/[0.08] bg-[#130D20] p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#94A3B8]">
              Free → Pro Conversion
            </span>
            <TrendingUp className="h-4 w-4 text-sky-300" aria-hidden="true" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-white">
            {kpis.conversionPct}%
          </p>
          <p className="mt-0.5 text-[11px] text-[#94A3B8]">
            Active paid &amp; pass accounts
          </p>
        </div>

        <div className="rounded-2xl border border-white/[0.08] bg-[#130D20] p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#94A3B8]">
              Promo Codes
            </span>
            <KeyRound className="h-4 w-4 text-amber-300" aria-hidden="true" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-white">
            {kpis.activeCodesCount}
            <span className="ml-1 text-xs font-normal text-[#94A3B8]">
              active
            </span>
          </p>
          <p className="mt-0.5 text-[11px] text-[#94A3B8]">
            {kpis.totalPromoRedemptions} total redemptions
          </p>
        </div>
      </div>

      {/* Promo / Activation Code Generator */}
      <section className="rounded-2xl border border-white/[0.08] bg-[#130D20] p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 text-sm font-bold text-white">
              <KeyRound className="h-4 w-4 text-[#D946EF]" aria-hidden="true" />
              <span>Promo &amp; Activation Code Generator</span>
            </h2>
            <p className="mt-0.5 text-xs text-[#94A3B8]">
              Create single-use or multi-use AscentLab Pro passes students redeem on
              the Pricing page.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setCodeInput(generateRandomCode("ASCENT"))}
            className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-white/[0.08] bg-[#1a1229] px-3 py-1 text-xs font-medium text-[#C4B5FD] transition-colors hover:border-purple-400/35 hover:text-white"
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Random Code</span>
          </button>
        </div>

        <form
          onSubmit={(e) => void handleCreatePromoCode(e)}
          className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6"
        >
          <div className="lg:col-span-2">
            <label
              htmlFor="promo-code-input"
              className="mb-1 block text-[11px] font-medium text-[#94A3B8]"
            >
              Code (leave blank to auto-generate)
            </label>
            <input
              id="promo-code-input"
              type="text"
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
              placeholder="e.g. CLASS2026"
              className="min-h-9 w-full rounded-xl border border-white/[0.08] bg-[#1a1229] px-3 py-1.5 font-mono text-xs uppercase text-white placeholder:normal-case placeholder:text-[#64748B] focus:border-[#7C3AED] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="promo-plan-select"
              className="mb-1 block text-[11px] font-medium text-[#94A3B8]"
            >
              Plan Tier
            </label>
            <select
              id="promo-plan-select"
              value={planType}
              onChange={(e) => handlePlanTypePreset(e.target.value as PlanType)}
              className="min-h-9 w-full rounded-xl border border-white/[0.08] bg-[#1a1229] px-2.5 py-1.5 text-xs text-white focus:border-[#7C3AED] focus:outline-none"
            >
              <option value="monthly" className="bg-[#130D20]">
                Monthly (30d)
              </option>
              <option value="yearly" className="bg-[#130D20]">
                Yearly (365d)
              </option>
              <option value="lifetime" className="bg-[#130D20]">
                Lifetime
              </option>
            </select>
          </div>

          <div>
            <label
              htmlFor="promo-days-input"
              className="mb-1 block text-[11px] font-medium text-[#94A3B8]"
            >
              Duration (Days)
            </label>
            <input
              id="promo-days-input"
              type="number"
              min={1}
              max={36500}
              disabled={planType === "lifetime"}
              value={durationDays}
              onChange={(e) =>
                setDurationDays(Math.max(1, Number(e.target.value) || 30))
              }
              className="min-h-9 w-full rounded-xl border border-white/[0.08] bg-[#1a1229] px-3 py-1.5 font-mono text-xs text-white disabled:opacity-50 focus:border-[#7C3AED] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="promo-uses-input"
              className="mb-1 block text-[11px] font-medium text-[#94A3B8]"
            >
              Max Uses
            </label>
            <input
              id="promo-uses-input"
              type="number"
              min={1}
              max={100000}
              value={maxUses}
              onChange={(e) =>
                setMaxUses(Math.max(1, Number(e.target.value) || 1))
              }
              className="min-h-9 w-full rounded-xl border border-white/[0.08] bg-[#1a1229] px-3 py-1.5 font-mono text-xs text-white focus:border-[#7C3AED] focus:outline-none"
            />
          </div>

          <div className="flex items-end">
            <button
              type="submit"
              disabled={isCreatingCode}
              className="inline-flex min-h-9 w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#D946EF] px-3 py-1.5 text-xs font-semibold text-white transition-all hover:brightness-110 disabled:opacity-50"
            >
              {isCreatingCode ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>Create Code</span>
            </button>
          </div>

          <div className="sm:col-span-2 lg:col-span-6">
            <input
              type="text"
              aria-label="Optional promo note"
              value={noteInput}
              onChange={(e) => setNoteInput(e.target.value)}
              placeholder="Optional internal note (e.g., 10th Grade Physics Contest Winners)"
              className="min-h-8 w-full rounded-lg border border-white/[0.06] bg-[#1a1229]/70 px-3 py-1 text-xs text-[#CBD5E1] placeholder:text-[#64748B] focus:border-[#7C3AED] focus:outline-none"
            />
          </div>
        </form>

        {/* Active / Past Promo Codes List */}
        <div className="mt-5 space-y-2">
          {promoCodes.length === 0 ? (
            <p className="rounded-xl border border-dashed border-white/[0.08] py-6 text-center text-xs text-[#94A3B8]">
              No activation codes yet — create your first 30-day Pro pass above.
            </p>
          ) : (
            promoCodes.map((item) => (
              <div
                key={item.code}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-[#1a1229]/75 px-3.5 py-2.5 text-xs"
              >
                <div className="flex min-w-0 flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleCopyCode(item.code)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-purple-400/35 bg-[#1B1530] px-2.5 py-1 font-mono font-bold text-[#F5D0FE] transition-colors hover:border-[#D946EF]"
                  >
                    <span>{item.code}</span>
                    {copiedCode === item.code ? (
                      <Check className="h-3 w-3 text-emerald-300" aria-hidden="true" />
                    ) : (
                      <Copy className="h-3 w-3 opacity-75" aria-hidden="true" />
                    )}
                  </button>
                  <span className="rounded-md bg-white/[0.06] px-2 py-0.5 text-[11px] font-medium capitalize text-[#CBD5E1]">
                    {item.planType === "lifetime"
                      ? "Lifetime"
                      : `${item.durationDays} days (${item.planType})`}
                  </span>
                  <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[#94A3B8]">
                    <Users className="h-3 w-3" aria-hidden="true" />
                    {item.usedCount}/{item.maxUses} used
                  </span>
                  <span
                    className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold uppercase ${
                      item.active
                        ? "bg-emerald-500/15 text-emerald-300"
                        : "bg-white/[0.06] text-[#94A3B8]"
                    }`}
                  >
                    {item.active ? "Active" : "Paused"}
                  </span>
                  {item.note && (
                    <span className="truncate text-[11px] text-[#94A3B8]">
                      · {item.note}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={mutatingCode === item.code}
                    onClick={() => void handleToggleCode(item)}
                    className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-white/[0.08] bg-[#130D20] px-2.5 py-1 text-[11px] font-medium text-[#CBD5E1] transition-colors hover:border-purple-400/35 hover:text-white disabled:opacity-40"
                  >
                    {item.active ? (
                      <>
                        <Pause className="h-3 w-3" aria-hidden="true" />
                        Pause
                      </>
                    ) : (
                      <>
                        <Play className="h-3 w-3" aria-hidden="true" />
                        Resume
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    disabled={mutatingCode === item.code}
                    onClick={() => setPendingDeleteCode(item.code)}
                    aria-label={`Delete promo code ${item.code}`}
                    className="inline-flex min-h-8 min-w-8 items-center justify-center rounded-lg border border-rose-500/25 bg-rose-500/10 text-rose-300 transition-colors hover:bg-rose-500/20 disabled:opacity-40"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Payments Ledger Table */}
      <section className="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#130D20]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] px-5 py-4">
          <div>
            <h2 className="text-sm font-bold text-white">
              Payments Ledger ({filteredPayments.length})
            </h2>
            <p className="mt-0.5 text-xs text-[#94A3B8]">
              Server-verified checkout, webhook, and promo receipts in Cloud
              Firestore.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter payment status"
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as PaymentStatus | "all")
              }
              className="min-h-8 rounded-lg border border-white/[0.08] bg-[#1a1229] px-2.5 py-1 text-xs text-white focus:border-[#7C3AED] focus:outline-none"
            >
              <option value="all" className="bg-[#130D20]">
                All Statuses
              </option>
              <option value="paid" className="bg-[#130D20]">
                Paid
              </option>
              <option value="pending" className="bg-[#130D20]">
                Pending
              </option>
              <option value="failed" className="bg-[#130D20]">
                Failed
              </option>
              <option value="refunded" className="bg-[#130D20]">
                Refunded
              </option>
            </select>

            <button
              type="button"
              disabled={payments.length === 0}
              onClick={handleExportPaymentsCsv}
              className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-white/[0.08] bg-[#1a1229] px-3 py-1 text-xs font-medium text-[#CBD5E1] transition-colors hover:border-purple-400/35 hover:text-white disabled:opacity-40"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Export CSV</span>
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-white/[0.08] bg-[#1a1229]/65 text-[11px] uppercase tracking-wider text-[#94A3B8]">
                <th className="px-5 py-3 font-semibold">Student</th>
                <th className="px-4 py-3 font-semibold">Plan</th>
                <th className="px-4 py-3 font-semibold">Provider</th>
                <th className="px-4 py-3 font-semibold">Amount</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-5 py-3 font-semibold">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {filteredPayments.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-5 py-10 text-center text-xs text-[#94A3B8]"
                  >
                    No payment records match this filter yet.
                  </td>
                </tr>
              ) : (
                filteredPayments.map((p) => (
                  <tr key={p.id} className="hover:bg-white/[0.02]">
                    <td className="px-5 py-3">
                      <p className="font-medium text-white">
                        {p.email || "Unknown Email"}
                      </p>
                      <p className="font-mono text-[10px] text-[#64748B]">
                        {p.id}
                      </p>
                    </td>
                    <td className="px-4 py-3 capitalize text-[#E2E8F0]">
                      {p.planType}
                      {p.promoCode && (
                        <span className="ml-1.5 rounded bg-[#D946EF]/15 px-1.5 py-0.5 font-mono text-[10px] text-[#F5D0FE]">
                          {p.promoCode}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span className="rounded-md border border-white/[0.08] bg-[#1a1229] px-2 py-0.5 font-mono text-[10px] uppercase text-[#C4B5FD]">
                        {p.provider}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono font-semibold text-white">
                      {p.currency === "UZS"
                        ? `${p.amount.toLocaleString("en-US")} UZS`
                        : `$${p.amount}`}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-md px-2 py-0.5 text-[10px] font-semibold uppercase ${
                          p.status === "paid"
                            ? "bg-emerald-500/15 text-emerald-300"
                            : p.status === "pending"
                              ? "bg-amber-500/15 text-amber-300"
                              : "bg-rose-500/15 text-rose-300"
                        }`}
                      >
                        {p.status}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-[#94A3B8]">
                      {formatShortDateTime(p.createdAt)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <ConfirmModal
        isOpen={pendingDeleteCode !== null}
        title={`Delete promo code "${pendingDeleteCode ?? ""}"?`}
        description="Students will no longer be able to redeem this code. Users who already redeemed it keep their current AscentLab Pro access."
        confirmLabel="Delete Code"
        destructive
        onCancel={() => setPendingDeleteCode(null)}
        onConfirm={() => void handleConfirmDeleteCode()}
      />
    </div>
  );
}
