"use client";

import { useState } from "react";
import {
  ArrowRight,
  Check,
  Cloud,
  History,
  LogIn,
  LogOut,
  Sparkles,
} from "lucide-react";
import { STUDIO_CONFIG } from "@/config/studioConfig";
import { PERSONA_META, PRESET_TOPICS, type PersonaId } from "@/lib/types";
import { BrandMark } from "./BrandMark";
import { PersonaAvatar } from "./PersonaAvatar";

export interface HeaderUserSummary {
  uid: string;
  displayName: string | null;
  email: string | null;
}

interface HeroLaunchViewProps {
  topicInput: string;
  onTopicInputChange: (value: string) => void;
  persona: PersonaId;
  onSelectPersona: (persona: PersonaId) => void;
  onLaunchTopic: (topic: string) => void;
  historyCount: number;
  isHistoryOpen: boolean;
  onOpenHistory: () => void;
  user: HeaderUserSummary | null;
  isAuthLoading: boolean;
  onOpenAuth: () => void;
  onSignOut: () => void;
}

function getUserInitials(user: HeaderUserSummary): string {
  const source = user.displayName || user.email || "S";
  const parts = source.trim().split(/[\s@._-]+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export function HeroLaunchView({
  topicInput,
  onTopicInputChange,
  persona,
  onSelectPersona,
  onLaunchTopic,
  historyCount,
  isHistoryOpen,
  onOpenHistory,
  user,
  isAuthLoading,
  onOpenAuth,
  onSignOut,
}: HeroLaunchViewProps) {
  const [bannerFailed, setBannerFailed] = useState(false);

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!topicInput.trim()) return;
    onLaunchTopic(topicInput);
  };

  return (
    <div
      className="flex min-h-dvh flex-col text-white"
      style={{
        backgroundColor: "#0D0A14",
        backgroundImage:
          "radial-gradient(640px circle at 22% 58%, rgba(124, 58, 237, 0.11), transparent 62%), radial-gradient(560px circle at 78% 66%, rgba(217, 70, 239, 0.08), transparent 60%)",
      }}
    >
      {/* Google Travel–Inspired Panoramic Hero Header */}
      <header className="relative w-full overflow-hidden">
        {/* Panoramic Banner Container */}
        <div className="relative h-[265px] w-full sm:h-[300px] lg:h-[320px]">
          {bannerFailed ? (
            <div
              aria-hidden="true"
              className="h-full w-full bg-gradient-to-b from-[#2A114B] via-[#170C29] to-[#0D0A14]"
            />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={STUDIO_CONFIG.assets.heroBannerPath}
              alt=""
              aria-hidden="true"
              onError={() => setBannerFailed(true)}
              className="h-full w-full object-cover object-center"
            />
          )}

          {/* Subtle top vignette for transparent nav readability */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-[#0D0A14]/75 via-[#0D0A14]/30 to-transparent"
          />

          {/* Seamless bottom fade melting illustration invisibly into #0D0A14 */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                "linear-gradient(to bottom, rgba(13,10,20,0.22) 0%, rgba(13,10,20,0.32) 45%, rgba(13,10,20,0.78) 80%, #0D0A14 100%)",
            }}
          />

          {/* Top Transparent Navigation Bar */}
          <nav
            aria-label="Primary"
            className="absolute inset-x-0 top-0 z-20 mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-4 sm:px-6"
          >
            <div className="flex items-center gap-2.5">
              <BrandMark size={32} />
              <span className="text-sm font-bold tracking-tight text-white">
                {STUDIO_CONFIG.appName}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-controls="history-drawer"
                aria-expanded={isHistoryOpen}
                onClick={onOpenHistory}
                className="ascent-glass inline-flex min-h-9 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium text-[#E9D5FF] transition-all duration-300 hover:border-[#D946EF]/55 hover:text-white"
              >
                <History className="h-3.5 w-3.5 text-[#C4B5FD]" aria-hidden="true" />
                <span>History</span>
                {historyCount > 0 && (
                  <span className="rounded-full bg-[#7C3AED]/40 px-1.5 py-0.5 text-[10px] font-bold text-white">
                    {historyCount}
                  </span>
                )}
              </button>

              {user ? (
                <div className="ascent-glass flex items-center gap-1.5 rounded-full py-1 pr-1.5 pl-2">
                  <span
                    aria-hidden="true"
                    className="flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-br from-[#7C3AED] to-[#D946EF] text-[10px] font-bold text-white"
                  >
                    {getUserInitials(user)}
                  </span>
                  <span className="hidden max-w-[115px] truncate text-xs font-medium text-white sm:inline">
                    {user.displayName || user.email?.split("@")[0] || "Student"}
                  </span>
                  <span className="hidden items-center gap-1 rounded-full bg-[#7C3AED]/30 px-2 py-0.5 text-[10px] font-semibold text-[#C4B5FD] md:inline-flex">
                    <Cloud className="h-2.5 w-2.5 text-[#D946EF]" aria-hidden="true" />
                    Synced
                  </span>
                  <button
                    type="button"
                    aria-label="Sign out"
                    title="Sign out"
                    onClick={onSignOut}
                    className="inline-flex min-h-7 min-w-7 items-center justify-center rounded-full text-[#C4B5FD] transition-colors hover:bg-white/10 hover:text-white"
                  >
                    <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={isAuthLoading}
                  onClick={onOpenAuth}
                  className="ascent-glass inline-flex min-h-9 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold text-[#F5D0FE] transition-all duration-300 hover:border-[#D946EF] hover:bg-[#5F0099]/40 hover:text-white disabled:opacity-50"
                >
                  <LogIn className="h-3.5 w-3.5 text-[#D946EF]" aria-hidden="true" />
                  <span className="hidden sm:inline">
                    Sign In to Sync Across Devices
                  </span>
                  <span className="sm:hidden">Sign In</span>
                </button>
              )}
            </div>
          </nav>

          {/* Centered Minimal Title Overlay in the dark lower foreground valley */}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex flex-col items-center px-4 pb-12 text-center sm:pb-14">
            <h1 className="text-4xl font-extrabold tracking-tight text-white drop-shadow-[0_6px_28px_rgba(13,10,20,0.95)] sm:text-5xl">
              {STUDIO_CONFIG.appName}
            </h1>
            <p className="mt-2 max-w-md text-sm font-medium text-[#C4B5FD] drop-shadow-[0_2px_12px_rgba(13,10,20,0.95)] sm:text-base">
              {STUDIO_CONFIG.appTagline}
            </p>
          </div>
        </div>
      </header>

      {/* Main Content: Floating Frosted-Glass Launch Bar overlapping hero bottom edge */}
      <main className="relative z-20 mx-auto -mt-8 flex w-full max-w-[820px] flex-1 flex-col px-4 pb-14 sm:-mt-10 sm:px-6">
        <section
          aria-label="Start a teaching session"
          className="ascent-glass-strong relative rounded-3xl p-5 shadow-[0_28px_90px_rgba(0,0,0,0.65),0_0_50px_rgba(124,58,237,0.12)] transition-all duration-300 sm:p-7"
        >
          {/* Step 1: Topic Input + Glowing Start Button */}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="hero-topic-input"
                className="mb-2 block text-xs font-semibold uppercase tracking-wider text-[#C4B5FD]"
              >
                Step 1 • Choose a concept to teach
              </label>
              <div className="flex flex-col gap-2.5 sm:flex-row">
                <input
                  id="hero-topic-input"
                  type="text"
                  value={topicInput}
                  onChange={(e) => onTopicInputChange(e.target.value)}
                  placeholder="What concept will you teach today?"
                  className="min-h-12 flex-1 rounded-2xl border border-[#C084FC]/20 bg-[#0D0A14]/85 px-4 py-3 text-base text-white placeholder:text-[#9CA3AF] transition-all duration-300 focus:border-[#D946EF] focus:shadow-[0_0_24px_rgba(217,70,239,0.22)] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={!topicInput.trim()}
                  className="inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#5F0099] via-[#7C3AED] to-[#D946EF] px-6 py-3 text-sm font-bold text-white shadow-[0_0_28px_rgba(124,58,237,0.45)] transition-all duration-300 hover:brightness-110 hover:shadow-[0_0_34px_rgba(217,70,239,0.55)] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <span>Start Session</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Quick-Start Preset Topic Pills */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-0.5 inline-flex items-center gap-1 text-xs font-medium text-[#9CA3AF]">
                <Sparkles className="h-3.5 w-3.5 text-[#D946EF]" aria-hidden="true" />
                Quick start:
              </span>
              {PRESET_TOPICS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => onLaunchTopic(preset)}
                  className="rounded-full border border-[#C084FC]/20 bg-[#161124]/65 px-3 py-1.5 text-xs font-medium text-[#C4B5FD] transition-all duration-300 hover:border-[#D946EF] hover:bg-[#D946EF]/15 hover:text-white hover:shadow-[0_0_18px_rgba(217,70,239,0.3)]"
                >
                  {preset}
                </button>
              ))}
            </div>
          </form>

          {/* Subtle Divider */}
          <div className="my-6 h-px w-full bg-gradient-to-r from-transparent via-[#414361]/80 to-transparent" />

          {/* Two Sleek Side-by-Side AI Persona Preview Cards */}
          <div>
            <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-[#C4B5FD]">
              Choose who you&apos;ll teach
            </p>
            <div
              role="group"
              aria-label="Choose AI listener persona"
              className="grid grid-cols-1 gap-3 sm:grid-cols-2"
            >
              {(["fifth_grader", "examiner"] as PersonaId[]).map((id) => {
                const meta = PERSONA_META[id];
                const selected = persona === id;
                return (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => onSelectPersona(id)}
                    className={`group relative flex items-start gap-3.5 rounded-2xl border p-4 text-left transition-all duration-300 ${
                      selected
                        ? "border-[#D946EF]/75 bg-[#261845]/80 shadow-[0_0_28px_rgba(217,70,239,0.2)]"
                        : "border-[#C084FC]/16 bg-[#0D0A14]/55 hover:border-[#7C3AED]/60 hover:bg-[#1E1633]/75"
                    }`}
                  >
                    <PersonaAvatar persona={id} size={56} />

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-sm font-bold text-white">
                          {meta.name}
                        </span>
                        <span
                          aria-hidden="true"
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-all duration-300 ${
                            selected
                              ? "border-[#D946EF] bg-[#D946EF] text-white"
                              : "border-[#414361] bg-transparent text-transparent"
                          }`}
                        >
                          <Check className="h-3 w-3" />
                        </span>
                      </div>
                      <span className="mt-0.5 inline-block rounded-full bg-[#414361]/55 px-2 py-0.5 text-[10px] font-semibold text-[#C4B5FD]">
                        {meta.roleTag}
                      </span>
                      <p className="mt-2 text-xs leading-relaxed text-[#9CA3AF]">
                        {meta.description}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Minimalist 4-Step Feynman Journey Footer Cue */}
        <div className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-[#9CA3AF]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-[#D946EF]" />
            1. Choose Topic
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-[#7C3AED]" />
            2. Teach &amp; Sketch Live
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-[#A855F7]" />
            3. Spot Jargon &amp; Gaps
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-[#38BDF8]" />
            4. Simplify &amp; Beat Your Score
          </span>
        </div>
      </main>
    </div>
  );
}
