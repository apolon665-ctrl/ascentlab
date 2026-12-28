"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  Check,
  Cloud,
  Loader2,
  Play,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react";
import { inferSubjectTag } from "@/config/studioConfig";
import { useAuth } from "@/context/AuthContext";
import { useUpgradeModal } from "@/context/UpgradeModalContext";
import { useEntitlements } from "@/hooks/useEntitlements";
import {
  PRESET_TOPICS,
  SUBJECT_TAGS,
  type StudyQueueItem,
  type SubjectTag,
} from "@/lib/types";
import {
  SMOOTH_EASE,
  SNAPPY_SPRING,
} from "@/components/motion/MotionPrimitives";
import { AppShell } from "@/components/AppShell";
import { ConfirmModal } from "@/components/ConfirmModal";
import { ProBadge } from "@/components/ProBadge";
import { Skeleton } from "@/components/Skeleton";

export default function StudyQueuePage() {
  const router = useRouter();
  const prefersReduced = useReducedMotion();
  const {
    user,
    studyQueue,
    isDataLoading,
    addStudyTopic,
    toggleStudyTopicCompleted,
    removeStudyTopic,
  } = useAuth();
  const entitlements = useEntitlements();
  const { openUpgradeModal } = useUpgradeModal();

  const [topic, setTopic] = useState("");
  const [subjectTag, setSubjectTag] = useState<SubjectTag>("General");
  const [notes, setNotes] = useState("");
  const [isAdding, setIsAdding] = useState(false);

  const [statusFilter, setStatusFilter] = useState<"all" | "pending" | "done">(
    "all",
  );
  const [subjectFilter, setSubjectFilter] = useState<SubjectTag | "All">("All");
  const [pendingDelete, setPendingDelete] = useState<StudyQueueItem | null>(
    null,
  );
  const [isDeleting, setIsDeleting] = useState(false);

  const atFreeQueueLimit = !entitlements.canAddToStudyQueue(studyQueue.length);

  const handleAddSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!topic.trim()) return;
    if (atFreeQueueLimit) {
      openUpgradeModal({
        featureName: "Unlimited Study Queue",
        reason: `Free accounts can save up to ${entitlements.studyQueueLimit ?? 5} topics in their Study Queue. Upgrade to AscentLab Pro for unlimited exam prep lists.`,
      });
      return;
    }
    setIsAdding(true);
    try {
      await addStudyTopic({
        topic: topic.trim(),
        subjectTag,
        notes: notes.trim() || undefined,
      });
      setTopic("");
      setNotes("");
      setSubjectTag("General");
    } finally {
      setIsAdding(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete) return;
    setIsDeleting(true);
    try {
      await removeStudyTopic(pendingDelete);
      setPendingDelete(null);
    } finally {
      setIsDeleting(false);
    }
  };

  const filteredQueue = useMemo(() => {
    return studyQueue.filter((item) => {
      if (statusFilter === "pending" && item.completed) return false;
      if (statusFilter === "done" && !item.completed) return false;
      if (subjectFilter !== "All" && item.subjectTag !== subjectFilter) {
        return false;
      }
      return true;
    });
  }, [statusFilter, studyQueue, subjectFilter]);

  const pendingCount = studyQueue.filter((i) => !i.completed).length;
  const completedCount = studyQueue.filter((i) => i.completed).length;

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-[#F8FAFC]">
              Study Queue
            </h1>
            <p className="mt-1 text-sm text-[#94A3B8]">
              Organize upcoming exam topics, track your latest Clarity Score,
              and jump straight into active recall.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {entitlements.studyQueueLimit !== null ? (
              <button
                type="button"
                onClick={() =>
                  openUpgradeModal({
                    featureName: "Unlimited Study Queue",
                    reason: `Free Study Queue is capped at ${entitlements.studyQueueLimit} topics. Upgrade to AscentLab Pro for unlimited exam topics.`,
                  })
                }
                className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                  atFreeQueueLimit
                    ? "border-[#D946EF]/45 bg-[#D946EF]/12 text-[#F5D0FE]"
                    : "border-white/[0.08] bg-[#1a1229] text-[#CBD5E1] hover:border-purple-400/30"
                }`}
              >
                <span className="font-mono">
                  {studyQueue.length}/{entitlements.studyQueueLimit} Free Topics
                </span>
                <ProBadge locked label="Unlimited" />
              </button>
            ) : (
              <ProBadge locked={false} label="Unlimited Queue" size="sm" />
            )}

            {!user && (
              <Link
                href="/auth?next=/queue"
                className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-purple-400/25 bg-[#1a1229] px-3 py-1.5 text-xs font-medium text-[#F8FAFC] transition-colors hover:border-purple-400/50"
              >
                <Cloud className="h-3.5 w-3.5 text-[#C4B5FD]" aria-hidden="true" />
                <span>Sign In to Sync Queue</span>
              </Link>
            )}
          </div>
        </div>

        {/* Add Custom Exam Topic Card */}
        <section
          aria-label="Add topic to study queue"
          className="rounded-2xl border border-white/[0.08] bg-[#130D20] p-5"
        >
          <form onSubmit={(e) => void handleAddSubmit(e)} className="space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_160px_auto]">
              <div>
                <label
                  htmlFor="queue-topic-input"
                  className="mb-1.5 block text-xs font-medium text-[#94A3B8]"
                >
                  Topic to Master
                </label>
                <input
                  id="queue-topic-input"
                  type="text"
                  required
                  value={topic}
                  onChange={(e) => {
                    setTopic(e.target.value);
                    setSubjectTag(inferSubjectTag(e.target.value));
                  }}
                  placeholder="e.g., Mitosis vs Meiosis, Bayes' Theorem..."
                  className="min-h-10 w-full rounded-xl border border-white/[0.08] bg-[#1a1229] px-3.5 py-2 text-sm text-[#F8FAFC] placeholder:text-[#94A3B8]/60 transition-colors hover:border-purple-400/25 focus:border-[#7C3AED] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="queue-subject-select"
                  className="mb-1.5 block text-xs font-medium text-[#94A3B8]"
                >
                  Subject
                </label>
                <select
                  id="queue-subject-select"
                  value={subjectTag}
                  onChange={(e) => setSubjectTag(e.target.value as SubjectTag)}
                  className="min-h-10 w-full rounded-xl border border-white/[0.08] bg-[#1a1229] px-3 py-2 text-sm text-[#F8FAFC] transition-colors hover:border-purple-400/25 focus:border-[#7C3AED] focus:outline-none"
                >
                  {SUBJECT_TAGS.map((tag) => (
                    <option key={tag} value={tag} className="bg-[#130D20]">
                      {tag}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-end">
                <button
                  type="submit"
                  disabled={isAdding || !topic.trim()}
                  className="inline-flex min-h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#D946EF] px-4 py-2 text-xs font-semibold text-white transition-all hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45 sm:w-auto"
                >
                  {isAdding ? (
                    <Loader2
                      className="h-4 w-4 animate-spin"
                      aria-hidden="true"
                    />
                  ) : (
                    <Plus className="h-4 w-4" aria-hidden="true" />
                  )}
                  <span>Add Topic</span>
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="queue-notes-input"
                className="mb-1 block text-xs font-medium text-[#94A3B8]"
              >
                Exam Goal / Notes{" "}
                <span className="text-[#94A3B8]/60">(optional)</span>
              </label>
              <input
                id="queue-notes-input"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g., Quiz Friday — explain without formulas first"
                className="min-h-9 w-full rounded-xl border border-white/[0.08] bg-[#1a1229] px-3.5 py-1.5 text-xs text-[#F8FAFC] placeholder:text-[#94A3B8]/60 transition-colors hover:border-purple-400/25 focus:border-[#7C3AED] focus:outline-none"
              />
            </div>
          </form>
        </section>

        {/* Filter Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div
            role="group"
            aria-label="Filter queue status"
            className="flex items-center gap-1 rounded-xl border border-white/[0.08] bg-[#130D20] p-1"
          >
            {(
              [
                { id: "all", label: `All (${studyQueue.length})` },
                { id: "pending", label: `To Study (${pendingCount})` },
                { id: "done", label: `Completed (${completedCount})` },
              ] as const
            ).map((tab) => {
              const active = statusFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setStatusFilter(tab.id)}
                  className={`relative min-h-8 rounded-lg px-3 text-xs font-medium transition-colors ${
                    active ? "text-[#F8FAFC]" : "text-[#94A3B8] hover:text-[#F8FAFC]"
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="queue-status-pill"
                      transition={SNAPPY_SPRING}
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 z-0 rounded-lg border border-purple-400/30 bg-[#1a1229]"
                    />
                  )}
                  <span className="relative z-10">{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(["All", ...SUBJECT_TAGS] as const).map((tag) => (
              <button
                key={tag}
                type="button"
                aria-pressed={subjectFilter === tag}
                onClick={() => setSubjectFilter(tag)}
                className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                  subjectFilter === tag
                    ? "border-purple-400/35 bg-[#1B1530] text-[#F8FAFC]"
                    : "border-white/[0.08] bg-[#130D20] text-[#94A3B8] hover:border-purple-400/25 hover:text-[#F8FAFC]"
                }`}
              >
                {tag}
              </button>
            ))}
          </div>
        </div>

        {/* Queue Checklist */}
        {isDataLoading ? (
          <div className="space-y-2.5">
            <Skeleton className="h-16 rounded-xl" />
            <Skeleton className="h-16 rounded-xl" />
            <Skeleton className="h-16 rounded-xl" />
          </div>
        ) : filteredQueue.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-white/[0.08] bg-[#130D20]/60 px-6 py-10 text-center">
            <p className="text-sm font-semibold text-[#F8FAFC]">
              {studyQueue.length === 0
                ? "No topics queued yet"
                : "No topics match this filter"}
            </p>
            <p className="mt-1 text-xs text-[#94A3B8]">
              Add upcoming test concepts above or quick-add one below to build
              your personal revision list.
            </p>

            {studyQueue.length === 0 && (
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                {PRESET_TOPICS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() =>
                      void addStudyTopic({
                        topic: preset,
                        subjectTag: inferSubjectTag(preset),
                      })
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-white/[0.08] bg-[#1a1229] px-3 py-1.5 text-xs font-medium text-[#CBD5E1] transition-colors hover:border-purple-400/25 hover:text-white"
                  >
                    <Sparkles
                      className="h-3 w-3 text-[#C4B5FD]"
                      aria-hidden="true"
                    />
                    <span>+ {preset}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : (
          <motion.ul layout className="space-y-2.5">
            <AnimatePresence mode="popLayout">
              {filteredQueue.map((item) => (
                <motion.li
                  key={item.id}
                  layout={!prefersReduced}
                  initial={
                    prefersReduced
                      ? false
                      : { opacity: 0, y: 8, scale: 0.985 }
                  }
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={
                    prefersReduced
                      ? { opacity: 0 }
                      : { opacity: 0, scale: 0.96, y: -4 }
                  }
                  transition={{
                    layout: SNAPPY_SPRING,
                    duration: 0.22,
                    ease: SMOOTH_EASE,
                  }}
                  className="flex flex-col justify-between gap-3 rounded-xl border border-white/[0.08] bg-[#130D20] px-4 py-3.5 transition-colors hover:border-purple-400/25 sm:flex-row sm:items-center"
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.86 }}
                      transition={SNAPPY_SPRING}
                      role="checkbox"
                    aria-checked={item.completed}
                    aria-label={`Mark ${item.topic} as ${
                      item.completed ? "incomplete" : "completed"
                    }`}
                    onClick={() => void toggleStudyTopicCompleted(item)}
                    className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors ${
                      item.completed
                        ? "border-[#7C3AED] bg-[#7C3AED] text-white"
                        : "border-white/[0.2] bg-[#1a1229] text-transparent hover:border-purple-400/50"
                    }`}
                  >
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  </motion.button>

                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`text-sm font-semibold tracking-tight ${
                          item.completed
                            ? "text-[#94A3B8] line-through"
                            : "text-[#F8FAFC]"
                        }`}
                      >
                        {item.topic}
                      </span>
                      <span className="rounded-md border border-white/[0.08] bg-[#1a1229] px-2 py-0.5 text-[10px] font-medium text-[#C4B5FD]">
                        {item.subjectTag}
                      </span>
                      {typeof item.latestClarityScore === "number" ? (
                        <span className="rounded-md border border-emerald-500/25 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-300">
                          Latest: {item.latestClarityScore}/100
                        </span>
                      ) : (
                        <span className="text-[11px] text-[#94A3B8]/70">
                          Not tested yet
                        </span>
                      )}
                    </div>

                    {item.notes && (
                      <p className="mt-1 text-xs text-[#94A3B8]">
                        {item.notes}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2 pl-8 sm:pl-0">
                  <button
                    type="button"
                    onClick={() => {
                      const params = new URLSearchParams({
                        topic: item.topic,
                        subject: item.subjectTag,
                      });
                      router.push(`/studio?${params.toString()}`);
                    }}
                    className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-purple-400/30 bg-[#1a1229] px-3 py-1 text-xs font-semibold text-[#F8FAFC] transition-colors hover:border-purple-400/60 hover:bg-[#1E1833]"
                  >
                    <Play
                      className="h-3 w-3 fill-current text-[#C4B5FD]"
                      aria-hidden="true"
                    />
                    <span>Practice Now</span>
                  </button>

                  <button
                    type="button"
                    aria-label={`Delete ${item.topic} from queue`}
                    onClick={() => setPendingDelete(item)}
                    className="inline-flex min-h-8 min-w-8 items-center justify-center rounded-lg text-[#94A3B8] transition-colors hover:bg-rose-500/10 hover:text-rose-300"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
                </motion.li>
              ))}
            </AnimatePresence>
          </motion.ul>
        )}
      </div>

      <ConfirmModal
        isOpen={Boolean(pendingDelete)}
        title="Remove topic from queue?"
        description={
          pendingDelete
            ? `Remove "${pendingDelete.topic}" from your Study Queue? Your saved past sessions in My Vault will not be affected.`
            : ""
        }
        confirmLabel="Remove Topic"
        destructive
        isBusy={isDeleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setPendingDelete(null)}
      />
    </AppShell>
  );
}
