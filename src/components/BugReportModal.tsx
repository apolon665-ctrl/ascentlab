"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Bug, CheckCircle2, Loader2, Send, X } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { useEntitlements } from "@/hooks/useEntitlements";
import { MODAL_CARD_TRANSITION } from "@/components/motion/MotionPrimitives";

const BUG_CATEGORIES = [
  "Voice / Mic",
  "Whiteboard",
  "AI Coach",
  "Account / Pro",
  "UI / Layout",
  "Other",
] as const;

type BugCategory = (typeof BUG_CATEGORIES)[number];

interface BugReportModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function BugReportModal({ isOpen, onClose }: BugReportModalProps) {
  const { user } = useAuth();
  const entitlements = useEntitlements();
  const { showToast } = useToast();

  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const prefersReduced = useReducedMotion();

  const [category, setCategory] = useState<BugCategory>("AI Coach");
  const [summary, setSummary] = useState("");
  const [details, setDetails] = useState("");
  const [contactEmail, setContactEmail] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedId, setSubmittedId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (isOpen && !dialog.open) {
      dialog.showModal();
    }
  }, [isOpen]);

  const effectiveEmail = contactEmail ?? user?.email ?? "";

  const resetAndClose = () => {
    setSubmittedId(null);
    setFormError(null);
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    const cleanSummary = summary.trim();
    const cleanDetails = details.trim();
    if (cleanSummary.length < 3) {
      setFormError("Please enter a short bug title (at least 3 characters).");
      return;
    }
    if (cleanDetails.length < 8) {
      setFormError("Please add a quick description of what went wrong.");
      return;
    }

    setIsSubmitting(true);
    setFormError(null);

    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      if (user) {
        const token = await user.getIdToken().catch(() => null);
        if (token) headers.Authorization = `Bearer ${token}`;
      }

      const res = await fetch("/api/report-bug", {
        method: "POST",
        headers,
        body: JSON.stringify({
          category,
          summary: cleanSummary,
          details: cleanDetails,
          contactEmail: effectiveEmail.trim(),
          pageUrl: typeof window !== "undefined" ? window.location.href : "",
          userAgent: typeof navigator !== "undefined" ? navigator.userAgent : "",
          plan: entitlements.isPro ? "pro" : "free",
        }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        reportId?: string;
        error?: string;
        message?: string;
      };

      if (!res.ok || !data.ok) {
        throw new Error(
          data.error || "Could not send bug report. Please try again.",
        );
      }

      setSubmittedId(data.reportId ?? "sent");
      setSummary("");
      setDetails("");
      showToast(
        data.message || "Bug report sent straight to the AscentLab team!",
        "success",
      );
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : "Could not send bug report. Please try again.";
      setFormError(msg);
      showToast(msg, "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="bug-report-title"
      onCancel={(e) => {
        e.preventDefault();
        if (!isSubmitting) resetAndClose();
      }}
      onClick={(e) => {
        if (
          !isSubmitting &&
          cardRef.current &&
          !cardRef.current.contains(e.target as Node)
        ) {
          resetAndClose();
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
            key="bug-modal-shell"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="flex min-h-full w-full items-center justify-center p-4"
          >
            <motion.div
              ref={cardRef}
              initial={
                prefersReduced
                  ? { opacity: 1, scale: 1, y: 0 }
                  : { opacity: 0, scale: 0.96, y: 8 }
              }
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={
                prefersReduced
                  ? { opacity: 0 }
                  : { opacity: 0, scale: 0.96, y: 6 }
              }
              transition={MODAL_CARD_TRANSITION}
              className="studio-modal-card w-full max-w-lg rounded-2xl border border-white/[0.1] bg-[#130D20] p-5 text-[#F8FAFC] shadow-[0_24px_64px_rgba(0,0,0,0.78)] sm:p-6"
            >
            {/* Header */}
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-rose-500/30 bg-rose-500/12 text-rose-300">
                  <Bug className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <h2
                    id="bug-report-title"
                    className="text-base font-bold tracking-tight text-white"
                  >
                    Report a Bug
                  </h2>
                  <p className="text-xs text-[#94A3B8]">
                    Found something broken? Send it straight to the AscentLab team.
                  </p>
                </div>
              </div>

              <button
                type="button"
                disabled={isSubmitting}
                aria-label="Close bug report modal"
                onClick={resetAndClose}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.08] bg-[#1a1229] text-[#94A3B8] transition-colors hover:text-white disabled:opacity-40"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {submittedId ? (
              <div className="mt-5 rounded-xl border border-emerald-400/30 bg-emerald-500/10 p-5 text-center">
                <CheckCircle2
                  className="mx-auto h-9 w-9 text-emerald-300"
                  aria-hidden="true"
                />
                <h3 className="mt-2.5 text-sm font-bold text-white">
                  Thanks — Your Bug Report Was Sent!
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-emerald-100/80">
                  Our team received your report with your current page context and
                  will look into it right away.
                </p>
                <p className="mt-2 font-mono text-[10px] text-emerald-300/80">
                  Reference: {submittedId}
                </p>
                <button
                  type="button"
                  onClick={resetAndClose}
                  className="mt-4 inline-flex min-h-9 items-center justify-center rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#A855F7] px-5 py-2 text-xs font-semibold text-white transition-all hover:brightness-110"
                >
                  Done
                </button>
              </div>
            ) : (
              <form
                onSubmit={(e) => void handleSubmit(e)}
                className="mt-5 space-y-4"
              >
                {/* Bug Category Chips */}
                <div>
                  <span className="mb-1.5 block text-xs font-medium text-[#CBD5E1]">
                    Where did it happen?
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {BUG_CATEGORIES.map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setCategory(cat)}
                        className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                          category === cat
                            ? "border-[#A855F7]/60 bg-[#7C3AED]/25 text-white"
                            : "border-white/[0.08] bg-[#1a1229] text-[#94A3B8] hover:border-purple-400/30 hover:text-white"
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Short Summary */}
                <div>
                  <label
                    htmlFor="bug-summary"
                    className="mb-1.5 block text-xs font-medium text-[#CBD5E1]"
                  >
                    Short Summary
                  </label>
                  <input
                    id="bug-summary"
                    type="text"
                    required
                    maxLength={140}
                    value={summary}
                    onChange={(e) => setSummary(e.target.value)}
                    placeholder="e.g., Mic didn't resume after AI finished speaking"
                    className="min-h-10 w-full rounded-xl border border-white/[0.08] bg-[#1a1229] px-3.5 py-2 text-sm text-[#F8FAFC] placeholder:text-[#64748B] focus:border-[#7C3AED] focus:outline-none"
                  />
                </div>

                {/* Full Description */}
                <div>
                  <label
                    htmlFor="bug-details"
                    className="mb-1.5 block text-xs font-medium text-[#CBD5E1]"
                  >
                    What happened? (Steps to reproduce)
                  </label>
                  <textarea
                    id="bug-details"
                    required
                    rows={4}
                    maxLength={2000}
                    value={details}
                    onChange={(e) => setDetails(e.target.value)}
                    placeholder="Tell us what you clicked, what you expected, and what actually happened..."
                    className="w-full resize-none rounded-xl border border-white/[0.08] bg-[#1a1229] px-3.5 py-2.5 text-sm text-[#F8FAFC] placeholder:text-[#64748B] focus:border-[#7C3AED] focus:outline-none"
                  />
                </div>

                {/* Optional Contact Email */}
                <div>
                  <label
                    htmlFor="bug-email"
                    className="mb-1.5 block text-xs font-medium text-[#CBD5E1]"
                  >
                    Your Email{" "}
                    <span className="font-normal text-[#64748B]">
                      (optional, so we can reply)
                    </span>
                  </label>
                  <input
                    id="bug-email"
                    type="email"
                    value={effectiveEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="min-h-10 w-full rounded-xl border border-white/[0.08] bg-[#1a1229] px-3.5 py-2 text-sm text-[#F8FAFC] placeholder:text-[#64748B] focus:border-[#7C3AED] focus:outline-none"
                  />
                </div>

                {formError && (
                  <p
                    role="alert"
                    className="rounded-xl border border-rose-500/35 bg-rose-500/12 px-3 py-2 text-xs text-rose-200"
                  >
                    {formError}
                  </p>
                )}

                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={resetAndClose}
                    className="inline-flex min-h-10 items-center justify-center rounded-xl border border-white/[0.08] bg-[#1a1229] px-4 py-2 text-xs font-medium text-[#CBD5E1] transition-colors hover:text-white disabled:opacity-40"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#A855F7] px-5 py-2 text-xs font-semibold text-white transition-all hover:brightness-110 disabled:opacity-50"
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2
                          className="h-3.5 w-3.5 animate-spin"
                          aria-hidden="true"
                        />
                        <span>Sending...</span>
                      </>
                    ) : (
                      <>
                        <Send className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Send Bug Report</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </dialog>
  );
}
