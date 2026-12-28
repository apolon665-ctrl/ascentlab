"use client";

import { useMemo, useState } from "react";
import {
  AlertOctagon,
  Download,
  FileJson,
  FileSpreadsheet,
  Lock,
  ScrollText,
  ShieldCheck,
} from "lucide-react";
import type {
  ActivityEventRecord,
  AdminAuditLogRecord,
  ErrorLogCategory,
  ErrorLogRecord,
  UserProfile,
} from "@/lib/types";
import { useToast } from "@/context/ToastContext";
import {
  downloadTextFile,
  formatRelativeTime,
  formatShortDateTime,
  objectsToCsv,
} from "./adminUtils";

interface HealthAuditTabProps {
  users: UserProfile[];
  activityLogs: ActivityEventRecord[];
  errorLogs: ErrorLogRecord[];
  auditLogs: AdminAuditLogRecord[];
}

const CATEGORY_LABELS: Record<ErrorLogCategory, string> = {
  ai_api: "AI API",
  voice_recognition: "Voice / Mic",
  tts: "Speech Synthesis",
  whiteboard: "Whiteboard",
  session_abandoned: "Abandoned Session",
  firestore: "Firestore",
  other: "Other",
};

export function HealthAuditTab({
  users,
  activityLogs,
  errorLogs,
  auditLogs,
}: HealthAuditTabProps) {
  const { showToast } = useToast();
  const [errorFilter, setErrorFilter] = useState<ErrorLogCategory | "all">(
    "all",
  );

  const filteredErrors = useMemo(() => {
    if (errorFilter === "all") return errorLogs;
    return errorLogs.filter((e) => e.category === errorFilter);
  }, [errorFilter, errorLogs]);

  const stamp = new Date().toISOString().slice(0, 10);

  const exportDataset = (
    kind: "students" | "activity" | "audit" | "errors",
    format: "csv" | "json",
  ) => {
    let rows: Record<string, unknown>[] = [];
    if (kind === "students") {
      rows = users.map((u) => ({
        uid: u.uid,
        displayName: u.displayName,
        email: u.email,
        role: u.role,
        studyLevel: u.studyLevel,
        isSuspended: u.isSuspended,
        isVIP: u.isVIP,
        totalSessions: u.totalSessions,
        averageClarityScore: u.averageClarityScore,
        bestClarityScore: u.bestClarityScore,
        streakDays: u.streakDays,
        lastActiveAt: new Date(u.lastActiveAt).toISOString(),
        createdAt: new Date(u.createdAt).toISOString(),
      }));
    } else if (kind === "activity") {
      rows = activityLogs.map((ev) => ({
        id: ev.id,
        uid: ev.uid,
        userDisplayName: ev.userDisplayName,
        userEmail: ev.userEmail,
        action: ev.action,
        topic: ev.topic,
        subjectTag: ev.subjectTag,
        persona: ev.persona ?? "",
        clarityScore: ev.clarityScore ?? "",
        sessionId: ev.sessionId ?? "",
        createdAt: new Date(ev.createdAt).toISOString(),
      }));
    } else if (kind === "audit") {
      rows = auditLogs.map((a) => ({
        id: a.id,
        actorEmail: a.actorEmail,
        actorRole: a.actorRole,
        action: a.action,
        targetType: a.targetType,
        targetId: a.targetId,
        targetLabel: a.targetLabel,
        details: a.details,
        createdAt: new Date(a.createdAt).toISOString(),
      }));
    } else {
      rows = errorLogs.map((e) => ({
        id: e.id,
        uid: e.uid,
        userEmail: e.userEmail,
        category: e.category,
        message: e.message,
        context: e.context ?? "",
        createdAt: new Date(e.createdAt).toISOString(),
      }));
    }

    if (rows.length === 0) {
      showToast(`No ${kind} records available to export yet.`, "info");
      return;
    }

    if (format === "json") {
      downloadTextFile(
        `ascentlab-${kind}-${stamp}.json`,
        JSON.stringify(rows, null, 2),
        "application/json",
      );
    } else {
      downloadTextFile(
        `ascentlab-${kind}-${stamp}.csv`,
        objectsToCsv(rows),
        "text/csv;charset=utf-8",
      );
    }
    showToast(
      `Exported ${rows.length} ${kind} records as ${format.toUpperCase()}.`,
      "success",
    );
  };

  return (
    <div className="space-y-6">
      {/* One-Click Exports */}
      <section className="rounded-2xl border border-white/[0.08] bg-[#130D20] p-5">
        <div className="flex items-center gap-2">
          <Download className="h-4 w-4 text-[#C4B5FD]" aria-hidden="true" />
          <h2 className="text-sm font-semibold tracking-tight text-[#F8FAFC]">
            One-Click Data Exports
          </h2>
        </div>
        <p className="mt-0.5 text-xs text-[#94A3B8]">
          Download platform metrics, topic searches, error logs, or immutable
          admin audit trails locally as CSV or JSON.
        </p>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {(
            [
              {
                kind: "students",
                label: "Student Metrics",
                count: users.length,
              },
              {
                kind: "activity",
                label: "Activity & Sessions",
                count: activityLogs.length,
              },
              {
                kind: "audit",
                label: "Admin Audit Logs",
                count: auditLogs.length,
              },
              {
                kind: "errors",
                label: "Error Telemetry",
                count: errorLogs.length,
              },
            ] as const
          ).map((item) => (
            <div
              key={item.kind}
              className="rounded-xl border border-white/[0.08] bg-[#1a1229] p-3.5"
            >
              <p className="text-xs font-semibold text-[#F8FAFC]">
                {item.label}
              </p>
              <p className="mt-0.5 font-mono text-[11px] text-[#94A3B8]">
                {item.count} loaded rows
              </p>
              <div className="mt-3 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => exportDataset(item.kind, "csv")}
                  className="inline-flex min-h-8 flex-1 items-center justify-center gap-1 rounded-lg border border-white/[0.08] bg-[#130D20] px-2.5 py-1 text-[11px] font-semibold text-[#CBD5E1] transition-colors hover:border-purple-400/30 hover:text-white"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-300" />
                  <span>CSV</span>
                </button>
                <button
                  type="button"
                  onClick={() => exportDataset(item.kind, "json")}
                  className="inline-flex min-h-8 flex-1 items-center justify-center gap-1 rounded-lg border border-white/[0.08] bg-[#130D20] px-2.5 py-1 text-[11px] font-semibold text-[#CBD5E1] transition-colors hover:border-purple-400/30 hover:text-white"
                >
                  <FileJson className="h-3.5 w-3.5 text-[#C4B5FD]" />
                  <span>JSON</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Error Telemetry (`error_logs`) */}
      <section className="rounded-2xl border border-white/[0.08] bg-[#130D20] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-4">
          <div>
            <h2 className="flex items-center gap-2 text-sm font-semibold tracking-tight text-[#F8FAFC]">
              <AlertOctagon
                className="h-4 w-4 text-rose-400"
                aria-hidden="true"
              />
              <span>Error Telemetry &amp; Abandoned Sessions</span>
            </h2>
            <p className="mt-0.5 text-xs text-[#94A3B8]">
              Recent AI API, Voice/Mic, TTS, Firestore, and abandoned session
              events from <code className="text-[#C4B5FD]">error_logs</code>
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setErrorFilter("all")}
              className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium ${
                errorFilter === "all"
                  ? "border-purple-400/35 bg-[#1E1633] text-white"
                  : "border-white/[0.08] bg-[#1a1229] text-[#94A3B8]"
              }`}
            >
              All ({errorLogs.length})
            </button>
            {(
              [
                "ai_api",
                "voice_recognition",
                "session_abandoned",
                "firestore",
              ] as ErrorLogCategory[]
            ).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setErrorFilter(cat)}
                className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium ${
                  errorFilter === cat
                    ? "border-purple-400/35 bg-[#1E1633] text-white"
                    : "border-white/[0.08] bg-[#1a1229] text-[#94A3B8]"
                }`}
              >
                {CATEGORY_LABELS[cat]}
              </button>
            ))}
          </div>
        </div>

        {filteredErrors.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-10 text-center">
            <ShieldCheck
              className="mb-2 h-6 w-6 text-emerald-400"
              aria-hidden="true"
            />
            <p className="text-sm font-medium text-[#CBD5E1]">
              All clear — no matching errors logged
            </p>
          </div>
        ) : (
          <div className="mt-3 space-y-2">
            {filteredErrors.map((err) => (
              <div
                key={err.id}
                className="rounded-xl border border-white/[0.06] bg-[#1a1229] p-3 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="rounded-md border border-rose-500/30 bg-rose-500/12 px-2 py-0.5 text-[10px] font-semibold text-rose-200">
                      {CATEGORY_LABELS[err.category]}
                    </span>
                    <span className="text-[#94A3B8]">
                      {err.userEmail || err.uid.slice(0, 10)}
                    </span>
                  </div>
                  <span
                    className="font-mono text-[11px] text-[#64748B]"
                    title={formatShortDateTime(err.createdAt)}
                  >
                    {formatRelativeTime(err.createdAt)}
                  </span>
                </div>
                <p className="mt-1.5 font-medium text-[#F8FAFC]">
                  {err.message}
                </p>
                {err.context && (
                  <p className="mt-1 font-mono text-[11px] text-[#94A3B8]">
                    {err.context}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Immutable Admin Audit Trail (`admin_logs`) */}
      <section className="rounded-2xl border border-white/[0.08] bg-[#130D20] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-4">
          <div>
            <h2 className="flex items-center gap-2 text-sm font-semibold tracking-tight text-[#F8FAFC]">
              <ScrollText
                className="h-4 w-4 text-[#C4B5FD]"
                aria-hidden="true"
              />
              <span>Admin &amp; Owner Audit Trail</span>
            </h2>
            <p className="mt-0.5 text-xs text-[#94A3B8]">
              Every role change, suspension, VIP update, and website control
              change recorded in <code className="text-[#C4B5FD]">admin_logs</code>
            </p>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/25 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-200">
            <Lock className="h-3 w-3" aria-hidden="true" />
            <span>Immutable Ledger</span>
          </span>
        </div>

        {auditLogs.length === 0 ? (
          <p className="py-10 text-center text-xs text-[#64748B]">
            No admin or owner actions recorded yet.
          </p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-xs">
              <thead>
                <tr className="border-b border-white/[0.06] text-[11px] uppercase tracking-wider text-[#64748B]">
                  <th className="py-2.5 pr-3 font-semibold">Actor</th>
                  <th className="py-2.5 pr-3 font-semibold">Action</th>
                  <th className="py-2.5 pr-3 font-semibold">Target</th>
                  <th className="py-2.5 pr-3 font-semibold">Details</th>
                  <th className="py-2.5 text-right font-semibold">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {auditLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-white/[0.02]">
                    <td className="py-2.5 pr-3">
                      <p className="font-medium text-[#F8FAFC]">
                        {log.actorEmail}
                      </p>
                      <span
                        className={`text-[10px] font-semibold uppercase ${
                          log.actorRole === "owner"
                            ? "text-amber-300"
                            : "text-[#C4B5FD]"
                        }`}
                      >
                        {log.actorRole}
                      </span>
                    </td>
                    <td className="py-2.5 pr-3">
                      <span className="rounded-md border border-purple-400/25 bg-[#1a1229] px-2 py-0.5 font-mono text-[11px] text-[#E9D5FF]">
                        {log.action}
                      </span>
                    </td>
                    <td className="py-2.5 pr-3 text-[#CBD5E1]">
                      {log.targetLabel || log.targetId}
                    </td>
                    <td className="py-2.5 pr-3 text-[#94A3B8]">
                      {log.details}
                    </td>
                    <td
                      className="py-2.5 text-right font-mono text-[11px] text-[#64748B]"
                      title={formatShortDateTime(log.createdAt)}
                    >
                      {formatRelativeTime(log.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
