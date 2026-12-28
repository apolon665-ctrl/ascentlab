"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Clock,
  Cloud,
  HardDrive,
  History,
  Image as ImageIcon,
  Loader2,
  LogIn,
  Play,
  RefreshCw,
  Trash2,
  TrendingUp,
  X,
} from "lucide-react";
import { PERSONA_META, type SavedSessionRecord } from "@/lib/types";
import { PersonaAvatar } from "./PersonaAvatar";
import { formatDuration } from "./StudioHeader";

interface HistoryDrawerProps {
  isOpen: boolean;
  isCloudUser: boolean;
  isLoadingCloud: boolean;
  sessions: SavedSessionRecord[];
  onClose: () => void;
  onRefreshCloud: () => void;
  onOpenAuth: () => void;
  onReplaySession: (
    session: SavedSessionRecord,
    progressionLabel: string | null,
  ) => void;
  onDeleteSession: (session: SavedSessionRecord) => Promise<void>;
  onClearLocalAll: () => void;
}

function formatShortDate(timestamp: number): string {
  try {
    return new Intl.DateTimeFormat(undefined, {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    }).format(new Date(timestamp));
  } catch {
    return "";
  }
}

function buildTopicProgressionMap(
  sessions: SavedSessionRecord[],
): Map<string, string> {
  const byTopic = new Map<string, SavedSessionRecord[]>();
  for (const session of sessions) {
    const key = session.topic.trim().toLowerCase();
    const list = byTopic.get(key) ?? [];
    list.push(session);
    byTopic.set(key, list);
  }

  const progressionMap = new Map<string, string>();
  for (const [key, list] of byTopic.entries()) {
    if (list.length < 2) continue;
    const sorted = [...list].sort((a, b) =>
      a.roundNumber !== b.roundNumber
        ? a.roundNumber - b.roundNumber
        : a.createdAt - b.createdAt,
    );
    const condensed =
      sorted.length <= 3 ? sorted : [sorted[0], sorted[sorted.length - 1]];
    const label = condensed
      .map(
        (item) => `Round ${item.roundNumber}: ${item.clarityReport.clarity_score}`,
      )
      .join(" → ");
    progressionMap.set(key, label);
  }
  return progressionMap;
}

