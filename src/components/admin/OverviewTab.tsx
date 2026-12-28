"use client";

import { useMemo, useState } from "react";
import {
  Activity,
  Award,
  Flame,
  ListTodo,
  Pause,
  Play,
  Radio,
  Search,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Users,
} from "lucide-react";
import type { ActivityEventRecord, UserProfile } from "@/lib/types";
import { formatRelativeTime, formatShortDateTime } from "./adminUtils";

interface OverviewTabProps {
  users: UserProfile[];
  liveEvents: ActivityEventRecord[];
  isLivePaused: boolean;
  onToggleLive: () => void;
  onSelectUserByUid: (uid: string) => void;
}

const ACTION_META: Record<
  ActivityEventRecord["action"],
  { label: string; pillClass: string }
> = {
  topic_search: {
    label: "Searched Topic",
    pillClass: "border-sky-400/30 bg-sky-400/10 text-sky-200",
  },
  session_started: {
    label: "Started Studio",
    pillClass: "border-purple-400/30 bg-purple-400/10 text-purple-200",
  },
  session_completed: {
    label: "Graded Session",
    pillClass: "border-emerald-400/30 bg-emerald-400/10 text-emerald-200",
  },
  queue_added: {
    label: "Added to Queue",
    pillClass: "border-amber-400/30 bg-amber-400/10 text-amber-200",
  },
};

