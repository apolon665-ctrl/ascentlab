"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Archive,
  Bug,
  ChevronLeft,
  ChevronRight,
  Coffee,
  Crown,
  Home,
  ListTodo,
  LogIn,
  LogOut,
  Menu,
  PenTool,
  Settings,
  ShieldCheck,
  Trophy,
  X,
} from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { STUDIO_CONFIG } from "@/config/studioConfig";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { useEntitlements } from "@/hooks/useEntitlements";
import {
  PageTransition,
  SMOOTH_EASE,
  SNAPPY_SPRING,
} from "@/components/motion/MotionPrimitives";
import { BrandMark } from "./BrandMark";
import { BugReportModal } from "./BugReportModal";
import { CustomTitleBadge } from "./CustomTitleBadge";
import { DayNightToggle } from "./DayNightToggle";
import { GlobalStatusGate } from "./GlobalStatusGate";
import { CardSnowdrifts, SantaHatOverlay } from "./motion/ChristmasDecor";
import { WinterSnowfall } from "./motion/WinterSnowfall";
import { PoweredByBadge } from "./PoweredByBadge";
import { Skeleton } from "./Skeleton";
import { UserAvatar } from "./UserAvatar";

interface AppShellProps {
  children: ReactNode;
  fullBleed?: boolean;
}

// Persists desktop sidebar collapse state across client route changes without snapping
let persistedDesktopCollapsed = false;