export function HistoryDrawer({
  isOpen,
  isCloudUser,
  isLoadingCloud,
  sessions,
  onClose,
  onRefreshCloud,
  onOpenAuth,
  onReplaySession,
  onDeleteSession,
  onClearLocalAll,
}: HistoryDrawerProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const sheetRef = useRef<HTMLDivElement | null>(null);

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen && !dialog.open) {
      dialog.showModal();
    } else if (!isOpen && dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  const progressionMap = useMemo(
    () => buildTopicProgressionMap(sessions),
    [sessions],
  );

  const handleConfirmDelete = async (session: SavedSessionRecord) => {
    setDeletingId(session.id);
    try {
      await onDeleteSession(session);
      setConfirmDeleteId(null);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <dialog
      id="history-drawer"
      ref={dialogRef}
      aria-labelledby="history-drawer-title"
      onCancel={(e) => {
        e.preventDefault();
        setConfirmDeleteId(null);
        onClose();
      }}
      onClick={(e) => {
        if (sheetRef.current && !sheetRef.current.contains(e.target as Node)) {
          setConfirmDeleteId(null);
          onClose();
        }
      }}
      className="history-drawer"
    >
      <div className="flex h-full w-full justify-end">
        <div
          ref={sheetRef}
          className="ascent-glass-strong history-drawer-sheet flex h-full w-full max-w-md flex-col border-y-0 border-r-0 text-white shadow-2xl"
        >
          {/* Drawer Header */}
          <div className="flex items-center justify-between border-b border-[#C084FC]/16 px-5 py-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#5F0099] to-[#7C3AED] text-white shadow-[0_0_16px_rgba(124,58,237,0.4)]">
                <History className="h-4 w-4" aria-hidden="true" />
              </div>
              <div>
                <h2
                  id="history-drawer-title"
                  className="text-sm font-bold text-white"
                >
                  Session History
                </h2>
                <p className="flex items-center gap-1 text-[11px] text-[#C4B5FD]">
                  {isCloudUser ? (
                    <>
                      <Cloud
                        className="h-3 w-3 text-[#D946EF]"
                        aria-hidden="true"
                      />
                      <span>Synced to Firestore ({sessions.length}/30)</span>
                    </>
                  ) : (
                    <>
                      <HardDrive
                        className="h-3 w-3 text-[#9CA3AF]"
                        aria-hidden="true"
                      />
                      <span>Guest Mode — local ({sessions.length})</span>
                    </>
                  )}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              {isCloudUser && (
                <button
                  type="button"
                  disabled={isLoadingCloud}
                  aria-label="Refresh cloud history"
                  title="Refresh sessions from Firestore"
                  onClick={onRefreshCloud}
                  className="inline-flex min-h-9 min-w-9 items-center justify-center rounded-full border border-[#C084FC]/18 bg-[#0D0A14]/70 text-[#C4B5FD] transition-colors hover:border-[#D946EF]/60 hover:text-white disabled:opacity-50"
                >
                  <RefreshCw
                    className={`h-4 w-4 ${isLoadingCloud ? "animate-spin" : ""}`}
                    aria-hidden="true"
                  />
                </button>
              )}

              <button
                type="button"
                autoFocus
                aria-label="Close session history"
                onClick={() => {
                  setConfirmDeleteId(null);
                  onClose();
                }}
                className="inline-flex min-h-9 min-w-9 items-center justify-center rounded-full border border-[#C084FC]/18 bg-[#0D0A14]/70 text-[#C4B5FD] transition-colors hover:border-[#D946EF]/60 hover:text-white"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Guest Sync Callout Banner */}
          {!isCloudUser && (
            <div className="border-b border-[#C084FC]/14 bg-[#0D0A14]/60 px-4 py-3">
              <div className="flex items-center justify-between gap-2 rounded-2xl border border-[#D946EF]/35 bg-[#5F0099]/25 px-3 py-2.5">
                <p className="text-[11px] leading-snug text-[#E9D5FF]">
                  Sign in free to sync replays &amp; whiteboards across your
                  laptop and phone.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenAuth();
                  }}
                  className="inline-flex shrink-0 items-center gap-1 rounded-full bg-gradient-to-r from-[#7C3AED] to-[#D946EF] px-3 py-1.5 text-[11px] font-bold text-white transition-all hover:brightness-110"
                >
                  <LogIn className="h-3 w-3" aria-hidden="true" />
                  <span>Sign In</span>
                </button>
              </div>
            </div>
          )}

          {/* Drawer Body */}
          <div className="studio-scroll flex-1 space-y-3 overflow-y-auto p-4">
            {isLoadingCloud && sessions.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-[#C084FC]/16 bg-[#0D0A14]/60 px-6 py-12 text-center">
                <Loader2
                  className="mb-3 h-7 w-7 animate-spin text-[#D946EF]"
                  aria-hidden="true"
                />
                <p className="text-sm font-semibold text-white">
                  Loading synced sessions...
                </p>
              </div>
            ) : sessions.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#C084FC]/20 bg-[#0D0A14]/55 px-6 py-12 text-center">
                <History
                  className="mb-3 h-8 w-8 text-[#414361]"
                  aria-hidden="true"
                />
                <p className="text-sm font-semibold text-white">
                  No graded sessions yet
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[#9CA3AF]">
                  Finish &amp; Grade a teaching round to save your whiteboard
                  snapshot, full transcript, and Clarity Score.
                </p>
              </div>
            ) : (
              sessions.map((session) => {
                const meta = PERSONA_META[session.persona];
                const topicKey = session.topic.trim().toLowerCase();
                const progressionLabel = progressionMap.get(topicKey) ?? null;
                const isConfirming = confirmDeleteId === session.id;
                const isDeleting = deletingId === session.id;

                return (
                  <div
                    key={session.id}
                    className="group rounded-2xl border border-[#C084FC]/16 bg-[#0D0A14]/70 p-3.5 transition-all duration-300 hover:border-[#D946EF]/55"
                  >
                    <div className="flex items-start justify-between gap-2.5">
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmDeleteId(null);
                          onClose();
                          onReplaySession(session, progressionLabel);
                        }}
                        className="flex flex-1 items-start gap-2.5 text-left"
                      >
                        <PersonaAvatar persona={session.persona} size={28} />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-sm font-semibold text-white transition-colors group-hover:text-[#F5D0FE]">
                              {session.topic}
                            </span>
                            <span className="rounded-full border border-[#C084FC]/20 bg-[#1E1633] px-2 py-0.5 text-[10px] font-semibold text-[#C4B5FD]">
                              Round {session.roundNumber}
                            </span>
                          </div>

                          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px] text-[#9CA3AF]">
                            <span className="text-[#C4B5FD]">
                              {meta.shortName}
                            </span>
                            <span className="inline-flex items-center gap-1 font-mono">
                              <Clock className="h-3 w-3" aria-hidden="true" />
                              {formatDuration(session.durationSeconds)}
                            </span>
                            {session.whiteboardThumbnail && (
                              <span className="inline-flex items-center gap-1 text-[#F5D0FE]">
                                <ImageIcon
                                  className="h-3 w-3 text-[#D946EF]"
                                  aria-hidden="true"
                                />
                                Sketch
                              </span>
                            )}
                            <span>{formatShortDate(session.createdAt)}</span>
                          </div>
                        </div>
                      </button>

                      {/* Score Badge */}
                      <span className="rounded-xl border border-[#D946EF]/40 bg-gradient-to-br from-[#5F0099]/40 to-[#7C3AED]/30 px-2.5 py-1 font-mono text-sm font-extrabold text-white">
                        {session.clarityReport.clarity_score}
                      </span>
                    </div>

                    {/* Score Progression Badge */}
                    {progressionLabel && (
                      <div className="mt-2.5 inline-flex max-w-full items-center gap-1.5 rounded-full border border-[#7C3AED]/45 bg-[#7C3AED]/18 px-2.5 py-1 font-mono text-[11px] font-semibold text-[#E9D5FF]">
                        <TrendingUp
                          className="h-3 w-3 shrink-0 text-[#D946EF]"
                          aria-hidden="true"
                        />
                        <span className="truncate">{progressionLabel}</span>
                      </div>
                    )}

                    {/* Action Row: Open Replay + Confirmed Delete */}
                    <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-[#C084FC]/14 pt-2">
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmDeleteId(null);
                          onClose();
                          onReplaySession(session, progressionLabel);
                        }}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#D946EF] transition-colors hover:text-[#F5D0FE]"
                      >
                        <Play
                          className="h-3 w-3 fill-current"
                          aria-hidden="true"
                        />
                        <span>Open Replay</span>
                      </button>

                      {isConfirming ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={isDeleting}
                            onClick={() => void handleConfirmDelete(session)}
                            className="inline-flex items-center gap-1 rounded-lg bg-rose-500/20 px-2 py-1 text-[11px] font-semibold text-rose-200 transition-colors hover:bg-rose-500/35 disabled:opacity-50"
                          >
                            {isDeleting ? (
                              <Loader2
                                className="h-3 w-3 animate-spin"
                                aria-hidden="true"
                              />
                            ) : (
                              <Trash2 className="h-3 w-3" aria-hidden="true" />
                            )}
                            <span>Confirm Delete</span>
                          </button>
                          <button
                            type="button"
                            disabled={isDeleting}
                            onClick={() => setConfirmDeleteId(null)}
                            className="rounded-lg px-1.5 py-1 text-[11px] text-[#9CA3AF] hover:bg-white/10 hover:text-white"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          aria-label={`Delete ${session.topic} Round ${session.roundNumber}`}
                          onClick={() => setConfirmDeleteId(session.id)}
                          className="inline-flex items-center gap-1 rounded-lg px-1.5 py-0.5 text-[11px] text-[#9CA3AF] transition-colors hover:bg-rose-500/15 hover:text-rose-300"
                        >
                          <Trash2 className="h-3 w-3" aria-hidden="true" />
                          <span>Delete</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Drawer Footer (local guest clear-all only) */}
          {!isCloudUser && sessions.length > 0 && (
            <div className="border-t border-[#C084FC]/16 px-4 py-3">
              <button
                type="button"
                onClick={onClearLocalAll}
                className="inline-flex min-h-9 w-full items-center justify-center gap-1.5 rounded-2xl border border-rose-400/35 bg-rose-500/12 px-3 py-2 text-xs font-semibold text-rose-200 transition-colors hover:bg-rose-500/25"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Clear Local Guest History</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </dialog>
  );
}
