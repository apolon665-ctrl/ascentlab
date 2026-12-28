"use client";

import { useState } from "react";
import {
  AlertTriangle,
  Crown,
  Info,
  Loader2,
  Lock,
  Megaphone,
  Mic,
  PenTool,
  Save,
  ShieldAlert,
  Sparkles,
  Wrench,
} from "lucide-react";
import { updateSystemConfigAsAdmin, type AdminActor } from "@/lib/db";
import type {
  BannerType,
  SystemBannerConfig,
  SystemConfig,
  SystemFeaturesConfig,
} from "@/lib/types";
import { useToast } from "@/context/ToastContext";
import { ConfirmModal } from "@/components/ConfirmModal";
import { formatShortDateTime } from "./adminUtils";

interface WebsiteControlsTabProps {
  systemConfig: SystemConfig;
  actor: AdminActor;
  onAuditLogged: () => void;
}

export function WebsiteControlsTab({
  systemConfig,
  actor,
  onAuditLogged,
}: WebsiteControlsTabProps) {
  const { showToast } = useToast();
  const isOwner = actor.role === "owner";

  const [maintenanceMode, setMaintenanceMode] = useState(
    systemConfig.maintenanceMode,
  );
  const [maintenanceMessage, setMaintenanceMessage] = useState(
    systemConfig.maintenanceMessage,
  );
  const [features, setFeatures] = useState<SystemFeaturesConfig>(
    systemConfig.features,
  );
  const [banner, setBanner] = useState<SystemBannerConfig>(systemConfig.banner);

  const [savingSection, setSavingSection] = useState<
    "maintenance" | "features" | "banner" | null
  >(null);
  const [confirmMaintenanceEnable, setConfirmMaintenanceEnable] =
    useState(false);

  const commitMaintenance = async (nextEnabled: boolean, msg: string) => {
    if (!isOwner) return;
    setSavingSection("maintenance");
    try {
      await updateSystemConfigAsAdmin(actor, {
        maintenanceMode: nextEnabled,
        maintenanceMessage: msg.trim(),
        auditAction: "toggle_maintenance",
        auditDetails: nextEnabled
          ? `Enabled Maintenance Mode ("${msg.trim().slice(0, 120)}")`
          : "Disabled Maintenance Mode (site open to students)",
      });
      onAuditLogged();
      showToast(
        nextEnabled
          ? "Maintenance Mode enabled. Students are now locked out."
          : "Maintenance Mode disabled. Site is live for students.",
        nextEnabled ? "warning" : "success",
      );
    } catch (err) {
      showToast(
        err instanceof Error
          ? err.message
          : "Could not update Maintenance Mode.",
        "error",
      );
    } finally {
      setSavingSection(null);
    }
  };

  const handleSaveFeatures = async () => {
    if (!features.personaFifthGrader && !features.personaExaminer) {
      showToast(
        "Keep at least one AI Persona enabled so students can use the Studio.",
        "warning",
      );
      return;
    }
    setSavingSection("features");
    try {
      const summary = [
        `Voice:${features.voiceMode ? "ON" : "OFF"}`,
        `Whiteboard:${features.whiteboard ? "ON" : "OFF"}`,
        `5thGrader:${features.personaFifthGrader ? "ON" : "OFF"}`,
        `Examiner:${features.personaExaminer ? "ON" : "OFF"}`,
      ].join(", ");

      await updateSystemConfigAsAdmin(actor, {
        features,
        auditAction: "update_features",
        auditDetails: `Updated global feature flags (${summary})`,
      });
      onAuditLogged();
      showToast("Feature flags saved live across all active clients.", "success");
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Could not save feature flags.",
        "error",
      );
    } finally {
      setSavingSection(null);
    }
  };

  const handleSaveBanner = async () => {
    if (banner.enabled && !banner.message.trim()) {
      showToast("Enter a banner message before turning the banner ON.", "warning");
      return;
    }
    setSavingSection("banner");
    try {
      await updateSystemConfigAsAdmin(actor, {
        banner: {
          enabled: banner.enabled,
          type: banner.type,
          message: banner.message.trim(),
        },
        auditAction: "update_banner",
        auditDetails: banner.enabled
          ? `Published ${banner.type} banner: "${banner.message.trim().slice(0, 140)}"`
          : "Disabled global announcement banner",
      });
      onAuditLogged();
      showToast(
        banner.enabled
          ? "Global banner is now live."
          : "Global banner disabled.",
        "success",
      );
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Could not update banner.",
        "error",
      );
    } finally {
      setSavingSection(null);
    }
  };

  const featureRows: Array<{
    key: keyof SystemFeaturesConfig;
    label: string;
    description: string;
    icon: typeof Mic;
  }> = [
    {
      key: "voiceMode",
      label: "Browser Voice Mode",
      description:
        "Allow students to use Web Speech API microphone input in /studio (text input stays available).",
      icon: Mic,
    },
    {
      key: "whiteboard",
      label: "Interactive Whiteboard Canvas",
      description:
        "Show the HTML5 drawing canvas and send whiteboard snapshots to Gemini Vision.",
      icon: PenTool,
    },
    {
      key: "personaFifthGrader",
      label: "Curious 5th-Grader Persona",
      description:
        "Enable the warm plain-English explorer persona on Home and Studio.",
      icon: Sparkles,
    },
    {
      key: "personaExaminer",
      label: "Skeptical Examiner Persona",
      description:
        "Enable the sharp academic logic & diagram critic persona on Home and Studio.",
      icon: ShieldAlert,
    },
  ];

  const previewBannerStyle =
    banner.type === "alert"
      ? "border-rose-500/35 bg-rose-500/12 text-rose-100"
      : banner.type === "warning"
        ? "border-amber-400/35 bg-amber-400/12 text-amber-100"
        : "border-purple-400/35 bg-[#7C3AED]/18 text-[#F3E8FF]";

  return (
    <div className="space-y-5">
      {/* Metadata Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-[#130D20] px-4 py-2.5 text-xs text-[#94A3B8]">
        <span>
          Backed by singleton <code className="text-[#C4B5FD]">system/config</code>{" "}
          — changes apply globally in real time with zero redeploy.
        </span>
        {systemConfig.updatedAt > 0 && (
          <span className="font-mono text-[11px] text-[#64748B]">
            Last updated {formatShortDateTime(systemConfig.updatedAt)} by{" "}
            {systemConfig.updatedBy || "Owner"}
          </span>
        )}
      </div>

      {/* 1. Maintenance Mode (Owner-Only) */}
      <section className="rounded-2xl border border-white/[0.08] bg-[#130D20] p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Wrench className="h-4 w-4 text-amber-300" aria-hidden="true" />
              <h2 className="text-sm font-semibold tracking-tight text-[#F8FAFC]">
                Maintenance Mode
              </h2>
              <span className="inline-flex items-center gap-1 rounded-md border border-amber-400/35 bg-amber-400/12 px-2 py-0.5 text-[10px] font-semibold uppercase text-amber-200">
                <Crown className="h-3 w-3" aria-hidden="true" />
                Owner Only
              </span>
            </div>
            <p className="mt-1 text-xs text-[#94A3B8]">
              Locks regular students out with a clean maintenance screen while
              Owner and Admins keep full browse &amp; test access.
            </p>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={maintenanceMode}
            disabled={!isOwner || savingSection !== null}
            onClick={() => setMaintenanceMode((prev) => !prev)}
            className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
              maintenanceMode
                ? "border-amber-400/50 bg-amber-500/80"
                : "border-white/[0.12] bg-[#1a1229]"
            }`}
          >
            <span className="visually-hidden">Toggle maintenance mode</span>
            <span
              className={`inline-block h-5 w-5 transform rounded-full bg-white transition-transform ${
                maintenanceMode ? "translate-x-6" : "translate-x-1"
              }`}
            />
          </button>
        </div>

        <div className="mt-4 space-y-3">
          <div>
            <label
              htmlFor="maintenance-msg"
              className="mb-1.5 block text-xs font-medium text-[#CBD5E1]"
            >
              Student Maintenance Message
            </label>
            <textarea
              id="maintenance-msg"
              rows={2}
              maxLength={500}
              disabled={!isOwner}
              value={maintenanceMessage}
              onChange={(e) => setMaintenanceMessage(e.target.value)}
              className="w-full rounded-xl border border-white/[0.08] bg-[#1a1229] px-3.5 py-2.5 text-sm text-[#F8FAFC] placeholder:text-[#64748B] focus:border-[#7C3AED] focus:outline-none disabled:opacity-50"
            />
          </div>

          <div className="flex items-center justify-between gap-3">
            {!isOwner ? (
              <p className="inline-flex items-center gap-1.5 text-xs text-[#64748B]">
                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  Enforced in Firestore Security Rules — only the Owner can
                  change Maintenance Mode.
                </span>
              </p>
            ) : (
              <p className="text-xs text-[#94A3B8]">
                Current live state:{" "}
                <strong
                  className={
                    systemConfig.maintenanceMode
                      ? "text-amber-300"
                      : "text-emerald-300"
                  }
                >
                  {systemConfig.maintenanceMode ? "LOCKED (ON)" : "OPEN (OFF)"}
                </strong>
              </p>
            )}

            <button
              type="button"
              disabled={!isOwner || savingSection !== null}
              onClick={() => {
                if (maintenanceMode && !systemConfig.maintenanceMode) {
                  setConfirmMaintenanceEnable(true);
                } else {
                  void commitMaintenance(maintenanceMode, maintenanceMessage);
                }
              }}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#D946EF] px-4 py-2 text-xs font-semibold text-white transition-all hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45"
            >
              {savingSection === "maintenance" ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Save className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>Save Maintenance Setting</span>
            </button>
          </div>
        </div>
      </section>

      {/* 2. Feature Kill-Switches (Admin + Owner) */}
      <section className="rounded-2xl border border-white/[0.08] bg-[#130D20] p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold tracking-tight text-[#F8FAFC]">
              Real-Time Feature Kill-Switches
            </h2>
            <p className="mt-0.5 text-xs text-[#94A3B8]">
              Pause or re-enable Voice, Whiteboard, or individual AI Personas
              instantly without redeploying.
            </p>
          </div>

          <button
            type="button"
            disabled={savingSection !== null}
            onClick={() => void handleSaveFeatures()}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#D946EF] px-4 py-2 text-xs font-semibold text-white transition-all hover:brightness-110 disabled:opacity-45"
          >
            {savingSection === "features" ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Save className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>Save Feature Flags</span>
          </button>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {featureRows.map((row) => {
            const Icon = row.icon;
            const enabled = features[row.key];
            return (
              <div
                key={row.key}
                className="flex items-start justify-between gap-3 rounded-xl border border-white/[0.08] bg-[#1a1229] p-3.5"
              >
                <div className="flex min-w-0 items-start gap-2.5">
                  <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/[0.08] bg-[#130D20] text-[#C4B5FD]">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#F8FAFC]">
                      {row.label}
                    </p>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-[#94A3B8]">
                      {row.description}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={enabled}
                  aria-label={`Toggle ${row.label}`}
                  onClick={() =>
                    setFeatures((prev) => ({
                      ...prev,
                      [row.key]: !prev[row.key],
                    }))
                  }
                  className={`relative mt-1 inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors ${
                    enabled
                      ? "border-purple-400/40 bg-[#7C3AED]"
                      : "border-white/[0.12] bg-[#130D20]"
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                      enabled ? "translate-x-5" : "translate-x-1"
                    }`}
                  />
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* 3. Global Announcement Banner (Admin + Owner) */}
      <section className="rounded-2xl border border-white/[0.08] bg-[#130D20] p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-sm font-semibold tracking-tight text-[#F8FAFC]">
              <Megaphone className="h-4 w-4 text-[#D946EF]" aria-hidden="true" />
              <span>Global Announcement Banner</span>
            </h2>
            <p className="mt-0.5 text-xs text-[#94A3B8]">
              Shows a dismissible live announcement at the top of all student
              screens.
            </p>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={banner.enabled}
            aria-label="Toggle global announcement banner"
            onClick={() =>
              setBanner((prev) => ({ ...prev, enabled: !prev.enabled }))
            }
            className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors ${
              banner.enabled
                ? "border-purple-400/45 bg-[#7C3AED]"
                : "border-white/[0.12] bg-[#1a1229]"
            }`}
          >
            <span
              className={`inline-block h-5 w-5 transform rounded-full bg-white transition-transform ${
                banner.enabled ? "translate-x-6" : "translate-x-1"
              }`}
            />
          </button>
        </div>

        <div className="mt-4 space-y-3">
          <div className="flex flex-wrap gap-2">
            {(["info", "warning", "alert"] as BannerType[]).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setBanner((prev) => ({ ...prev, type: t }))}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium capitalize transition-colors ${
                  banner.type === t
                    ? "border-purple-400/40 bg-[#1E1633] text-[#F8FAFC]"
                    : "border-white/[0.08] bg-[#1a1229] text-[#94A3B8] hover:text-white"
                }`}
              >
                {t === "alert" ? (
                  <ShieldAlert className="h-3.5 w-3.5 text-rose-400" />
                ) : t === "warning" ? (
                  <AlertTriangle className="h-3.5 w-3.5 text-amber-300" />
                ) : (
                  <Info className="h-3.5 w-3.5 text-[#C4B5FD]" />
                )}
                <span>{t}</span>
              </button>
            ))}
          </div>

          <div>
            <label
              htmlFor="global-banner-message"
              className="mb-1.5 block text-xs font-medium text-[#CBD5E1]"
            >
              Banner Message ({banner.message.length}/300)
            </label>
            <input
              id="global-banner-message"
              type="text"
              maxLength={300}
              value={banner.message}
              onChange={(e) =>
                setBanner((prev) => ({ ...prev, message: e.target.value }))
              }
              placeholder="e.g., Physics Midterm Prep Week — Try the Skeptical Examiner mode!"
              className="min-h-10 w-full rounded-xl border border-white/[0.08] bg-[#1a1229] px-3.5 py-2 text-sm text-[#F8FAFC] placeholder:text-[#64748B] focus:border-[#7C3AED] focus:outline-none"
            />
          </div>

          {/* Live Banner Preview */}
          {banner.message.trim() && (
            <div className="space-y-1">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[#64748B]">
                Live Student Preview
              </span>
              <div
                className={`flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-medium ${previewBannerStyle}`}
              >
                {banner.type === "alert" ? (
                  <ShieldAlert className="h-4 w-4 shrink-0" />
                ) : banner.type === "warning" ? (
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                ) : (
                  <Info className="h-4 w-4 shrink-0" />
                )}
                <span>{banner.message}</span>
              </div>
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="button"
              disabled={savingSection !== null}
              onClick={() => void handleSaveBanner()}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#D946EF] px-4 py-2 text-xs font-semibold text-white transition-all hover:brightness-110 disabled:opacity-45"
            >
              {savingSection === "banner" ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Save className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>Save Global Banner</span>
            </button>
          </div>
        </div>
      </section>

      <ConfirmModal
        isOpen={confirmMaintenanceEnable}
        title="Enable Maintenance Mode?"
        description="All signed-in students will immediately see the Maintenance Mode screen and be blocked from using the Studio until you turn it off. Owner and Admins keep live access."
        confirmLabel="Enable Maintenance Mode"
        destructive
        onCancel={() => setConfirmMaintenanceEnable(false)}
        onConfirm={() => {
          setConfirmMaintenanceEnable(false);
          void commitMaintenance(true, maintenanceMessage);
        }}
      />
    </div>
  );
}
