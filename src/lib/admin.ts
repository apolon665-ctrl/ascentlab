import type { User } from "firebase/auth";
import { STUDIO_CONFIG } from "@/config/studioConfig";
import type { UserProfile, UserRole } from "./types";

export const OWNER_EMAIL = (
  process.env.NEXT_PUBLIC_OWNER_EMAIL?.trim() || STUDIO_CONFIG.ownerEmail
).toLowerCase();

export function isOwnerEmail(email?: string | null): boolean {
  if (!email) return false;
  return email.trim().toLowerCase() === OWNER_EMAIL;
}

/**
 * Resolves the effective client-side RBAC role from verified Firebase Auth + Firestore profile.
 * True authorization is ALWAYS enforced server-side inside Cloud Firestore Security Rules.
 */
export function resolveUserRole(
  user: User | null,
  profile: UserProfile | null,
): UserRole {
  if (!user) return "student";
  if (user.emailVerified && isOwnerEmail(user.email)) {
    return "owner";
  }
  if (
    user.emailVerified &&
    profile?.role === "admin" &&
    profile.isSuspended !== true
  ) {
    return "admin";
  }
  return "student";
}

export function canAccessAdminPanel(role: UserRole): boolean {
  return role === "owner" || role === "admin";
}
