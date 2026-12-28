"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  AtSign,
  Camera,
  Check,
  CheckCircle2,
  Crown,
  Download,
  Loader2,
  LogIn,
  LogOut,
  MailCheck,
  Receipt,
  RotateCcw,
  Save,
  ShieldCheck,
  Snowflake,
  Sparkles,
  Trophy,
  Upload,
  User as UserIcon,
  XCircle,
} from "lucide-react";
import { STUDIO_CONFIG } from "@/config/studioConfig";
import { formatFirebaseAuthError, useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { useUpgradeModal } from "@/context/UpgradeModalContext";
import { useEntitlements } from "@/hooks/useEntitlements";
import {
  STUDIO_AVATAR_PRESETS,
  sanitizeUsernameInput,
  validateUsername,
} from "@/lib/avatars";
import { fetchUserPayments } from "@/lib/db";
import {
  PERSONA_META,
  STUDY_LEVELS,
  type PaymentRecord,
  type PersonaId,
  type StudyLevel,
} from "@/lib/types";
import { AppShell } from "@/components/AppShell";
import { CustomTitleBadge } from "@/components/CustomTitleBadge";
import { ProBadge } from "@/components/ProBadge";
import { Skeleton } from "@/components/Skeleton";
import { UserAvatar } from "@/components/UserAvatar";

/**
 * Client-side center-crop & compress an uploaded image file to a crisp 192x192 JPEG
 * data URL under ~35 KB (100% Firebase Spark $0 compatible without paid Cloud Storage).
 */
async function compressAvatarFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read image file."));
    reader.onload = () => {
      const dataUrl = typeof reader.result === "string" ? reader.result : null;
      if (!dataUrl) {
        reject(new Error("Unsupported image file."));
        return;
      }
      const img = new Image();
      img.onerror = () => reject(new Error("Please select a valid JPG, PNG, or WebP image."));
      img.onload = () => {
        const size = 192;
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Browser canvas unavailable."));
          return;
        }
        const side = Math.min(img.naturalWidth, img.naturalHeight);
        const sx = Math.round((img.naturalWidth - side) / 2);
        const sy = Math.round((img.naturalHeight - side) / 2);
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);

        // Try crisp quality first, step down if needed to stay safely under 45 KB
        for (const quality of [0.82, 0.68, 0.54, 0.4]) {
          const out = canvas.toDataURL("image/jpeg", quality);
          if (out.length <= 46_000) {
            resolve(out);
            return;
          }
        }
        reject(new Error("Image is too complex to compress. Try a simpler photo."));
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}

