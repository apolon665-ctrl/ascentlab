"use client";

export function Skeleton({ className = "" }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`ascent-skeleton rounded-lg ${className}`}
    />
  );
}

export function CardSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="space-y-3 rounded-2xl border border-white/[0.08] bg-[#1a1229] p-4"
    >
      <div className="flex items-center justify-between gap-3">
        <Skeleton className="h-4 w-36" />
        <Skeleton className="h-6 w-12 rounded-md" />
      </div>
      <Skeleton className="h-3 w-48" />
      <Skeleton className="h-24 w-full rounded-xl" />
    </div>
  );
}
