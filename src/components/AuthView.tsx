"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Cloud,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  Mic,
  PenTool,
  Sparkles,
  User as UserIcon,
} from "lucide-react";
import { STUDIO_CONFIG } from "@/config/studioConfig";
import { formatFirebaseAuthError, useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { STUDY_LEVELS, type StudyLevel } from "@/lib/types";
import {
  PageTransition,
  SMOOTH_EASE,
  SNAPPY_SPRING,
} from "@/components/motion/MotionPrimitives";
import { BrandMark } from "@/components/BrandMark";
import { Skeleton } from "@/components/Skeleton";

type AuthView = "signin" | "signup" | "reset";

function evaluatePasswordStrength(password: string): {
  label: "Weak" | "Fair" | "Strong";
  score: 1 | 2 | 3;
  barClass: string;
  textClass: string;
} {
  let points = 0;
  if (password.length >= 6) points += 1;
  if (password.length >= 10) points += 1;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) points += 1;
  if (/\d/.test(password)) points += 1;
  if (/[^A-Za-z0-9]/.test(password)) points += 1;

  if (points >= 4) {
    return {
      label: "Strong",
      score: 3,
      barClass: "bg-emerald-400",
      textClass: "text-emerald-400",
    };
  }
  if (points >= 2) {
    return {
      label: "Fair",
      score: 2,
      barClass: "bg-amber-400",
      textClass: "text-amber-300",
    };
  }
  return {
    label: "Weak",
    score: 1,
    barClass: "bg-rose-400",
    textClass: "text-rose-400",
  };
}

function sanitizeNextPath(raw: string | null): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//") || raw === "/auth") {
    return "/";
  }
  return raw;
}

function AuthPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = sanitizeNextPath(searchParams.get("next"));

  const {
    user,
    isConfigured,
    isAuthLoading,
    signInWithGoogle,
    signInWithEmail,
    signUpWithEmail,
    sendResetEmail,
  } = useAuth();
  const { showToast } = useToast();

  const [view, setView] = useState<AuthView>("signin");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [studyLevel, setStudyLevel] = useState<StudyLevel>(
    "High School / A-Level",
  );
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [resetSentTo, setResetSentTo] = useState<string | null>(null);
  const [bannerFailed, setBannerFailed] = useState(false);
  const prefersReduced = useReducedMotion();

  const strength = useMemo(
    () => evaluatePasswordStrength(password),
    [password],
  );

  // If already signed in, smoothly redirect back
  useEffect(() => {
    if (!isAuthLoading && user) {
      router.replace(nextPath);
    }
  }, [isAuthLoading, nextPath, router, user]);

  const handleGoogleSignIn = async () => {
    setErrorMessage(null);
    setIsSubmitting(true);
    try {
      await signInWithGoogle();
      showToast("Signed in with Google. Cloud sync active.", "success");
      router.replace(nextPath);
    } catch (err) {
      setErrorMessage(formatFirebaseAuthError(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleFormSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);

    if (view === "reset") {
      if (!email.trim()) {
        setErrorMessage("Enter your account email to receive a reset link.");
        return;
      }
      setIsSubmitting(true);
      try {
        await sendResetEmail(email);
        setResetSentTo(email.trim());
        showToast("Password reset link sent to your email.", "success");
      } catch (err) {
        setErrorMessage(formatFirebaseAuthError(err));
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    if (!email.trim() || !password) {
      setErrorMessage("Please enter both your email address and password.");
      return;
    }

    if (view === "signup") {
      if (!fullName.trim()) {
        setErrorMessage("Please enter your full name.");
        return;
      }
      if (password.length < 6) {
        setErrorMessage("Password must be at least 6 characters long.");
        return;
      }
    }

    setIsSubmitting(true);
    try {
      if (view === "signin") {
        await signInWithEmail(email, password);
        showToast("Welcome back to AscentLab.", "success");
      } else {
        await signUpWithEmail({
          fullName,
          email,
          password,
          studyLevel,
        });
        showToast(
          "Account created! Check your inbox to verify your email.",
          "success",
        );
      }
      router.replace(nextPath);
    } catch (err) {
      setErrorMessage(formatFirebaseAuthError(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  const featureHighlights = [
    {
      icon: Mic,
      title: "Voice-Active Recall",
      desc: "Explain concepts out loud with zero-echo AI interruptions that catch jargon instantly.",
    },
    {
      icon: PenTool,
      title: "Whiteboard Vision",
      desc: "Sketch diagrams while Gemini checks whether your visuals match your spoken intuition.",
    },
    {
      icon: Cloud,
      title: "Cloud Mastery Tracking",
      desc: "Sync streaks, clarity trends, saved sketches, and your exam queue on any device.",
    },
  ];

  return (
    <PageTransition className="grid min-h-dvh grid-cols-1 bg-[#0D0916] text-[#F8FAFC] lg:grid-cols-[minmax(0,46%)_minmax(0,54%)]">
      {/* Left Side (Desktop): Atmospheric Brand Showcase */}
      <section
        aria-label="AscentLab overview"
        className="preserve-dark relative hidden flex-col justify-between overflow-hidden border-r border-white/[0.08] bg-[#130D20] p-10 lg:flex"
      >
        {!bannerFailed && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={STUDIO_CONFIG.assets.heroBannerPath}
            alt=""
            aria-hidden="true"
            onError={() => setBannerFailed(true)}
            className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-40"
          />
        )}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "linear-gradient(180deg, rgba(10,8,18,0.72) 0%, rgba(17,14,27,0.86) 52%, rgba(10,8,18,0.98) 100%)",
          }}
        />

        {/* Top Brand Link */}
        <div className="relative z-10 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5">
            <BrandMark size={34} />
            <span className="text-base font-bold tracking-tight text-[#F8FAFC]">
              {STUDIO_CONFIG.appName}
            </span>
          </Link>
          <Link
            href={nextPath}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-[#1a1229]/80 px-3 py-1.5 text-xs font-medium text-[#94A3B8] transition-colors hover:border-purple-400/25 hover:text-[#F8FAFC]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to App</span>
          </Link>
        </div>

        {/* Center Headline + 3 Concise Feature Highlights */}
        <div className="relative z-10 my-auto max-w-md space-y-8 py-10">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.1] bg-[#1a1229]/80 px-3 py-1 text-[11px] font-medium text-[#C4B5FD]">
              <Sparkles className="h-3 w-3 text-[#D946EF]" aria-hidden="true" />
              Feynman Method Learning Platform
            </span>
            <h1 className="mt-4 text-3xl font-bold tracking-tight text-[#F8FAFC] xl:text-4xl">
              {STUDIO_CONFIG.appTagline}
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-[#94A3B8]">
              Turn passive textbook reading into genuine understanding. Speak
              your intuition, draw it on the canvas, and watch your clarity
              scores climb round by round.
            </p>
          </div>

          <ul className="space-y-4">
            {featureHighlights.map((item) => {
              const Icon = item.icon;
              return (
                <li
                  key={item.title}
                  className="flex items-start gap-3.5 rounded-xl border border-white/[0.08] bg-[#130D20]/75 p-3.5 backdrop-blur-md"
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/[0.08] bg-[#1a1229] text-[#C4B5FD]">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold tracking-tight text-[#F8FAFC]">
                      {item.title}
                    </p>
                    <p className="mt-0.5 text-xs leading-relaxed text-[#94A3B8]">
                      {item.desc}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>

        <p className="relative z-10 text-xs text-[#94A3B8]">
          100% Free Firebase Spark cloud sync • Your sessions stay private to
          your account.
        </p>
      </section>

      {/* Right Side: Centered Auth Card */}
      <main className="flex flex-col items-center justify-center px-4 py-10 sm:px-6">
        <div className="w-full max-w-md">
          {/* Mobile Brand Header */}
          <div className="mb-6 flex items-center justify-between lg:hidden">
            <Link href="/" className="flex items-center gap-2.5">
              <BrandMark size={30} />
              <span className="text-sm font-bold tracking-tight text-[#F8FAFC]">
                {STUDIO_CONFIG.appName}
              </span>
            </Link>
            <Link
              href={nextPath}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#94A3B8] hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Back</span>
            </Link>
          </div>

          <div className="rounded-2xl border border-white/[0.08] bg-[#130D20] p-6 sm:p-7">
            {isAuthLoading ? (
              <div className="space-y-4">
                <Skeleton className="h-6 w-44" />
                <Skeleton className="h-4 w-64" />
                <Skeleton className="h-11 w-full rounded-xl" />
                <Skeleton className="h-10 w-full rounded-xl" />
                <Skeleton className="h-10 w-full rounded-xl" />
              </div>
            ) : !isConfigured ? (
              <div className="space-y-4">
                <div className="flex items-center gap-2.5">
                  <BrandMark size={28} />
                  <h2 className="text-lg font-bold tracking-tight text-[#F8FAFC]">
                    Firebase Spark Setup Needed
                  </h2>
                </div>
                <p className="text-xs leading-relaxed text-[#94A3B8]">
                  To enable Google and Email/Password cloud accounts, paste your
                  6{" "}
                  <code className="rounded bg-[#1a1229] px-1.5 py-0.5 font-mono text-[11px] text-[#C4B5FD]">
                    NEXT_PUBLIC_FIREBASE_*
                  </code>{" "}
                  values into{" "}
                  <code className="rounded bg-[#1a1229] px-1.5 py-0.5 font-mono text-[11px] text-[#F8FAFC]">
                    .env.local
                  </code>{" "}
                  and restart the dev server.
                </p>
                <div className="rounded-xl border border-white/[0.08] bg-[#1a1229] p-3.5 text-xs text-[#94A3B8]">
                  Guest Mode is fully active right now — you can teach on the
                  whiteboard, use Gemini Voice &amp; Vision, and review local
                  replays immediately.
                </div>
                <Link
                  href={nextPath}
                  className="inline-flex min-h-10 w-full items-center justify-center rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#D946EF] px-4 py-2.5 text-sm font-semibold text-white transition-all hover:brightness-110"
                >
                  Continue in Guest Mode
                </Link>
              </div>
            ) : (
              <>
                {/* Segmented Tabs: Sign In | Create Account with sliding layoutId="auth-tab-bg" */}
                {view !== "reset" ? (
                  <div
                    role="tablist"
                    aria-label="Account mode"
                    className="mb-6 grid grid-cols-2 gap-1 rounded-xl border border-white/[0.08] bg-[#0D0916] p-1"
                  >
                    {(
                      [
                        { id: "signin" as const, label: "Sign In" },
                        { id: "signup" as const, label: "Create Account" },
                      ] as const
                    ).map((tab) => {
                      const active = view === tab.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          onClick={() => {
                            setView(tab.id);
                            setErrorMessage(null);
                          }}
                          className={`relative min-h-9 rounded-lg px-3 text-xs font-semibold transition-colors ${
                            active
                              ? "text-[#F8FAFC]"
                              : "text-[#94A3B8] hover:text-[#F8FAFC]"
                          }`}
                        >
                          {active && (
                            <motion.span
                              layoutId="auth-tab-bg"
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
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setView("signin");
                      setErrorMessage(null);
                      setResetSentTo(null);
                    }}
                    className="mb-4 inline-flex items-center gap-1.5 text-xs font-medium text-[#94A3B8] transition-colors hover:text-[#F8FAFC]"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Back to Sign In</span>
                  </button>
                )}

                <AnimatePresence mode="wait">
                  <motion.div
                    key={`heading-${view}`}
                    initial={prefersReduced ? false : { opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.18, ease: SMOOTH_EASE }}
                    className="mb-5"
                  >
                    <h2 className="text-xl font-bold tracking-tight text-[#F8FAFC]">
                      {view === "signin"
                        ? "Welcome back"
                        : view === "signup"
                          ? "Create your free account"
                          : "Reset your password"}
                    </h2>
                    <p className="mt-1 text-xs text-[#94A3B8]">
                      {view === "signin"
                        ? "Sign in to access your synced sessions, streaks, and study queue."
                        : view === "signup"
                          ? "Start syncing whiteboards, clarity scores, and exam topics across devices."
                          : "Enter your account email and we'll send a password reset link."}
                    </p>
                  </motion.div>
                </AnimatePresence>

                {/* Official-style Google Sign-In Button */}
                {view !== "reset" && (
                  <>
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => void handleGoogleSignIn()}
                      className="inline-flex min-h-11 w-full items-center justify-center gap-2.5 rounded-xl border border-white/[0.12] bg-[#F8FAFC] px-4 py-2.5 text-sm font-semibold text-[#0F172A] transition-colors hover:bg-white disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <svg
                        aria-hidden="true"
                        viewBox="0 0 24 24"
                        className="h-4 w-4 shrink-0"
                      >
                        <path
                          fill="#4285F4"
                          d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
                        />
                        <path
                          fill="#34A853"
                          d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24z"
                        />
                        <path
                          fill="#FBBC05"
                          d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 0 0 0 10.76l3.98-3.09z"
                        />
                        <path
                          fill="#EA4335"
                          d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
                        />
                      </svg>
                      <span>Continue with Google</span>
                    </button>

                    <div className="my-5 flex items-center gap-3 text-[11px] font-medium uppercase tracking-wider text-[#94A3B8]">
                      <span className="h-px flex-1 bg-white/[0.08]" />
                      <span>or with email</span>
                      <span className="h-px flex-1 bg-white/[0.08]" />
                    </div>
                  </>
                )}

                {/* Inline Error Alert */}
                {errorMessage && (
                  <div
                    role="alert"
                    className="mb-4 flex items-start gap-2 rounded-xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200"
                  >
                    <AlertCircle
                      className="mt-0.5 h-4 w-4 shrink-0 text-rose-400"
                      aria-hidden="true"
                    />
                    <span>{errorMessage}</span>
                  </div>
                )}

                {/* Reset Confirmation Banner */}
                {view === "reset" && resetSentTo && (
                  <div
                    role="status"
                    className="mb-4 flex items-start gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-200"
                  >
                    <CheckCircle2
                      className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400"
                      aria-hidden="true"
                    />
                    <span>
                      We sent a password reset link to{" "}
                      <strong>{resetSentTo}</strong>. Check your inbox and spam
                      folder.
                    </span>
                  </div>
                )}

                {/* Email Form with AnimatePresence crossfade */}
                <AnimatePresence mode="wait">
                  <motion.form
                    key={`form-${view}`}
                    initial={prefersReduced ? false : { opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.2, ease: SMOOTH_EASE }}
                    onSubmit={(e) => void handleFormSubmit(e)}
                    className="space-y-4"
                  >
                  {view === "signup" && (
                    <div>
                      <label
                        htmlFor="auth-fullname"
                        className="mb-1.5 block text-xs font-medium text-[#F8FAFC]"
                      >
                        Full Name
                      </label>
                      <div className="relative">
                        <UserIcon
                          className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#94A3B8]"
                          aria-hidden="true"
                        />
                        <input
                          id="auth-fullname"
                          type="text"
                          required
                          autoComplete="name"
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          placeholder="Maya Chen"
                          className="min-h-10 w-full rounded-xl border border-white/[0.08] bg-[#1a1229] py-2 pr-3 pl-10 text-sm text-[#F8FAFC] placeholder:text-[#94A3B8]/60 transition-colors hover:border-purple-400/25 focus:border-[#7C3AED] focus:outline-none"
                        />
                      </div>
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor="auth-email-input"
                      className="mb-1.5 block text-xs font-medium text-[#F8FAFC]"
                    >
                      Email Address
                    </label>
                    <div className="relative">
                      <Mail
                        className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#94A3B8]"
                        aria-hidden="true"
                      />
                      <input
                        id="auth-email-input"
                        type="email"
                        required
                        autoComplete="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@school.edu"
                        className="min-h-10 w-full rounded-xl border border-white/[0.08] bg-[#1a1229] py-2 pr-3 pl-10 text-sm text-[#F8FAFC] placeholder:text-[#94A3B8]/60 transition-colors hover:border-purple-400/25 focus:border-[#7C3AED] focus:outline-none"
                      />
                    </div>
                  </div>

                  {view !== "reset" && (
                    <div>
                      <div className="mb-1.5 flex items-center justify-between">
                        <label
                          htmlFor="auth-password-input"
                          className="block text-xs font-medium text-[#F8FAFC]"
                        >
                          Password
                        </label>
                        {view === "signin" && (
                          <button
                            type="button"
                            onClick={() => {
                              setView("reset");
                              setErrorMessage(null);
                              setResetSentTo(null);
                            }}
                            className="text-xs font-medium text-[#C4B5FD] transition-colors hover:text-white"
                          >
                            Forgot password?
                          </button>
                        )}
                      </div>

                      <div className="relative">
                        <Lock
                          className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#94A3B8]"
                          aria-hidden="true"
                        />
                        <input
                          id="auth-password-input"
                          type={showPassword ? "text" : "password"}
                          required
                          minLength={6}
                          autoComplete={
                            view === "signin"
                              ? "current-password"
                              : "new-password"
                          }
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder={
                            view === "signup"
                              ? "At least 6 characters"
                              : "Enter your password"
                          }
                          className="min-h-10 w-full rounded-xl border border-white/[0.08] bg-[#1a1229] py-2 pr-10 pl-10 text-sm text-[#F8FAFC] placeholder:text-[#94A3B8]/60 transition-colors hover:border-purple-400/25 focus:border-[#7C3AED] focus:outline-none"
                        />
                        <button
                          type="button"
                          aria-label={
                            showPassword ? "Hide password" : "Show password"
                          }
                          onClick={() => setShowPassword((v) => !v)}
                          className="absolute top-1/2 right-2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-[#94A3B8] hover:bg-white/[0.06] hover:text-white"
                        >
                          {showPassword ? (
                            <EyeOff className="h-4 w-4" aria-hidden="true" />
                          ) : (
                            <Eye className="h-4 w-4" aria-hidden="true" />
                          )}
                        </button>
                      </div>

                      {/* Live Animated Password Strength Meter on Create Account */}
                      <AnimatePresence>
                        {view === "signup" && password.length > 0 && (
                          <motion.div
                            key="password-strength-meter"
                            initial={prefersReduced ? false : { opacity: 0, y: -4 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -4 }}
                            transition={{ duration: 0.18, ease: SMOOTH_EASE }}
                            className="mt-2 space-y-1.5"
                          >
                            <div className="grid grid-cols-3 gap-1.5">
                              {[1, 2, 3].map((step) => {
                                const filled = step <= strength.score;
                                return (
                                  <span
                                    key={step}
                                    className="relative h-1.5 overflow-hidden rounded-full bg-white/[0.08]"
                                  >
                                    <motion.span
                                      initial={false}
                                      animate={{ scaleX: filled ? 1 : 0 }}
                                      transition={{
                                        duration: 0.26,
                                        ease: SMOOTH_EASE,
                                      }}
                                      className={`absolute inset-0 origin-left rounded-full transition-colors duration-300 ${strength.barClass}`}
                                    />
                                  </span>
                                );
                              })}
                            </div>
                            <p className="flex items-center justify-between text-[11px] text-[#94A3B8]">
                              <span>Password strength</span>
                              <span
                                className={`font-semibold transition-colors duration-300 ${strength.textClass}`}
                              >
                                {strength.label}
                              </span>
                            </p>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  )}

                  {view === "signup" && (
                    <div>
                      <label
                        htmlFor="auth-study-level"
                        className="mb-1.5 block text-xs font-medium text-[#F8FAFC]"
                      >
                        Grade / Study Level{" "}
                        <span className="text-[#94A3B8]">(optional)</span>
                      </label>
                      <select
                        id="auth-study-level"
                        value={studyLevel}
                        onChange={(e) =>
                          setStudyLevel(e.target.value as StudyLevel)
                        }
                        className="min-h-10 w-full rounded-xl border border-white/[0.08] bg-[#1a1229] px-3 py-2 text-sm text-[#F8FAFC] transition-colors hover:border-purple-400/25 focus:border-[#7C3AED] focus:outline-none"
                      >
                        {STUDY_LEVELS.map((level) => (
                          <option
                            key={level}
                            value={level}
                            className="bg-[#130D20] text-[#F8FAFC]"
                          >
                            {level}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <motion.button
                    type="submit"
                    disabled={isSubmitting}
                    whileTap={isSubmitting ? undefined : { scale: 0.985 }}
                    transition={SNAPPY_SPRING}
                    className="relative inline-flex h-11 w-full items-center justify-center overflow-hidden rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#D946EF] px-4 text-sm font-semibold text-white transition-all hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <AnimatePresence mode="wait" initial={false}>
                      {isSubmitting ? (
                        <motion.span
                          key="auth-btn-loading"
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -6 }}
                          transition={{ duration: 0.16, ease: SMOOTH_EASE }}
                          className="inline-flex items-center gap-2"
                        >
                          <Loader2
                            className="h-4 w-4 animate-spin"
                            aria-hidden="true"
                          />
                          <span>Working...</span>
                        </motion.span>
                      ) : (
                        <motion.span
                          key={`auth-btn-${view}`}
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -6 }}
                          transition={{ duration: 0.16, ease: SMOOTH_EASE }}
                        >
                          {view === "signin"
                            ? "Sign In"
                            : view === "signup"
                              ? "Create Free Account"
                              : "Send Reset Link"}
                        </motion.span>
                      )}
                    </AnimatePresence>
                  </motion.button>
                </motion.form>
              </AnimatePresence>

                {/* Guest Mode Escape Hatch + Transparency Note */}
                <div className="mt-5 space-y-2.5 border-t border-white/[0.08] pt-4 text-center">
                  <Link
                    href={nextPath}
                    className="block text-xs font-medium text-[#94A3B8] transition-colors hover:text-[#F8FAFC]"
                  >
                    Continue in Guest Mode (local browser only)
                  </Link>
                  <p className="text-[11px] leading-relaxed text-[#64748B]">
                    Your learning sessions and progress sync to your AscentLab
                    account and are visible to platform admins to support
                    learning. Passwords stay secured in Firebase Auth and are
                    never visible to anyone.
                  </p>
                </div>
              </>
            )}
          </div>
        </div>
      </main>
    </PageTransition>
  );
}

export default function AuthPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-dvh items-center justify-center bg-[#0D0916] p-6">
          <div className="w-full max-w-md rounded-2xl border border-white/[0.08] bg-[#130D20] p-6 space-y-4">
            <Skeleton className="h-6 w-40" />
            <Skeleton className="h-11 w-full rounded-xl" />
            <Skeleton className="h-10 w-full rounded-xl" />
          </div>
        </div>
      }
    >
      <AuthPageContent />
    </Suspense>
  );
}