export default function SettingsPage() {
  const router = useRouter();
  const {
    user,
    profile,
    publicProfile,
    effectivePhotoURL,
    preferences,
    sessions,
    studyQueue,
    isAuthLoading,
    updatePreferences,
    updateAccountProfile,
    resendVerificationEmail,
    logout,
  } = useAuth();
  const { showToast } = useToast();
  const entitlements = useEntitlements();
  const { openUpgradeModal } = useUpgradeModal();

  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const [nameDraft, setNameDraft] = useState<string | null>(null);
  const [usernameDraft, setUsernameDraft] = useState<string | null>(null);
  const [bioDraft, setBioDraft] = useState<string | null>(null);
  const [levelDraft, setLevelDraft] = useState<StudyLevel | null>(null);
  const [leaderboardOptInDraft, setLeaderboardOptInDraft] = useState<boolean | null>(
    null,
  );
  const [photoDraft, setPhotoDraft] = useState<{
    action: "keep" | "upload" | "preset" | "google" | "initials";
    customPhotoURL: string | null;
  }>({ action: "keep", customPhotoURL: null });
  const [isCompressingPhoto, setIsCompressingPhoto] = useState(false);

  const [remoteUsernameCheck, setRemoteUsernameCheck] = useState<{
    handle: string;
    available: boolean | null;
    message: string;
  } | null>(null);

  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);

  useEffect(() => {
    if (!user) return;
    let active = true;
    void fetchUserPayments(user.uid)
      .then((rows) => {
        if (active) setPayments(rows);
      })
      .catch(() => {
        // Non-blocking billing read
      });
    return () => {
      active = false;
    };
  }, [user]);

  const currentDisplayName =
    nameDraft ??
    profile?.displayName ??
    user?.displayName ??
    user?.email?.split("@")[0] ??
    "";
  const currentUsername = usernameDraft ?? publicProfile.username ?? "";
  const currentBio = bioDraft ?? publicProfile.bio ?? "";
  const currentStudyLevel: StudyLevel =
    levelDraft ?? profile?.studyLevel ?? "High School / A-Level";
  const currentShowOnLeaderboard =
    leaderboardOptInDraft ?? publicProfile.showOnLeaderboard;

  const googlePhotoURL = profile?.photoURL || user?.photoURL || null;
  const previewPhotoURL: string | null =
    photoDraft.action === "keep"
      ? effectivePhotoURL
      : photoDraft.action === "google"
        ? googlePhotoURL
        : photoDraft.action === "initials"
          ? null
          : photoDraft.customPhotoURL;

  const trimmedUsername = sanitizeUsernameInput(currentUsername);
  const savedUsernameLower = (publicProfile.username ?? "").toLowerCase();
  const localUsernameValidation = useMemo(
    () => validateUsername(trimmedUsername),
    [trimmedUsername],
  );
  const needsRemoteUsernameCheck = Boolean(
    user &&
      trimmedUsername &&
      localUsernameValidation.valid &&
      trimmedUsername !== savedUsernameLower,
  );

  // Live debounced @username availability check (async-only state updates)
  useEffect(() => {
    if (!user || !needsRemoteUsernameCheck) return;
    let active = true;

    const timer = setTimeout(() => {
      void user
        .getIdToken()
        .then((token) =>
          fetch(
            `/api/profile/check-username?username=${encodeURIComponent(trimmedUsername)}`,
            { headers: { Authorization: `Bearer ${token}` } },
          ),
        )
        .then(
          (res) =>
            res.json() as Promise<{ available?: boolean; reason?: string }>,
        )
        .then((data) => {
          if (!active) return;
          setRemoteUsernameCheck({
            handle: trimmedUsername,
            available: Boolean(data.available),
            message:
              data.reason ||
              (data.available
                ? `@${trimmedUsername} is available!`
                : `@${trimmedUsername} is already taken.`),
          });
        })
        .catch(() => {
          if (!active) return;
          setRemoteUsernameCheck({
            handle: trimmedUsername,
            available: null,
            message: "",
          });
        });
    }, 360);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [needsRemoteUsernameCheck, trimmedUsername, user]);

  const usernameStatus = useMemo(() => {
    if (!user || !trimmedUsername) {
      return { checking: false, available: null as boolean | null, message: "" };
    }
    if (!localUsernameValidation.valid) {
      return {
        checking: false,
        available: false as boolean | null,
        message: localUsernameValidation.error ?? "Invalid username.",
      };
    }
    if (trimmedUsername === savedUsernameLower) {
      return {
        checking: false,
        available: true as boolean | null,
        message: `@${trimmedUsername} is your current username.`,
      };
    }
    if (remoteUsernameCheck && remoteUsernameCheck.handle === trimmedUsername) {
      return {
        checking: false,
        available: remoteUsernameCheck.available,
        message: remoteUsernameCheck.message,
      };
    }
    return {
      checking: true,
      available: null as boolean | null,
      message: "Checking availability...",
    };
  }, [
    localUsernameValidation,
    remoteUsernameCheck,
    savedUsernameLower,
    trimmedUsername,
    user,
  ]);

  const handlePhotoFileSelected = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      showToast("Please pick a JPG, PNG, or WebP image file.", "error");
      return;
    }
    if (file.size > 12 * 1024 * 1024) {
      showToast("Photo file must be smaller than 12 MB.", "error");
      return;
    }
    setIsCompressingPhoto(true);
    try {
      const compressed = await compressAvatarFile(file);
      setPhotoDraft({ action: "upload", customPhotoURL: compressed });
      showToast("Photo ready! Click Save Profile to publish it everywhere.", "info");
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Could not process photo.",
        "error",
      );
    } finally {
      setIsCompressingPhoto(false);
    }
  };

  const handleSaveProfile = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!user) return;

    const cleanHandle = sanitizeUsernameInput(currentUsername);
    const handleCheck = validateUsername(cleanHandle);
    if (!handleCheck.valid) {
      showToast(handleCheck.error || "Please enter a valid username.", "error");
      return;
    }
    if (usernameStatus.available === false) {
      showToast(
        usernameStatus.message || "That username is already taken.",
        "error",
      );
      return;
    }

    setIsSavingProfile(true);
    try {
      await updateAccountProfile({
        displayName: currentDisplayName,
        studyLevel: currentStudyLevel,
        username: cleanHandle,
        bio: currentBio,
        showOnLeaderboard: currentShowOnLeaderboard,
        photoAction: photoDraft.action,
        customPhotoURL: photoDraft.customPhotoURL,
      });
      setNameDraft(null);
      setUsernameDraft(null);
      setBioDraft(null);
      setLevelDraft(null);
      setLeaderboardOptInDraft(null);
      setPhotoDraft({ action: "keep", customPhotoURL: null });
      showToast("Profile, username & photo saved across AscentLab!", "success");
    } catch (err) {
      showToast(formatFirebaseAuthError(err), "error");
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleResendVerification = async () => {
    setIsResending(true);
    try {
      await resendVerificationEmail();
      showToast(
        "Verification email sent! Check your inbox and refresh once verified.",
        "success",
      );
    } catch (err) {
      showToast(formatFirebaseAuthError(err), "error");
    } finally {
      setIsResending(false);
    }
  };

  const handleExportJson = () => {
    const payload = {
      app: STUDIO_CONFIG.appName,
      exportedAt: new Date().toISOString(),
      accountMode: user ? "cloud" : "guest",
      profile: profile
        ? {
            displayName: profile.displayName,
            email: profile.email,
            studyLevel: profile.studyLevel,
            totalSessions: profile.totalSessions,
            averageClarityScore: profile.averageClarityScore,
            bestClarityScore: profile.bestClarityScore,
            streakDays: profile.streakDays,
            preferences: profile.preferences,
          }
        : { preferences },
      sessions,
      studyQueue,
    };

    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const stamp = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `ascentlab-backup-${stamp}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast("Downloaded your JSON data backup.", "success");
  };

  const handleSignOut = async () => {
    try {
      await logout();
      showToast("Signed out cleanly.", "info");
      router.push("/");
    } catch {
      showToast("Could not sign out. Please try again.", "error");
    }
  };

  return (
    <AppShell>
      <div className="mx-auto w-full max-w-3xl space-y-6">
        {/* Header */}
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#F8FAFC]">
            Account &amp; Settings
          </h1>
          <p className="mt-1 text-sm text-[#94A3B8]">
            Manage your student profile, default Studio preferences, and data
            backups.
          </p>
        </div>

        {/* Section 1: Account Profile */}
        <section
          aria-label="Account profile"
          className="rounded-2xl border border-white/[0.08] bg-[#130D20] p-5"
        >
          <h2 className="text-sm font-semibold tracking-tight text-[#F8FAFC]">
            Student Profile
          </h2>

          {isAuthLoading ? (
            <div className="mt-4 space-y-3">
              <Skeleton className="h-12 w-full rounded-xl" />
              <Skeleton className="h-10 w-full rounded-xl" />
            </div>
          ) : user ? (
            <div className="mt-4 space-y-5">
              {/* Live Identity & Photo Studio Card */}
              <div
                className={`rounded-xl border bg-[#1a1229] p-4 ${
                  entitlements.isPro
                    ? "border-[#A855F7]/30"
                    : "border-white/[0.08]"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5">
                    <div className="relative shrink-0">
                      <UserAvatar
                        name={currentDisplayName}
                        email={user.email}
                        photoURL={previewPhotoURL}
                        size={64}
                      />
                      <button
                        type="button"
                        disabled={isCompressingPhoto}
                        aria-label="Upload custom profile photo"
                        title="Upload a custom photo"
                        onClick={() => photoInputRef.current?.click()}
                        className="absolute -right-1 -bottom-1 inline-flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-r from-[#7C3AED] to-[#D946EF] text-white shadow-md ring-2 ring-[#1a1229] transition-transform hover:scale-105 disabled:opacity-50"
                      >
                        {isCompressingPhoto ? (
                          <Loader2
                            className="h-3.5 w-3.5 animate-spin"
                            aria-hidden="true"
                          />
                        ) : (
                          <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                      </button>
                      <input
                        ref={photoInputRef}
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={(e) => void handlePhotoFileSelected(e)}
                        className="hidden"
                      />
                    </div>

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-base font-bold tracking-tight text-[#F8FAFC]">
                          {currentDisplayName || "Student"}
                        </p>
                        {entitlements.isPro && (
                          <span className="inline-flex items-center gap-1 rounded-md border border-[#A855F7]/45 bg-gradient-to-r from-[#7C3AED]/30 to-[#A855F7]/30 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#F5D0FE]">
                            <Crown
                              className="h-2.5 w-2.5 text-[#C4B5FD]"
                              aria-hidden="true"
                            />
                            <span>
                              PRO
                              {entitlements.planType
                                ? ` · ${entitlements.planType}`
                                : ""}
                            </span>
                          </span>
                        )}
                        {profile?.isVIP && (
                          <span className="inline-flex items-center rounded-md border border-fuchsia-400/35 bg-fuchsia-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-[#F5D0FE]">
                            VIP
                          </span>
                        )}
                        {publicProfile.customTitle && (
                          <CustomTitleBadge
                            title={publicProfile.customTitle}
                            size="sm"
                          />
                        )}
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-[#94A3B8]">
                        {sanitizeUsernameInput(currentUsername) ? (
                          <span className="font-mono font-semibold text-[#C4B5FD]">
                            @{sanitizeUsernameInput(currentUsername)}
                          </span>
                        ) : (
                          <span className="italic text-[#64748B]">
                            No @username set yet
                          </span>
                        )}
                        <span>•</span>
                        <span className="truncate">{user.email}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {user.emailVerified ? (
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-300">
                        <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                        Verified Email
                      </span>
                    ) : (
                      <>
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/30 bg-amber-400/10 px-2.5 py-1 text-[11px] font-semibold text-amber-300">
                          <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                          Email Unverified
                        </span>
                        <button
                          type="button"
                          disabled={isResending}
                          onClick={() => void handleResendVerification()}
                          className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-white/[0.08] bg-[#130D20] px-2.5 py-1 text-xs font-medium text-[#C4B5FD] transition-colors hover:border-purple-400/25 hover:text-white disabled:opacity-50"
                        >
                          {isResending ? (
                            <Loader2
                              className="h-3.5 w-3.5 animate-spin"
                              aria-hidden="true"
                            />
                          ) : (
                            <MailCheck className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                          <span>Resend verification</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {/* Photo Actions & Curated Studio Avatar Presets */}
                <div className="mt-4 border-t border-white/[0.06] pt-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#F8FAFC]">
                      Profile Photo &amp; Studio Avatars
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        disabled={isCompressingPhoto}
                        onClick={() => photoInputRef.current?.click()}
                        className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-purple-400/35 bg-[#130D20] px-2.5 py-1 text-xs font-medium text-[#C4B5FD] transition-colors hover:border-[#D946EF]/60 hover:text-white disabled:opacity-50"
                      >
                        <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Upload Photo</span>
                      </button>
                      {googlePhotoURL && (
                        <button
                          type="button"
                          onClick={() =>
                            setPhotoDraft({
                              action: "google",
                              customPhotoURL: null,
                            })
                          }
                          className={`inline-flex min-h-8 items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                            photoDraft.action === "google"
                              ? "border-[#7C3AED] bg-[#1B1530] text-white"
                              : "border-white/[0.08] bg-[#130D20] text-[#94A3B8] hover:text-white"
                          }`}
                        >
                          <RotateCcw className="h-3 w-3" aria-hidden="true" />
                          <span>Google Photo</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          setPhotoDraft({
                            action: "initials",
                            customPhotoURL: "none",
                          })
                        }
                        className={`inline-flex min-h-8 items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                          photoDraft.action === "initials" ||
                          (photoDraft.action === "keep" &&
                            publicProfile.customPhotoURL === "none")
                            ? "border-[#7C3AED] bg-[#1B1530] text-white"
                            : "border-white/[0.08] bg-[#130D20] text-[#94A3B8] hover:text-white"
                        }`}
                      >
                        <UserIcon className="h-3 w-3" aria-hidden="true" />
                        <span>Initials</span>
                      </button>
                    </div>
                  </div>

                  {/* 8 Curated Studio Avatar Presets */}
                  <div className="mt-3 grid grid-cols-4 gap-2 sm:grid-cols-8">
                    {STUDIO_AVATAR_PRESETS.map((preset) => {
                      const presetVal = `preset:${preset.id}`;
                      const isSelected = previewPhotoURL === presetVal;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          title={preset.label}
                          aria-label={`Select ${preset.label} avatar`}
                          aria-pressed={isSelected}
                          onClick={() =>
                            setPhotoDraft({
                              action: "preset",
                              customPhotoURL: presetVal,
                            })
                          }
                          className={`group relative flex flex-col items-center gap-1 rounded-xl border p-1.5 transition-all ${
                            isSelected
                              ? "border-[#7C3AED] bg-[#1B1530] ring-2 ring-[#7C3AED]/30"
                              : "border-white/[0.08] bg-[#130D20]/60 hover:border-purple-400/35"
                          }`}
                        >
                          <span
                            aria-hidden="true"
                            style={{ background: preset.gradient }}
                            className="preserve-dark flex h-9 w-9 items-center justify-center rounded-full text-base shadow-sm"
                          >
                            {preset.emoji}
                          </span>
                          <span className="w-full truncate text-center text-[9px] font-medium text-[#94A3B8]">
                            {preset.label.split(" ")[0]}
                          </span>
                          {isSelected && (
                            <span className="absolute top-1 right-1 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-[#7C3AED] text-white">
                              <Check className="h-2.5 w-2.5" aria-hidden="true" />
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                  <p className="mt-2 text-[11px] text-[#94A3B8]">
                    Upload any square or portrait image (auto-cropped &amp; optimized) or pick an AscentLab Studio avatar — appears in your sidebar and on the Summit Leaderboard.
                  </p>
                </div>
              </div>

              {/* Editable Display Name, @Username, Study Level, Bio & Leaderboard Privacy */}
              <form
                onSubmit={(e) => void handleSaveProfile(e)}
                className="space-y-4"
              >
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="settings-display-name"
                      className="mb-1.5 block text-xs font-medium text-[#F8FAFC]"
                    >
                      Display Name
                    </label>
                    <input
                      id="settings-display-name"
                      type="text"
                      required
                      maxLength={60}
                      value={currentDisplayName}
                      onChange={(e) => setNameDraft(e.target.value)}
                      className="min-h-10 w-full rounded-xl border border-white/[0.08] bg-[#1a1229] px-3.5 py-2 text-sm text-[#F8FAFC] transition-colors hover:border-purple-400/25 focus:border-[#7C3AED] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="settings-username"
                      className="mb-1.5 flex items-center justify-between text-xs font-medium text-[#F8FAFC]"
                    >
                      <span>Unique Username</span>
                      <span className="font-mono text-[10px] font-normal text-[#94A3B8]">
                        3–20 chars · a–z, 0–9, _
                      </span>
                    </label>
                    <div className="relative">
                      <AtSign
                        className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#94A3B8]"
                        aria-hidden="true"
                      />
                      <input
                        id="settings-username"
                        type="text"
                        maxLength={20}
                        value={currentUsername}
                        onChange={(e) =>
                          setUsernameDraft(sanitizeUsernameInput(e.target.value))
                        }
                        placeholder="e.g. finn_physics"
                        className="min-h-10 w-full rounded-xl border border-white/[0.08] bg-[#1a1229] py-2 pr-9 pl-9 font-mono text-sm text-[#F8FAFC] placeholder:font-sans placeholder:text-[#64748B] transition-colors hover:border-purple-400/25 focus:border-[#7C3AED] focus:outline-none"
                      />
                      <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2">
                        {usernameStatus.checking ? (
                          <Loader2
                            className="h-4 w-4 animate-spin text-[#94A3B8]"
                            aria-hidden="true"
                          />
                        ) : usernameStatus.available === true ? (
                          <CheckCircle2
                            className="h-4 w-4 text-emerald-400"
                            aria-hidden="true"
                          />
                        ) : usernameStatus.available === false ? (
                          <XCircle
                            className="h-4 w-4 text-rose-400"
                            aria-hidden="true"
                          />
                        ) : null}
                      </span>
                    </div>
                    {usernameStatus.message && (
                      <p
                        className={`mt-1 text-[11px] font-medium ${
                          usernameStatus.available === true
                            ? "text-emerald-300"
                            : usernameStatus.available === false
                              ? "text-rose-300"
                              : "text-[#94A3B8]"
                        }`}
                      >
                        {usernameStatus.message}
                      </p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="settings-study-level"
                      className="mb-1.5 block text-xs font-medium text-[#F8FAFC]"
                    >
                      Grade / Study Level
                    </label>
                    <select
                      id="settings-study-level"
                      value={currentStudyLevel}
                      onChange={(e) =>
                        setLevelDraft(e.target.value as StudyLevel)
                      }
                      className="min-h-10 w-full rounded-xl border border-white/[0.08] bg-[#1a1229] px-3 py-2 text-sm text-[#F8FAFC] transition-colors hover:border-purple-400/25 focus:border-[#7C3AED] focus:outline-none"
                    >
                      {STUDY_LEVELS.map((lvl) => (
                        <option key={lvl} value={lvl} className="bg-[#130D20]">
                          {lvl}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="settings-bio"
                      className="mb-1.5 flex items-center justify-between text-xs font-medium text-[#F8FAFC]"
                    >
                      <span>Study Bio / Goal</span>
                      <span className="font-mono text-[10px] font-normal text-[#94A3B8]">
                        {currentBio.length}/140
                      </span>
                    </label>
                    <input
                      id="settings-bio"
                      type="text"
                      maxLength={140}
                      value={currentBio}
                      onChange={(e) => setBioDraft(e.target.value)}
                      placeholder="e.g., Mastering IB Physics & Calculus"
                      className="min-h-10 w-full rounded-xl border border-white/[0.08] bg-[#1a1229] px-3.5 py-2 text-sm text-[#F8FAFC] placeholder:text-[#64748B] transition-colors hover:border-purple-400/25 focus:border-[#7C3AED] focus:outline-none"
                    />
                  </div>
                </div>

                {/* Leaderboard Visibility Switch */}
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-[#1a1229] px-3.5 py-3">
                  <div className="flex items-center gap-2.5">
                    <Trophy
                      className="h-4 w-4 shrink-0 text-[#C4B5FD]"
                      aria-hidden="true"
                    />
                    <div>
                      <p className="text-xs font-semibold text-[#F8FAFC]">
                        Appear on the Summit Leaderboard
                      </p>
                      <p className="text-[11px] text-[#94A3B8]">
                        Shows your name, @username, avatar, clarity stats &amp; mountain rank publicly (your email is never shown).
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <Link
                      href="/leaderboard"
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#C4B5FD] hover:underline"
                    >
                      <Sparkles className="h-3 w-3" aria-hidden="true" />
                      <span>View Summit</span>
                    </Link>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={currentShowOnLeaderboard}
                      aria-label="Appear on the public leaderboard"
                      onClick={() =>
                        setLeaderboardOptInDraft(!currentShowOnLeaderboard)
                      }
                      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors ${
                        currentShowOnLeaderboard
                          ? "border-[#7C3AED] bg-[#7C3AED]"
                          : "border-white/[0.12] bg-[#130D20]"
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`inline-block h-4 w-4 rounded-full bg-white transition-transform ${
                          currentShowOnLeaderboard
                            ? "translate-x-5"
                            : "translate-x-1"
                        }`}
                      />
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3">
                  {photoDraft.action !== "keep" ? (
                    <span className="text-xs font-medium text-[#C4B5FD]">
                      Unsaved photo preview active — click Save Profile to publish.
                    </span>
                  ) : (
                    <span />
                  )}
                  <button
                    type="submit"
                    disabled={
                      isSavingProfile ||
                      usernameStatus.checking ||
                      usernameStatus.available === false
                    }
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#D946EF] px-4 py-2 text-xs font-semibold text-white transition-all hover:brightness-110 disabled:opacity-50"
                  >
                    {isSavingProfile ? (
                      <Loader2
                        className="h-3.5 w-3.5 animate-spin"
                        aria-hidden="true"
                      />
                    ) : (
                      <Save className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>Save Profile</span>
                  </button>
                </div>
              </form>
            </div>
          ) : (
            <div className="mt-4 flex flex-col items-start justify-between gap-3 rounded-xl border border-white/[0.08] bg-[#1a1229] p-4 sm:flex-row sm:items-center">
              <div>
                <p className="text-sm font-semibold text-[#F8FAFC]">
                  Currently browsing in Guest Mode
                </p>
                <p className="mt-0.5 text-xs text-[#94A3B8]">
                  Sign in or create a free account to sync your profile,
                  preferences, and history across devices.
                </p>
              </div>
              <Link
                href="/auth?next=/settings"
                className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#D946EF] px-4 py-2 text-xs font-semibold text-white transition-all hover:brightness-110"
              >
                <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Sign In / Create Account</span>
              </Link>
            </div>
          )}
        </section>

        {/* Section 1.5: AscentLab Pro Plan & Billing History */}
        <section
          aria-label="Subscription and billing"
          className="rounded-2xl border border-white/[0.08] bg-[#130D20] p-5"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-semibold tracking-tight text-[#F8FAFC]">
                  Plan &amp; Billing
                </h2>
                <ProBadge
                  locked={!entitlements.isPro}
                  label={entitlements.isPro ? "AscentLab Pro" : "Free Plan"}
                />
              </div>
              <p className="mt-1 text-xs text-[#94A3B8]">
                {entitlements.isPro
                  ? entitlements.isAdminOverride &&
                    !entitlements.hasActiveSubscription
                    ? "Full AscentLab Pro access enabled via Owner / Admin role override."
                    : entitlements.planType === "lifetime"
                      ? "Lifetime AscentLab Pro pass — never expires."
                      : entitlements.planExpiresAt
                        ? `Active ${entitlements.planType ?? "Pro"} subscription through ${new Date(entitlements.planExpiresAt).toLocaleDateString()}.`
                        : "Active AscentLab Pro subscription."
                  : `Free tier: ${entitlements.dailySessionsUsed}/${entitlements.dailySessionLimit} sessions used today · 5-min timer · 5 queue slots.`}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {entitlements.isPro && (
                <span className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-sky-400/25 bg-sky-500/10 px-3 py-1.5 text-xs font-medium text-sky-200">
                  <Snowflake className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{entitlements.streakFreezesLeft} Streak Freezes</span>
                </span>
              )}
              {!entitlements.isPro ? (
                <button
                  type="button"
                  onClick={() => openUpgradeModal()}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#D946EF] px-3.5 py-1.5 text-xs font-semibold text-white transition-all hover:brightness-110"
                >
                  <Crown className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Upgrade to AscentLab Pro</span>
                </button>
              ) : (
                <Link
                  href="/pricing"
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-white/[0.08] bg-[#1a1229] px-3.5 py-1.5 text-xs font-medium text-[#CBD5E1] transition-colors hover:border-purple-400/30 hover:text-white"
                >
                  <span>View Plans</span>
                </Link>
              )}
            </div>
          </div>

          {user && payments.length > 0 && (
            <div className="mt-4 border-t border-white/[0.06] pt-4">
              <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-[#CBD5E1]">
                <Receipt className="h-3.5 w-3.5 text-[#C4B5FD]" aria-hidden="true" />
                <span>Recent Payments</span>
              </p>
              <div className="space-y-1.5">
                {payments.slice(0, 6).map((p) => (
                  <div
                    key={p.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.06] bg-[#1a1229]/70 px-3 py-2 text-xs"
                  >
                    <div className="flex items-center gap-2">
                      <span className="font-semibold capitalize text-white">
                        {p.planType}
                      </span>
                      <span className="rounded bg-white/[0.06] px-1.5 py-0.5 text-[10px] uppercase text-[#C4B5FD]">
                        {p.provider}
                      </span>
                      <span className="text-[#94A3B8]">
                        {new Date(p.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-semibold text-white">
                        {p.currency === "UZS"
                          ? `${p.amount.toLocaleString("en-US")} UZS`
                          : `$${p.amount}`}
                      </span>
                      <span
                        className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold uppercase ${
                          p.status === "paid"
                            ? "bg-emerald-500/15 text-emerald-300"
                            : p.status === "pending"
                              ? "bg-amber-500/15 text-amber-300"
                              : "bg-rose-500/15 text-rose-300"
                        }`}
                      >
                        {p.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Section 2: Default Studio Preferences */}
        <section
          aria-label="Default studio preferences"
          className="rounded-2xl border border-white/[0.08] bg-[#130D20] p-5"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold tracking-tight text-[#F8FAFC]">
                Default Studio Preferences
              </h2>
              <p className="mt-0.5 text-xs text-[#94A3B8]">
                {user
                  ? "Automatically synced to Cloud Firestore across your devices."
                  : "Saved locally in this browser until you sign in."}
              </p>
            </div>
            <CheckCircle2
              className="h-4 w-4 shrink-0 text-emerald-400"
              aria-hidden="true"
            />
          </div>

          <div className="mt-4 divide-y divide-white/[0.06]">
            {/* Default AI Persona */}
            <div className="flex flex-col justify-between gap-3 py-3.5 sm:flex-row sm:items-center">
              <div>
                <p className="text-sm font-medium text-[#F8FAFC]">
                  Default AI Persona
                </p>
                <p className="text-xs text-[#94A3B8]">
                  Who listens first when you start a new session
                </p>
              </div>
              <div
                role="group"
                aria-label="Default AI persona"
                className="flex flex-wrap items-center gap-1 rounded-xl border border-white/[0.08] bg-[#0D0916] p-1"
              >
                {(
                  [
                    "fifth_grader",
                    "examiner",
                    "strict_grader",
                    "professor",
                    "debater",
                  ] as PersonaId[]
                ).map((id) => {
                  const locked = !entitlements.canUsePersona(id);
                  const active = preferences.defaultPersona === id && !locked;
                  return (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        if (locked) {
                          openUpgradeModal({
                            featureName: PERSONA_META[id].name,
                            reason: `${PERSONA_META[id].name} is an AscentLab Pro persona. Upgrade to set any examiner as your default listener.`,
                          });
                          return;
                        }
                        void updatePreferences({ defaultPersona: id });
                      }}
                      className={`inline-flex min-h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition-colors ${
                        active
                          ? "bg-[#1a1229] text-[#F8FAFC]"
                          : "text-[#94A3B8] hover:text-[#F8FAFC]"
                      }`}
                    >
                      <span>{PERSONA_META[id].shortName}</span>
                      {locked && <ProBadge locked />}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Voice Speed */}
            <div className="flex flex-col justify-between gap-3 py-3.5 sm:flex-row sm:items-center">
              <div>
                <p className="text-sm font-medium text-[#F8FAFC]">
                  AI Voice Playback Speed
                </p>
                <p className="text-xs text-[#94A3B8]">
                  Controls how quickly your AI listener speaks follow-ups
                </p>
              </div>
              <div
                role="group"
                aria-label="AI voice playback speed"
                className="flex items-center gap-1 rounded-xl border border-white/[0.08] bg-[#0D0916] p-1"
              >
                {([1, 1.15] as const).map((rate) => (
                  <button
                    key={rate}
                    type="button"
                    aria-pressed={preferences.voiceSpeed === rate}
                    onClick={() => void updatePreferences({ voiceSpeed: rate })}
                    className={`min-h-8 rounded-lg px-3 font-mono text-xs font-medium transition-colors ${
                      preferences.voiceSpeed === rate
                        ? "bg-[#1a1229] text-[#F8FAFC]"
                        : "text-[#94A3B8] hover:text-[#F8FAFC]"
                    }`}
                  >
                    {rate}x
                  </button>
                ))}
              </div>
            </div>

            {/* Boolean Preference Switches */}
            {[
              {
                key: "autoRespond" as const,
                title: "Auto-Respond on Pause",
                desc: "Automatically submit your explanation after a 2.5s pause (6+ words)",
                checked: preferences.autoRespond,
              },
              {
                key: "showDotGrid" as const,
                title: "Whiteboard Dot Grid",
                desc: "Show subtle alignment dots on the drawing canvas by default",
                checked: preferences.showDotGrid,
              },
              {
                key: "muted" as const,
                title: "Mute AI Voice Output",
                desc: "Read AI replies silently in the transcript without speech synthesis",
                checked: preferences.muted,
              },
            ].map((toggle) => (
              <div
                key={toggle.key}
                className="flex items-center justify-between gap-4 py-3.5"
              >
                <div>
                  <p className="text-sm font-medium text-[#F8FAFC]">
                    {toggle.title}
                  </p>
                  <p className="text-xs text-[#94A3B8]">{toggle.desc}</p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={toggle.checked}
                  aria-label={toggle.title}
                  onClick={() =>
                    void updatePreferences({ [toggle.key]: !toggle.checked })
                  }
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors ${
                    toggle.checked
                      ? "border-[#7C3AED] bg-[#7C3AED]"
                      : "border-white/[0.12] bg-[#1a1229]"
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`inline-block h-4 w-4 rounded-full bg-white transition-transform ${
                      toggle.checked ? "translate-x-5" : "translate-x-1"
                    }`}
                  />
                </button>
              </div>
            ))}
          </div>
        </section>

        {/* Section 3: Data Export & Sign Out */}
        <section
          aria-label="Data export and sign out"
          className="rounded-2xl border border-white/[0.08] bg-[#130D20] p-5"
        >
          <h2 className="text-sm font-semibold tracking-tight text-[#F8FAFC]">
            Data &amp; Session
          </h2>
          <p className="mt-0.5 text-xs text-[#94A3B8]">
            Export a full JSON backup of your profile, Clarity Score reports,
            transcripts, and Study Queue anytime.
          </p>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleExportJson}
              className="inline-flex min-h-9 items-center gap-2 rounded-xl border border-white/[0.08] bg-[#1a1229] px-4 py-2 text-xs font-semibold text-[#F8FAFC] transition-colors hover:border-purple-400/25"
            >
              <Download className="h-3.5 w-3.5 text-[#C4B5FD]" aria-hidden="true" />
              <span>Export My Data (JSON)</span>
            </button>

            {user && (
              <button
                type="button"
                onClick={() => void handleSignOut()}
                className="inline-flex min-h-9 items-center gap-2 rounded-xl border border-rose-500/25 bg-rose-500/10 px-4 py-2 text-xs font-semibold text-rose-300 transition-colors hover:bg-rose-500/20"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Sign Out</span>
              </button>
            )}
          </div>
        </section>
      </div>
    </AppShell>
  );
}