export function OverviewTab({
  users,
  liveEvents,
  isLivePaused,
  onToggleLive,
  onSelectUserByUid,
}: OverviewTabProps) {
  const [referenceNow] = useState<number>(() => Date.now());

  const stats = useMemo(() => {
    const now = referenceNow;
    const dayMs = 86_400_000;
    const weekMs = 7 * dayMs;

    const totalUsers = users.length;
    const dau = users.filter((u) => now - u.lastActiveAt <= dayMs).length;
    const wau = users.filter((u) => now - u.lastActiveAt <= weekMs).length;
    const totalSessions = users.reduce((sum, u) => sum + u.totalSessions, 0);

    const scoredUsers = users.filter(
      (u) => u.totalSessions > 0 && u.averageClarityScore > 0,
    );
    const avgClarity =
      scoredUsers.length > 0
        ? Math.round(
            scoredUsers.reduce((sum, u) => sum + u.averageClarityScore, 0) /
              scoredUsers.length,
          )
        : 0;

    // Persona split across recent activity events
    let fifthCount = 0;
    let examinerCount = 0;
    const topicMap = new Map<
      string,
      {
        topic: string;
        subjectTag: string;
        count: number;
        scores: number[];
        uniqueUids: Set<string>;
      }
    >();

    for (const ev of liveEvents) {
      if (ev.persona === "fifth_grader") fifthCount += 1;
      if (ev.persona === "examiner") examinerCount += 1;

      const key = ev.topic.toLowerCase();
      const existing = topicMap.get(key) ?? {
        topic: ev.topic,
        subjectTag: ev.subjectTag,
        count: 0,
        scores: [],
        uniqueUids: new Set<string>(),
      };
      existing.count += 1;
      if (ev.uid) existing.uniqueUids.add(ev.uid);
      if (typeof ev.clarityScore === "number") {
        existing.scores.push(ev.clarityScore);
      }
      topicMap.set(key, existing);
    }

    const totalPersonaEvents = fifthCount + examinerCount;
    const fifthPct =
      totalPersonaEvents > 0
        ? Math.round((fifthCount / totalPersonaEvents) * 100)
        : 50;
    const examinerPct = totalPersonaEvents > 0 ? 100 - fifthPct : 50;

    const topicList = Array.from(topicMap.values()).map((entry) => ({
      topic: entry.topic,
      subjectTag: entry.subjectTag,
      count: entry.count,
      uniqueStudents: entry.uniqueUids.size,
      avgScore:
        entry.scores.length > 0
          ? Math.round(
              entry.scores.reduce((a, b) => a + b, 0) / entry.scores.length,
            )
          : null,
    }));

    const trendingTopics = [...topicList]
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);

    const difficultTopics = topicList
      .filter((t): t is typeof t & { avgScore: number } => t.avgScore !== null)
      .sort((a, b) => a.avgScore - b.avgScore)
      .slice(0, 5);

    return {
      totalUsers,
      dau,
      wau,
      totalSessions,
      avgClarity,
      fifthCount,
      examinerCount,
      fifthPct,
      examinerPct,
      trendingTopics,
      difficultTopics,
    };
  }, [liveEvents, referenceNow, users]);

  const maxTopicCount = stats.trendingTopics[0]?.count ?? 1;

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-white/[0.08] bg-[#130D20] p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#94A3B8]">
              Registered Accounts
            </span>
            <Users className="h-4 w-4 text-[#C4B5FD]" aria-hidden="true" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-[#F8FAFC]">
            {stats.totalUsers}
          </p>
          <p className="mt-1 text-[11px] text-[#94A3B8]">
            Loaded accounts in directory
          </p>
        </div>

        <div className="rounded-2xl border border-white/[0.08] bg-[#130D20] p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#94A3B8]">
              Active (DAU / WAU)
            </span>
            <Flame className="h-4 w-4 text-[#D946EF]" aria-hidden="true" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-[#F8FAFC]">
            {stats.dau}{" "}
            <span className="text-sm font-medium text-[#94A3B8]">
              / {stats.wau}
            </span>
          </p>
          <p className="mt-1 text-[11px] text-[#94A3B8]">
            Active last 24h vs last 7 days
          </p>
        </div>

        <div className="rounded-2xl border border-white/[0.08] bg-[#130D20] p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#94A3B8]">
              Total Graded Sessions
            </span>
            <Sparkles className="h-4 w-4 text-[#C4B5FD]" aria-hidden="true" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-[#F8FAFC]">
            {stats.totalSessions}
          </p>
          <p className="mt-1 text-[11px] text-[#94A3B8]">
            Completed across all accounts
          </p>
        </div>

        <div className="rounded-2xl border border-white/[0.08] bg-[#130D20] p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#94A3B8]">
              Platform Avg Clarity
            </span>
            <Award className="h-4 w-4 text-emerald-400" aria-hidden="true" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-[#F8FAFC]">
            {stats.avgClarity}
            <span className="text-sm font-medium text-[#94A3B8]">/100</span>
          </p>
          <p className="mt-1 text-[11px] text-[#94A3B8]">
            Mean clarity score of active learners
          </p>
        </div>
      </div>

      {/* Persona Split + Trending & Difficult Topics */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Persona Usage Split */}
        <div className="rounded-2xl border border-white/[0.08] bg-[#130D20] p-5">
          <h2 className="text-sm font-semibold tracking-tight text-[#F8FAFC]">
            Persona Usage Split
          </h2>
          <p className="mt-0.5 text-xs text-[#94A3B8]">
            Based on recent studio &amp; search events
          </p>

          <div className="mt-5 space-y-3">
            <div className="h-3 w-full overflow-hidden rounded-full bg-[#1a1229]">
              <div className="flex h-full w-full">
                <div
                  className="h-full bg-gradient-to-r from-[#7C3AED] to-[#D946EF] transition-all"
                  style={{ width: `${stats.fifthPct}%` }}
                />
                <div
                  className="h-full bg-sky-400/70 transition-all"
                  style={{ width: `${stats.examinerPct}%` }}
                />
              </div>
            </div>

            <div className="flex items-center justify-between text-xs">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-[#D946EF]" />
                <span className="text-[#F8FAFC]">Curious 5th-Grader</span>
              </div>
              <span className="font-mono font-semibold text-[#C4B5FD]">
                {stats.fifthPct}% ({stats.fifthCount})
              </span>
            </div>

            <div className="flex items-center justify-between text-xs">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-sky-400" />
                <span className="text-[#F8FAFC]">Skeptical Examiner</span>
              </div>
              <span className="font-mono font-semibold text-sky-300">
                {stats.examinerPct}% ({stats.examinerCount})
              </span>
            </div>
          </div>

          {/* Most Difficult Topics */}
          <div className="mt-6 border-t border-white/[0.08] pt-4">
            <div className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold text-[#F8FAFC]">
              <TrendingDown
                className="h-3.5 w-3.5 text-rose-400"
                aria-hidden="true"
              />
              <span>Most Difficult Topics</span>
            </div>
            {stats.difficultTopics.length === 0 ? (
              <p className="text-xs text-[#64748B]">
                No graded sessions logged yet.
              </p>
            ) : (
              <ul className="space-y-2">
                {stats.difficultTopics.map((item) => (
                  <li
                    key={item.topic}
                    className="flex items-center justify-between gap-2 text-xs"
                  >
                    <span className="truncate text-[#CBD5E1]">
                      {item.topic}
                    </span>
                    <span className="shrink-0 rounded-md border border-rose-500/25 bg-rose-500/10 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-rose-300">
                      {item.avgScore}/100
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* Top Trending Topics */}
        <div className="rounded-2xl border border-white/[0.08] bg-[#130D20] p-5 lg:col-span-2">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-1.5 text-sm font-semibold tracking-tight text-[#F8FAFC]">
                <TrendingUp
                  className="h-4 w-4 text-[#C4B5FD]"
                  aria-hidden="true"
                />
                <span>Top Trending Topics</span>
              </h2>
              <p className="mt-0.5 text-xs text-[#94A3B8]">
                Most searched, queued, and taught concepts across AscentLab
              </p>
            </div>
            <span className="rounded-lg border border-white/[0.08] bg-[#1a1229] px-2.5 py-1 font-mono text-[11px] text-[#94A3B8]">
              {liveEvents.length} events
            </span>
          </div>

          {stats.trendingTopics.length === 0 ? (
            <div className="mt-6 flex flex-col items-center justify-center rounded-xl border border-dashed border-white/[0.08] py-10 text-center">
              <Search
                className="mb-2 h-5 w-5 text-[#64748B]"
                aria-hidden="true"
              />
              <p className="text-xs text-[#94A3B8]">
                Topic trends appear here as soon as signed-in students search or
                start sessions.
              </p>
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              {stats.trendingTopics.map((item) => {
                const widthPct = Math.max(
                  10,
                  Math.round((item.count / maxTopicCount) * 100),
                );
                return (
                  <div key={item.topic} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="truncate font-medium text-[#F8FAFC]">
                          {item.topic}
                        </span>
                        <span className="shrink-0 rounded-md border border-white/[0.08] bg-[#1a1229] px-1.5 py-0.5 text-[10px] text-[#94A3B8]">
                          {item.subjectTag}
                        </span>
                      </div>
                      <div className="flex shrink-0 items-center gap-2 font-mono text-[11px]">
                        {item.avgScore !== null && (
                          <span className="text-emerald-300">
                            avg {item.avgScore}
                          </span>
                        )}
                        <span className="text-[#C4B5FD]">
                          {item.count} {item.count === 1 ? "hit" : "hits"}
                        </span>
                      </div>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[#1a1229]">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#7C3AED] to-[#D946EF]"
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Live Radar Feed (`activity_logs`) */}
      <section className="rounded-2xl border border-white/[0.08] bg-[#130D20] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-4">
          <div className="flex items-center gap-2.5">
            <span
              className={`inline-flex h-2.5 w-2.5 rounded-full ${
                isLivePaused
                  ? "bg-[#64748B]"
                  : "animate-pulse bg-emerald-400"
              }`}
              aria-hidden="true"
            />
            <div>
              <h2 className="flex items-center gap-1.5 text-sm font-semibold tracking-tight text-[#F8FAFC]">
                <Radio className="h-4 w-4 text-[#D946EF]" aria-hidden="true" />
                <span>Live Activity Radar</span>
              </h2>
              <p className="text-xs text-[#94A3B8]">
                Real-time student topic searches, studio launches, queue additions,
                and completed sessions
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onToggleLive}
            className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-white/[0.08] bg-[#1a1229] px-3 py-1.5 text-xs font-medium text-[#CBD5E1] transition-colors hover:border-purple-400/30 hover:text-white"
          >
            {isLivePaused ? (
              <>
                <Play className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                <span>Resume Live</span>
              </>
            ) : (
              <>
                <Pause className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
                <span>Pause Feed</span>
              </>
            )}
          </button>
        </div>

        {liveEvents.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <Activity
              className="mb-2 h-6 w-6 text-[#64748B]"
              aria-hidden="true"
            />
            <p className="text-sm font-medium text-[#CBD5E1]">
              Waiting for student activity
            </p>
            <p className="mt-1 text-xs text-[#94A3B8]">
              When students search a topic, start a studio session, or add to
              their Study Queue, events stream in right here.
            </p>
          </div>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-xs">
              <thead>
                <tr className="border-b border-white/[0.06] text-[11px] uppercase tracking-wider text-[#64748B]">
                  <th className="py-2.5 pr-3 font-semibold">Student</th>
                  <th className="py-2.5 pr-3 font-semibold">Action</th>
                  <th className="py-2.5 pr-3 font-semibold">Topic</th>
                  <th className="py-2.5 pr-3 font-semibold">Persona</th>
                  <th className="py-2.5 text-right font-semibold">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {liveEvents.slice(0, 40).map((ev) => {
                  const meta = ACTION_META[ev.action];
                  return (
                    <tr
                      key={ev.id}
                      className="transition-colors hover:bg-white/[0.02]"
                    >
                      <td className="py-2.5 pr-3">
                        <button
                          type="button"
                          onClick={() => ev.uid && onSelectUserByUid(ev.uid)}
                          className="text-left hover:underline"
                        >
                          <p className="font-medium text-[#F8FAFC]">
                            {ev.userDisplayName}
                          </p>
                          <p className="text-[11px] text-[#94A3B8]">
                            {ev.userEmail || ev.uid.slice(0, 10)}
                          </p>
                        </button>
                      </td>
                      <td className="py-2.5 pr-3">
                        <span
                          className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium ${meta.pillClass}`}
                        >
                          {ev.action === "queue_added" && (
                            <ListTodo className="h-3 w-3" aria-hidden="true" />
                          )}
                          {meta.label}
                          {typeof ev.clarityScore === "number" && (
                            <span className="ml-1 font-mono font-bold">
                              {ev.clarityScore}
                            </span>
                          )}
                        </span>
                      </td>
                      <td className="py-2.5 pr-3">
                        <p className="max-w-[260px] truncate font-medium text-[#F8FAFC]">
                          {ev.topic}
                        </p>
                        <p className="text-[10px] text-[#64748B]">
                          {ev.subjectTag}
                        </p>
                      </td>
                      <td className="py-2.5 pr-3 text-[#CBD5E1]">
                        {ev.persona === "examiner"
                          ? "Examiner"
                          : ev.persona === "fifth_grader"
                            ? "5th-Grader"
                            : "—"}
                      </td>
                      <td
                        className="py-2.5 text-right font-mono text-[11px] text-[#94A3B8]"
                        title={formatShortDateTime(ev.createdAt)}
                      >
                        {formatRelativeTime(ev.createdAt)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
