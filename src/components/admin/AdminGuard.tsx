"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { ArrowLeft, LogIn, ShieldAlert } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { AppShell } from "@/components/AppShell";
import { CardSkeleton, Skeleton } from "@/components/Skeleton";

// True code-splitting: AdminDashboard bundle is ONLY downloaded after AdminGuard approves role
const LazyAdminDashboard = dynamic(
  () => import("./AdminDashboard").then((mod) => mod.AdminDashboard),
  {
    ssr: false,
    loading: () => (
      <div className="space-y-4">
        <Skeleton className="h-8 w-64 rounded-xl" />
        <Skeleton className="h-12 w-full rounded-2xl" />
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <CardSkeleton />
          <CardSkeleton />
        </div>
      </div>
    ),
  },
);

export function AdminGuard() {
  const { user, isAdmin, isAuthLoading, isDataLoading } = useAuth();

  return (
    <AppShell>
      {isAuthLoading || (user && isDataLoading) ? (
        <div className="space-y-4 py-4">
          <Skeleton className="h-8 w-56 rounded-xl" />
          <Skeleton className="h-12 w-full rounded-2xl" />
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <CardSkeleton />
            <CardSkeleton />
          </div>
        </div>
      ) : !user ? (
        <div className="mx-auto my-12 w-full max-w-md rounded-2xl border border-white/[0.08] bg-[#130D20] p-7 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-purple-400/25 bg-[#1a1229] text-[#C4B5FD]">
            <LogIn className="h-5 w-5" aria-hidden="true" />
          </div>
          <h1 className="text-lg font-bold tracking-tight text-[#F8FAFC]">
            Admin Sign-In Required
          </h1>
          <p className="mt-1.5 text-xs leading-relaxed text-[#94A3B8]">
            Sign in with an authorized Owner or Admin Google account to access
            the AscentLab Command Center.
          </p>
          <div className="mt-5 flex flex-col gap-2">
            <Link
              href="/auth?next=/admin"
              className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#D946EF] px-4 py-2 text-xs font-semibold text-white transition-all hover:brightness-110"
            >
              <LogIn className="h-4 w-4" aria-hidden="true" />
              <span>Sign In with Google</span>
            </Link>
            <Link
              href="/"
              className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-xl border border-white/[0.08] bg-[#1a1229] px-4 py-2 text-xs font-medium text-[#94A3B8] hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Back to Home</span>
            </Link>
          </div>
        </div>
      ) : !isAdmin ? (
        <div className="mx-auto my-12 w-full max-w-md rounded-2xl border border-rose-500/25 bg-[#130D20] p-7 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-rose-500/30 bg-rose-500/10 text-rose-400">
            <ShieldAlert className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="text-lg font-bold tracking-tight text-[#F8FAFC]">
            Access Denied
          </h1>
          <p className="mt-1.5 text-xs leading-relaxed text-[#94A3B8]">
            Your account (<strong className="text-[#CBD5E1]">{user.email}</strong>
            ) does not have Owner or Admin permissions. All platform controls are
            also enforced inside Cloud Firestore Security Rules.
          </p>
          <Link
            href="/"
            className="mt-5 inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl border border-white/[0.08] bg-[#1a1229] px-5 py-2 text-xs font-semibold text-[#F8FAFC] transition-colors hover:border-purple-400/30"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Return to AscentLab</span>
          </Link>
        </div>
      ) : (
        <LazyAdminDashboard />
      )}
    </AppShell>
  );
}