export function AppShell({ children, fullBleed = false }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const prefersReduced = useReducedMotion();
  const {
    user,
    profile,
    publicProfile,
    effectivePhotoURL,
    role,
    isAdmin,
    isSuspended,
    isVIP,
    systemConfig,
    sessions,
    studyQueue,
    isAuthLoading,
    logout,
  } = useAuth();
  const { showToast } = useToast();
  const entitlements = useEntitlements();

  const [isCollapsed, setIsCollapsed] = useState(persistedDesktopCollapsed);
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [isBugModalOpen, setIsBugModalOpen] = useState(false);

  const toggleCollapsed = (next: boolean) => {
    persistedDesktopCollapsed = next;
    setIsCollapsed(next);
  };

  const mobileDialogRef = useRef<HTMLDialogElement | null>(null);
  const mobileSheetRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const dialog = mobileDialogRef.current;
    if (!dialog) return;
    if (isMobileOpen && !dialog.open) {
      dialog.showModal();
    }
  }, [isMobileOpen]);

  const pendingQueueCount = studyQueue.filter((q) => !q.completed).length;

  const navItems: Array<{
    href: string;
    label: string;
    icon: typeof Home;
    badge: number | string | null;
  }> = [
    { href: "/", label: "Home", icon: Home, badge: null },
    { href: "/studio", label: "Studio", icon: PenTool, badge: null },
    {
      href: "/vault",
      label: "My Vault",
      icon: Archive,
      badge: sessions.length > 0 ? sessions.length : null,
    },
    {
      href: "/leaderboard",
      label: "Leaderboard",
      icon: Trophy,
      badge: "Summit",
    },
    {
      href: "/queue",
      label: "Study Queue",
      icon: ListTodo,
      badge: pendingQueueCount > 0 ? pendingQueueCount : null,
    },
    { href: "/settings", label: "Settings", icon: Settings, badge: null },
    {
      href: "/pricing",
      label: "AscentLab Pro",
      icon: Crown,
      badge: entitlements.isPro ? "PRO" : "Upgrade",
    },
    {
      href: "/support",
      label: "Buy Me a Coffee",
      icon: Coffee,
      badge: null,
    },
    ...(isAdmin
      ? [
          {
            href: "/admin",
            label: "Admin Panel",
            icon: ShieldCheck,
            badge: role === "owner" ? "Owner" : "Admin",
          },
        ]
      : []),
  ];

  const handleSignOut = async () => {
    try {
      await logout();
      setIsMobileOpen(false);
      showToast("Signed out. Browsing in Guest Mode.", "info");
      router.push("/");
    } catch {
      showToast("Could not sign out cleanly. Try again.", "error");
    }
  };

  const authHref =
    pathname && pathname !== "/auth"
      ? `/auth?next=${encodeURIComponent(pathname)}`
      : "/auth";

  const renderSidebarContent = (
    compact: boolean,
    pillLayoutId: "active-sidebar-pill" | "active-mobile-sidebar-pill",
  ) => (
    <div className="flex h-full flex-col overflow-hidden">
      {/* Brand Header */}
      <div
        className={`flex h-16 items-center border-b border-white/[0.08] px-3.5 ${
          compact ? "justify-center" : "justify-between"
        }`}
      >
        <Link
          href="/"
          onClick={() => setIsMobileOpen(false)}
          title={STUDIO_CONFIG.appName}
          className="flex min-w-0 items-center gap-2.5 rounded-lg py-1 transition-opacity hover:opacity-90"
        >
          <span className="relative inline-flex shrink-0">
            <BrandMark size={26} />
            <SantaHatOverlay size="sm" />
          </span>
          <AnimatePresence initial={false}>
            {!compact && (
              <motion.span
                key="brand-wordmark"
                initial={{ opacity: 0, x: -6 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -6 }}
                transition={{ duration: 0.18, ease: SMOOTH_EASE }}
                className="font-display whitespace-nowrap truncate text-sm font-bold tracking-tight text-white"
              >
                {STUDIO_CONFIG.appName}
              </motion.span>
            )}
          </AnimatePresence>
        </Link>

        {!compact && (
          <motion.button
            type="button"
            whileTap={{ scale: 0.92 }}
            aria-label="Collapse sidebar"
            title="Collapse sidebar"
            onClick={() => toggleCollapsed(true)}
            className="hidden h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[#94A3B8] transition-colors hover:bg-white/[0.06] hover:text-white lg:inline-flex"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </motion.button>
        )}
      </div>

      {/* Expand button when collapsed on desktop */}
      {compact && (
        <div className="flex justify-center pt-2.5">
          <motion.button
            type="button"
            whileTap={{ scale: 0.92 }}
            aria-label="Expand sidebar"
            title="Expand sidebar"
            onClick={() => toggleCollapsed(false)}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#94A3B8] transition-colors hover:bg-white/[0.06] hover:text-white"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </motion.button>
        </div>
      )}

      {/* Navigation Links */}
      <nav aria-label="Main navigation" className="flex-1 space-y-1 p-2.5">
        {navItems.map((item, idx) => {
          const Icon = item.icon;
          const isActive =
            item.href === "/"
              ? pathname === "/"
              : pathname === item.href || pathname.startsWith(`${item.href}/`);

          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setIsMobileOpen(false)}
              title={compact ? item.label : undefined}
              aria-current={isActive ? "page" : undefined}
              className={`group relative flex min-h-10 items-center rounded-xl border border-transparent px-3 py-2 text-sm font-medium transition-colors ${
                compact ? "justify-center px-0" : "justify-between gap-2.5"
              } ${
                isActive
                  ? "text-[#F8FAFC]"
                  : "text-[#94A3B8] hover:border-white/[0.06] hover:bg-white/[0.03] hover:text-[#F8FAFC]"
              }`}
            >
              {isActive && (
                <motion.span
                  layoutId={pillLayoutId}
                  transition={SNAPPY_SPRING}
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 z-0 rounded-xl border border-purple-400/30 bg-[#1a1229]"
                >
                  <span className="absolute top-2 bottom-2 left-0 w-[3px] rounded-r-full bg-gradient-to-b from-[#7C3AED] to-[#D946EF]" />
                </motion.span>
              )}

              <span className="relative z-10 flex min-w-0 items-center gap-2.5">
                <Icon
                  className={`h-4 w-4 shrink-0 transition-colors ${
                    isActive
                      ? "text-[#C4B5FD]"
                      : "text-[#94A3B8] group-hover:text-[#F8FAFC]"
                  }`}
                  aria-hidden="true"
                />
                <AnimatePresence initial={false}>
                  {!compact && (
                    <motion.span
                      key={`${item.href}-label`}
                      initial={{ opacity: 0, x: -4 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -4 }}
                      transition={{
                        duration: 0.16,
                        delay: prefersReduced ? 0 : idx * 0.018,
                        ease: SMOOTH_EASE,
                      }}
                      className="whitespace-nowrap truncate"
                    >
                      {item.label}
                    </motion.span>
                  )}
                </AnimatePresence>
              </span>

              <AnimatePresence initial={false}>
                {!compact && item.badge !== null && (
                  <motion.span
                    key={`${item.href}-badge`}
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                    transition={{ duration: 0.15, ease: SMOOTH_EASE }}
                    className={`relative z-10 shrink-0 rounded-md px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                      item.badge === "PRO"
                        ? "border border-[#A855F7]/40 bg-gradient-to-r from-[#7C3AED]/30 to-[#A855F7]/30 text-[#F5D0FE]"
                        : isActive
                          ? "bg-[#7C3AED]/25 text-[#E9D5FF]"
                          : "bg-white/[0.06] text-[#94A3B8]"
                    }`}
                  >
                    {item.badge}
                  </motion.span>
                )}
              </AnimatePresence>
            </Link>
          );
        })}

        {/* Day / Night Liquid Ink Toggle (visible to everyone on the main menu) */}
        <div className={`pt-2.5 ${compact ? "flex justify-center" : ""}`}>
          <DayNightToggle variant={compact ? "icon" : "menu"} />
        </div>

        {/* Report a Bug Trigger */}
        <div className="pt-2">
          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            title={compact ? "Report a Bug" : undefined}
            onClick={() => {
              setIsMobileOpen(false);
              setIsBugModalOpen(true);
            }}
            className={`group flex min-h-10 w-full items-center rounded-xl border border-transparent text-xs font-medium text-[#94A3B8] transition-colors hover:border-rose-500/20 hover:bg-rose-500/[0.08] hover:text-rose-200 ${
              compact ? "justify-center px-0" : "gap-2.5 px-3"
            }`}
          >
            <Bug
              className="h-4 w-4 shrink-0 text-[#94A3B8] transition-colors group-hover:text-rose-300"
              aria-hidden="true"
            />
            {!compact && (
              <span className="whitespace-nowrap truncate">Report a Bug</span>
            )}
          </motion.button>
        </div>
      </nav>

      {/* Bottom User Profile / Guest CTA Card */}
      <div className="border-t border-white/[0.08] p-2.5">
        {isAuthLoading ? (
          <div className="flex items-center gap-2.5 rounded-xl border border-white/[0.06] bg-[#1a1229]/70 p-2.5">
            <Skeleton className="h-8 w-8 shrink-0 rounded-full" />
            {!compact && (
              <div className="flex-1 space-y-1.5">
                <Skeleton className="h-3 w-24" />
                <Skeleton className="h-2.5 w-16" />
              </div>
            )}
          </div>
        ) : user ? (
          <div
            className={`rounded-xl border bg-[#1a1229] ${
              entitlements.isPro
                ? "border-[#A855F7]/30"
                : "border-white/[0.08]"
            } ${compact ? "flex flex-col items-center gap-2 p-2" : "p-2.5"}`}
          >
            <Link
              href="/settings"
              onClick={() => setIsMobileOpen(false)}
              title={
                compact
                  ? `${profile?.displayName || user.displayName || "Student"}${entitlements.isPro ? " (Pro)" : ""} — Settings`
                  : undefined
              }
              className={`flex min-w-0 items-center gap-2.5 rounded-lg transition-opacity hover:opacity-90 ${
                compact ? "justify-center" : ""
              }`}
            >
              <div className="relative shrink-0">
                <UserAvatar
                  name={profile?.displayName || user.displayName}
                  email={user.email}
                  photoURL={effectivePhotoURL}
                  size={32}
                />
                {entitlements.isPro && compact && (
                  <span
                    aria-label="AscentLab Pro"
                    className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-gradient-to-r from-[#7C3AED] to-[#A855F7] text-white ring-2 ring-[#1a1229]"
                  >
                    <Crown className="h-2.5 w-2.5" aria-hidden="true" />
                  </span>
                )}
              </div>
              {!compact && (
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <p className="truncate text-xs font-semibold text-[#F8FAFC]">
                      {profile?.displayName ||
                        user.displayName ||
                        user.email?.split("@")[0] ||
                        "Student"}
                    </p>
                    {entitlements.isPro && (
                      <span className="inline-flex shrink-0 items-center gap-0.5 rounded border border-[#A855F7]/45 bg-gradient-to-r from-[#7C3AED]/30 to-[#A855F7]/30 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-[#F5D0FE]">
                        <Crown className="h-2.5 w-2.5 text-[#C4B5FD]" aria-hidden="true" />
                        PRO
                      </span>
                    )}
                  </div>
                  <p className="truncate text-[11px] text-[#94A3B8]">
                    {publicProfile.username
                      ? `@${publicProfile.username}`
                      : role === "owner"
                        ? "Owner • AscentLab Pro"
                        : role === "admin"
                          ? "Admin • AscentLab Pro"
                          : entitlements.isPro
                            ? isVIP
                              ? "AscentLab Pro • VIP"
                              : entitlements.planType === "lifetime"
                                ? "AscentLab Pro • Lifetime"
                                : entitlements.planType === "yearly"
                                  ? "AscentLab Pro • Yearly"
                                  : "AscentLab Pro"
                            : isVIP
                              ? "VIP • Cloud Synced"
                              : profile?.studyLevel || "Cloud Synced"}
                  </p>
                  {publicProfile.customTitle && (
                    <div className="mt-1">
                      <CustomTitleBadge
                        title={publicProfile.customTitle}
                        size="xs"
                      />
                    </div>
                  )}
                </div>
              )}
            </Link>

            {compact ? (
              <button
                type="button"
                aria-label="Sign out"
                title="Sign out"
                onClick={() => void handleSignOut()}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#94A3B8] transition-colors hover:bg-white/[0.06] hover:text-white"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            ) : (
              <div className="mt-2.5 flex items-center gap-1.5 border-t border-white/[0.06] pt-2">
                <Link
                  href="/settings"
                  onClick={() => setIsMobileOpen(false)}
                  className="inline-flex min-h-7 flex-1 items-center justify-center gap-1 rounded-lg border border-white/[0.06] bg-[#130D20] px-2 py-1 text-[11px] font-medium text-[#94A3B8] transition-colors hover:border-purple-400/25 hover:text-[#F8FAFC]"
                >
                  <Settings className="h-3 w-3" aria-hidden="true" />
                  <span>Profile</span>
                </Link>
                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  className="inline-flex min-h-7 items-center justify-center gap-1 rounded-lg border border-white/[0.06] bg-[#130D20] px-2.5 py-1 text-[11px] font-medium text-[#94A3B8] transition-colors hover:border-rose-400/30 hover:text-rose-300"
                >
                  <LogOut className="h-3 w-3" aria-hidden="true" />
                  <span>Sign Out</span>
                </button>
              </div>
            )}
          </div>
        ) : compact ? (
          <Link
            href={authHref}
            title="Sign In / Create Account"
            aria-label="Sign In or Create Account"
            className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#D946EF] text-white transition-all hover:brightness-110"
          >
            <LogIn className="h-4 w-4" aria-hidden="true" />
          </Link>
        ) : (
          <div className="relative rounded-xl border border-white/[0.08] bg-[#1a1229] p-3">
            <CardSnowdrifts variant="compact" />
            <p className="text-xs font-semibold text-[#F8FAFC]">Guest Mode</p>
            <p className="mt-0.5 text-[11px] leading-relaxed text-[#94A3B8]">
              Sign in to sync scores, streaks &amp; whiteboards across devices.
            </p>
            <Link
              href={authHref}
              onClick={() => setIsMobileOpen(false)}
              className="mt-2.5 inline-flex min-h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-gradient-to-r from-[#7C3AED] to-[#D946EF] px-3 py-1.5 text-xs font-semibold text-white transition-all hover:brightness-110"
            >
              <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Sign In / Create Account</span>
            </Link>
          </div>
        )}
      </div>
    </div>
  );

  // Full-screen lockout when account is suspended or Maintenance Mode blocks students
  if (user && (isSuspended || (systemConfig.maintenanceMode && !isAdmin))) {
    return <GlobalStatusGate>{null}</GlobalStatusGate>;
  }

  return (
    <div className="flex min-h-dvh bg-[#0D0916] text-[#F8FAFC]">
      {/* Seasonal Winter Snowfall Overlay (subtle on /studio, instant toggle in STUDIO_CONFIG) */}
      <WinterSnowfall subtle={pathname.startsWith("/studio")} />

      {/* Desktop Collapsible Sidebar (spring width + smooth label fades) */}
      <motion.aside
        aria-label="Sidebar navigation"
        initial={false}
        animate={{ width: isCollapsed ? 72 : 240 }}
        transition={SNAPPY_SPRING}
        className="hidden shrink-0 overflow-hidden border-r border-white/[0.08] bg-[#130D20] lg:sticky lg:top-0 lg:block lg:h-dvh"
      >
        {renderSidebarContent(isCollapsed, "active-sidebar-pill")}
      </motion.aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile Slim Top Bar */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-white/[0.08] bg-[#130D20]/95 px-4 backdrop-blur-md lg:hidden">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              aria-label="Open navigation menu"
              aria-expanded={isMobileOpen}
              aria-controls="mobile-nav-drawer"
              onClick={() => setIsMobileOpen(true)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/[0.08] bg-[#1a1229] text-[#F8FAFC]"
            >
              <Menu className="h-4 w-4" aria-hidden="true" />
            </button>
            <Link href="/" className="flex items-center gap-2">
              <span className="relative inline-flex shrink-0">
            <BrandMark size={26} />
            <SantaHatOverlay size="sm" />
          </span>
              <span className="text-sm font-bold tracking-tight text-[#F8FAFC]">
                {STUDIO_CONFIG.appName}
              </span>
            </Link>
          </div>

          <div className="flex items-center gap-2">
            <DayNightToggle variant="icon" className="h-8 w-8 rounded-lg" />
            <button
              type="button"
              aria-label="Report a bug"
              title="Report a Bug"
              onClick={() => setIsBugModalOpen(true)}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.08] bg-[#1a1229] text-[#94A3B8] transition-colors hover:border-rose-500/35 hover:text-rose-300"
            >
              <Bug className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            {user ? (
              <Link
                href="/settings"
                aria-label="Account settings"
                className="flex items-center gap-2"
              >
                {entitlements.isPro && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-[#A855F7]/45 bg-gradient-to-r from-[#7C3AED]/25 to-[#A855F7]/25 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#F5D0FE]">
                    <Crown className="h-2.5 w-2.5 text-[#C4B5FD]" aria-hidden="true" />
                    PRO
                  </span>
                )}
                <UserAvatar
                  name={profile?.displayName || user.displayName}
                  email={user.email}
                  photoURL={effectivePhotoURL}
                  size={32}
                />
              </Link>
            ) : (
              <Link
                href={authHref}
                className="inline-flex min-h-8 items-center gap-1 rounded-lg bg-gradient-to-r from-[#7C3AED] to-[#D946EF] px-3 py-1.5 text-xs font-semibold text-white"
              >
                <span>Sign In</span>
              </Link>
            )}
          </div>
        </header>

        {/* Page Body wrapped in GlobalStatusGate + crisp PageTransition */}
        <GlobalStatusGate>
          {!fullBleed && (
            <div className="mx-auto flex w-full max-w-6xl justify-end px-4 pt-3 sm:px-6 lg:px-8">
              <PoweredByBadge variant="page" />
            </div>
          )}
          <PageTransition
            key={pathname}
            className={`flex min-w-0 flex-1 flex-col ${
              fullBleed ? "" : "mx-auto w-full max-w-6xl px-4 pb-6 pt-3 sm:px-6 lg:px-8"
            }`}
          >
            {children}
          </PageTransition>
        </GlobalStatusGate>
      </div>

      {/* Mobile Navigation Drawer (<dialog>) */}
      <dialog
        id="mobile-nav-drawer"
        ref={mobileDialogRef}
        aria-label="Navigation menu"
        onCancel={(e) => {
          e.preventDefault();
          setIsMobileOpen(false);
        }}
        onClick={(e) => {
          if (
            mobileSheetRef.current &&
            !mobileSheetRef.current.contains(e.target as Node)
          ) {
            setIsMobileOpen(false);
          }
        }}
        className="history-drawer lg:hidden"
      >
        <AnimatePresence
          onExitComplete={() => {
            if (mobileDialogRef.current?.open) {
              mobileDialogRef.current.close();
            }
          }}
        >
          {isMobileOpen && (
            <div className="flex h-full w-full justify-start">
              <motion.div
                ref={mobileSheetRef}
                initial={{ x: -288, opacity: 0.85 }}
                animate={{ x: 0, opacity: 1 }}
                exit={{ x: -288, opacity: 0.85 }}
                transition={{ duration: 0.24, ease: SMOOTH_EASE }}
                className="mobile-drawer-sheet relative flex h-full w-72 max-w-[82vw] flex-col border-r border-white/[0.08] bg-[#130D20]"
              >
                <button
                  type="button"
                  autoFocus
                  aria-label="Close navigation menu"
                  onClick={() => setIsMobileOpen(false)}
                  className="absolute top-3.5 right-3 z-20 inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/[0.08] bg-[#1a1229] text-[#94A3B8] hover:text-white"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
                {renderSidebarContent(false, "active-mobile-sidebar-pill")}
              </motion.div>
            </div>
          )}
        </AnimatePresence>
      </dialog>
      {/* Student Bug Report Modal (delivers to Owner Gmail + Admin Health logs) */}
      <BugReportModal
        isOpen={isBugModalOpen}
        onClose={() => setIsBugModalOpen(false)}
      />
    </div>
  );
}
