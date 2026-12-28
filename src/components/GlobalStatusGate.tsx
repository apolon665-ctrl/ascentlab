"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Ban,
  Info,
  LogOut,
  ShieldAlert,
  Wrench,
  X,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { BrandMark } from "./BrandMark";

interface GlobalStatusGateProps {
  children: ReactNode;
}

/**
 * Enforces Account Suspension, Maintenance Mode (bypassed by Admins/Owner),
 * and renders the dismissible Global Announcement Banner from `system/config`.
 */
export function GlobalStatusGate({ children }: GlobalStatusGateProps) {
  const { user, role, isAdmin, isSuspended, systemConfig, logout } = useAuth();
  const { showToast } = useToast();
  const [dismissedBannerKey, setDismissedBannerKey] = useState<string | null>(
    null,
  );

  const handleSignOut = async () => {
    try {
      await logout();
      showToast("Signed out.", "info");
    } catch {
      showToast("Could not sign out. Try refreshing the page.", "error");
    }
  };

  // 1. Account Suspended Lockout (blocks all app usage except Sign Out)
  if (user && isSuspended) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center bg-[#0D0916] px-4 py-12 text-[#F8FAFC]">
        <div className="w-full max-w-md rounded-2xl border border-rose-500/25 bg-[#130D20] p-7 text-center shadow-[0_24px_70px_rgba(0,0,0,0.65)]">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-rose-500/30 bg-rose-500/10 text-rose-400">
            <Ban className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="text-xl font-bold tracking-tight text-[#F8FAFC]">
            Account Suspended
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[#94A3B8]">
            Your AscentLab account ({user.email}) has been temporarily
            suspended by an administrator. If you think this is a mistake,
            please contact your instructor or platform owner.
          </p>
          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="mt-6 inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-xl border border-white/[0.1] bg-[#1a1229] px-4 py-2 text-sm font-semibold text-[#F8FAFC] transition-colors hover:border-rose-400/40 hover:bg-rose-500/10 hover:text-rose-200"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>
    );
  }

  // 2. Maintenance Mode Lockout (blocks students while letting Owner/Admins browse & test)
  if (user && systemConfig.maintenanceMode && !isAdmin) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center bg-[#0D0916] px-4 py-12 text-[#F8FAFC]">
        <div className="w-full max-w-lg rounded-2xl border border-amber-400/25 bg-[#130D20] p-8 text-center shadow-[0_24px_70px_rgba(0,0,0,0.65)]">
          <div className="mx-auto mb-4 flex items-center justify-center gap-2.5">
            <BrandMark size={30} />
            <span className="text-sm font-bold tracking-tight text-[#F8FAFC]">
              AscentLab
            </span>
          </div>
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-amber-400/30 bg-amber-400/10 text-amber-300">
            <Wrench className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="text-xl font-bold tracking-tight text-[#F8FAFC]">
            Scheduled Maintenance
          </h1>
          <p className="mt-2.5 text-sm leading-relaxed text-[#CBD5E1]">
            {systemConfig.maintenanceMessage ||
              "AscentLab is undergoing scheduled maintenance. Please check back in a few minutes."}
          </p>
          <p className="mt-4 text-xs text-[#64748B]">
            Your saved sessions and streaks are safe in the cloud.
          </p>
          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="mt-6 inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-white/[0.1] bg-[#1a1229] px-5 py-2 text-xs font-semibold text-[#CBD5E1] transition-colors hover:border-purple-400/30 hover:text-white"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>
    );
  }

  const bannerKey = `${systemConfig.banner.type}:${systemConfig.banner.message.trim()}`;
  const showBanner =
    systemConfig.banner.enabled &&
    systemConfig.banner.message.trim().length > 0 &&
    dismissedBannerKey !== bannerKey;

  const bannerStyles =
    systemConfig.banner.type === "alert"
      ? "border-rose-500/30 bg-rose-500/12 text-rose-100"
      : systemConfig.banner.type === "warning"
        ? "border-amber-400/30 bg-amber-400/12 text-amber-100"
        : "border-purple-400/30 bg-[#7C3AED]/18 text-[#F3E8FF]";

  const BannerIcon =
    systemConfig.banner.type === "alert"
      ? ShieldAlert
      : systemConfig.banner.type === "warning"
        ? AlertTriangle
        : Info;

  return (
    <div className="flex min-w-0 flex-1 flex-col">
      {/* Admin / Owner Maintenance Bypass Strip */}
      {isAdmin && systemConfig.maintenanceMode && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-400/25 bg-amber-500/12 px-4 py-2 text-xs text-amber-200">
          <div className="flex items-center gap-2">
            <Wrench className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>
              <strong>Maintenance Mode is ON</strong> — regular students are
              locked out. You have live preview access as{" "}
              <span className="uppercase">{role}</span>.
            </span>
          </div>
          <Link
            href="/admin"
            className="rounded-md border border-amber-300/30 bg-amber-400/15 px-2.5 py-0.5 font-semibold text-amber-100 transition-colors hover:bg-amber-400/25"
          >
            Website Controls →
          </Link>
        </div>
      )}

      {/* Global Announcement Banner */}
      {showBanner && (
        <div
          role={systemConfig.banner.type === "alert" ? "alert" : "status"}
          className={`flex items-center justify-between gap-3 border-b px-4 py-2.5 text-xs ${bannerStyles}`}
        >
          <div className="flex min-w-0 items-center gap-2">
            <BannerIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
            <p className="leading-snug font-medium">
              {systemConfig.banner.message}
            </p>
          </div>
          <button
            type="button"
            aria-label="Dismiss announcement"
            onClick={() => setDismissedBannerKey(bannerKey)}
            className="shrink-0 rounded-md p-1 opacity-80 transition-opacity hover:bg-white/10 hover:opacity-100"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {children}
    </div>
  );
}
