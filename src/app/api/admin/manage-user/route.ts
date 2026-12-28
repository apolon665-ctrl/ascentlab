import { NextResponse } from "next/server";
import { STUDIO_CONFIG } from "@/config/studioConfig";
import {
  adminCommitWrites,
  adminDeleteDoc,
  adminGetDoc,
  isFirebaseAdminConfigured,
  toFirestoreValue,
  verifyFirebaseIdToken,
} from "@/lib/firebaseAdmin";
import { parseCustomTitle, type CustomTitle } from "@/lib/titles";
import type { AdminAuditAction, PlanType, UserPlan, UserRole } from "@/lib/types";

interface ManageUserRequestBody {
  targetUid?: string;
  action?: AdminAuditAction;
  patch?: {
    role?: "student" | "admin";
    isSuspended?: boolean;
    isVIP?: boolean;
    streakDays?: number;
    lastSessionDate?: string | null;
    plan?: UserPlan;
    planType?: PlanType | null;
    durationDays?: number | null;
    sessionId?: string;
    customTitle?: CustomTitle | null;
  };
  details?: string;
}

function extractBearerToken(request: Request): string | null {
  const header = request.headers.get("authorization") ?? "";
  if (!header.toLowerCase().startsWith("bearer ")) return null;
  return header.slice(7).trim() || null;
}

function normalizeRole(value: unknown, email?: unknown): UserRole {
  if (
    typeof email === "string" &&
    email.trim().toLowerCase() === STUDIO_CONFIG.ownerEmail.trim().toLowerCase()
  ) {
    return "owner";
  }
  const lowered = typeof value === "string" ? value.trim().toLowerCase() : "";
  if (lowered === "owner" || lowered === "admin" || lowered === "student") {
    return lowered;
  }
  return "student";
}

function isValidPlanType(value: unknown): value is PlanType {
  return value === "monthly" || value === "yearly" || value === "lifetime";
}

function generateLogId(): string {
  const rand =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID().replace(/-/g, "").slice(0, 14)
      : Math.random().toString(36).slice(2, 14);
  return `log_${Date.now().toString(36)}_${rand}`;
}

export async function POST(request: Request) {
  try {
    if (!isFirebaseAdminConfigured()) {
      return NextResponse.json(
        { error: "Server Firebase Admin SDK is not configured." },
        { status: 503 },
      );
    }

    const idToken = extractBearerToken(request);
    if (!idToken) {
      return NextResponse.json(
        { error: "Sign in to your Admin or Owner account to perform this action." },
        { status: 401 },
      );
    }

    const verifiedCaller = await verifyFirebaseIdToken(idToken);
    if (!verifiedCaller || !verifiedCaller.emailVerified) {
      return NextResponse.json(
        { error: "Your Google/email session could not be verified. Please refresh and sign in again." },
        { status: 401 },
      );
    }

    const ownerEmail = STUDIO_CONFIG.ownerEmail.trim().toLowerCase();
    const callerIsOwner =
      verifiedCaller.email.trim().toLowerCase() === ownerEmail;

    let callerRole: "owner" | "admin" | null = callerIsOwner ? "owner" : null;
    if (!callerIsOwner) {
      const callerDoc = await adminGetDoc(`users/${verifiedCaller.uid}`);
      const resolvedCallerRole = normalizeRole(
        callerDoc?.role,
        callerDoc?.email ?? verifiedCaller.email,
      );
      const callerSuspended = Boolean(callerDoc?.isSuspended);
      if (resolvedCallerRole === "admin" && !callerSuspended) {
        callerRole = "admin";
      }
    }

    if (!callerRole) {
      return NextResponse.json(
        { error: "Access denied. Only verified Admins or the Owner can modify user accounts." },
        { status: 403 },
      );
    }

    const body = (await request.json().catch(() => ({}))) as ManageUserRequestBody;
    const targetUid = (body.targetUid ?? "").trim();
    const action = body.action;
    const patch = body.patch ?? {};

    if (!targetUid || targetUid.includes("/") || targetUid.length > 128) {
      return NextResponse.json(
        { error: "Missing or invalid target user ID." },
        { status: 400 },
      );
    }

    const allowedActions: readonly AdminAuditAction[] = [
      "suspend_user",
      "unsuspend_user",
      "toggle_vip",
      "reset_streak",
      "promote_admin",
      "demote_admin",
      "grant_pro",
      "revoke_pro",
      "set_custom_title",
      "remove_custom_title",
      "clear_session",
    ];
    if (!action || !allowedActions.includes(action)) {
      return NextResponse.json(
        { error: "Unsupported admin action." },
        { status: 400 },
      );
    }

    const targetDoc = await adminGetDoc(`users/${targetUid}`);
    if (!targetDoc) {
      return NextResponse.json(
        { error: "Target user profile was not found in Cloud Firestore." },
        { status: 404 },
      );
    }

    const targetEmail =
      typeof targetDoc.email === "string" ? targetDoc.email.trim() : "";
    const targetDisplayName =
      typeof targetDoc.displayName === "string" && targetDoc.displayName.trim()
        ? targetDoc.displayName.trim()
        : "Student";
    const targetRole = normalizeRole(targetDoc.role, targetEmail);
    const targetIsOwner =
      targetRole === "owner" || targetEmail.toLowerCase() === ownerEmail;
    const isSelf = targetUid === verifiedCaller.uid;

    // Enforce 3-tier RBAC permissions strictly on the server
    const ownerOnlyActions: readonly AdminAuditAction[] = [
      "promote_admin",
      "demote_admin",
      "grant_pro",
      "revoke_pro",
    ];
    if (ownerOnlyActions.includes(action) && callerRole !== "owner") {
      return NextResponse.json(
        { error: "Only the platform Owner can change Admin roles or AscentLab Pro plans." },
        { status: 403 },
      );
    }

    if (callerRole !== "owner" && (targetIsOwner || targetRole === "admin" || isSelf)) {
      return NextResponse.json(
        { error: "Admins can only moderate Student accounts." },
        { status: 403 },
      );
    }

    if (
      targetIsOwner &&
      (action === "suspend_user" ||
        action === "unsuspend_user" ||
        action === "promote_admin" ||
        action === "demote_admin")
    ) {
      return NextResponse.json(
        { error: "The bootstrap Owner role and active status cannot be altered." },
        { status: 403 },
      );
    }

    const nowDate = new Date();
    const nowMs = nowDate.getTime();
    const logId = generateLogId();

    // Special case: set_custom_title / remove_custom_title updates public_profiles/{targetUid} + audit log
    if (action === "set_custom_title" || action === "remove_custom_title") {
      let nextCustomTitle: CustomTitle | null = null;
      if (action === "set_custom_title") {
        const parsed = parseCustomTitle(patch.customTitle);
        if (!parsed) {
          return NextResponse.json(
            { error: "Please enter a valid custom title (1–28 characters)." },
            { status: 400 },
          );
        }
        nextCustomTitle = {
          ...parsed,
          grantedBy: callerRole === "owner" ? "Owner" : "Admin",
          grantedAt: nowMs,
        };
      }

      const auditDetails =
        (body.details ?? "").trim().slice(0, 500) ||
        (nextCustomTitle
          ? `Granted custom title "${nextCustomTitle.label}" (${nextCustomTitle.preset}, font: ${nextCustomTitle.font}${nextCustomTitle.shining ? ", shining" : ""}) to ${targetEmail || targetDisplayName}.`
          : `Removed custom title from ${targetEmail || targetDisplayName}.`);

      await adminCommitWrites((docPrefix) => [
        {
          update: {
            name: `${docPrefix}/public_profiles/${targetUid}`,
            fields: {
              uid: toFirestoreValue(targetUid),
              customTitle: toFirestoreValue(nextCustomTitle),
              updatedAt: toFirestoreValue(nowDate),
            },
          },
          updateMask: {
            fieldPaths: ["uid", "customTitle", "updatedAt"],
          },
        },
        {
          update: {
            name: `${docPrefix}/admin_logs/${logId}`,
            fields: {
              actorUid: toFirestoreValue(verifiedCaller.uid),
              actorEmail: toFirestoreValue(verifiedCaller.email.trim().slice(0, 200)),
              actorRole: toFirestoreValue(callerRole),
              action: toFirestoreValue(action),
              targetType: toFirestoreValue("user"),
              targetId: toFirestoreValue(targetUid),
              targetLabel: toFirestoreValue((targetEmail || targetDisplayName).slice(0, 200)),
              details: toFirestoreValue(auditDetails),
              createdAt: toFirestoreValue(nowDate),
            },
          },
          currentDocument: { exists: false },
        },
      ]);

      return NextResponse.json({
        ok: true,
        action,
        targetUid,
        customTitle: nextCustomTitle,
      });
    }

    // Special case: clear_session deletes a specific session subdoc + writes audit log
    if (action === "clear_session") {
      const sessionId = (patch.sessionId ?? "").trim();
      if (!sessionId || sessionId.includes("/") || sessionId.length > 128) {
        return NextResponse.json(
          { error: "Missing or invalid sessionId." },
          { status: 400 },
        );
      }

      await adminDeleteDoc(`users/${targetUid}/sessions/${sessionId}`);

      const auditDetails =
        (body.details ?? "").trim().slice(0, 500) ||
        `Cleared session ${sessionId} on ${targetEmail || targetDisplayName}.`;

      await adminCommitWrites((docPrefix) => [
        {
          update: {
            name: `${docPrefix}/admin_logs/${logId}`,
            fields: {
              actorUid: toFirestoreValue(verifiedCaller.uid),
              actorEmail: toFirestoreValue(verifiedCaller.email.trim().slice(0, 200)),
              actorRole: toFirestoreValue(callerRole),
              action: toFirestoreValue("clear_session"),
              targetType: toFirestoreValue("session"),
              targetId: toFirestoreValue(`${targetUid}/sessions/${sessionId}`),
              targetLabel: toFirestoreValue((targetEmail || targetDisplayName).slice(0, 200)),
              details: toFirestoreValue(auditDetails),
              createdAt: toFirestoreValue(nowDate),
            },
          },
          currentDocument: { exists: false },
        },
      ]);

      return NextResponse.json({ ok: true, deletedSessionId: sessionId });
    }

    // Build normalized + self-healing update payload so legacy or manually edited docs never fail
    const existingPlan: UserPlan =
      targetDoc.plan === "premium" ? "premium" : "free";
    const existingPlanType: PlanType | null = isValidPlanType(targetDoc.planType)
      ? targetDoc.planType
      : null;
    const existingExpiresMs =
      typeof targetDoc.planExpiresAt === "number" && Number.isFinite(targetDoc.planExpiresAt)
        ? targetDoc.planExpiresAt
        : null;
    const existingDailyUsed =
      typeof targetDoc.dailySessionsUsed === "number" &&
      Number.isFinite(targetDoc.dailySessionsUsed) &&
      targetDoc.dailySessionsUsed >= 0
        ? Math.round(targetDoc.dailySessionsUsed)
        : 0;
    const existingFreezes =
      typeof targetDoc.streakFreezesLeft === "number" &&
      Number.isFinite(targetDoc.streakFreezesLeft) &&
      targetDoc.streakFreezesLeft >= 0
        ? Math.round(targetDoc.streakFreezesLeft)
        : 0;

    const nextFields: Record<string, unknown> = {
      uid: targetUid,
      role: targetRole,
      isSuspended: Boolean(targetDoc.isSuspended),
      isVIP: Boolean(targetDoc.isVIP),
      plan: existingPlan,
      planType: existingPlanType,
      planExpiresAt: existingExpiresMs !== null ? new Date(existingExpiresMs) : null,
      dailySessionsUsed: existingDailyUsed,
      streakFreezesLeft: existingFreezes,
      lastActiveAt: nowDate,
    };

    const clientReturnFields: Record<string, unknown> = {
      role: targetRole,
      isSuspended: Boolean(targetDoc.isSuspended),
      isVIP: Boolean(targetDoc.isVIP),
      plan: existingPlan,
      planType: existingPlanType,
      planExpiresAt: existingExpiresMs,
      dailySessionsUsed: existingDailyUsed,
      streakFreezesLeft: existingFreezes,
      lastActiveAt: nowMs,
    };

    let defaultAuditDetails = "";

    if (action === "promote_admin") {
      nextFields.role = "admin";
      clientReturnFields.role = "admin";
      defaultAuditDetails = `Promoted ${targetEmail || targetDisplayName} from student to admin.`;
    } else if (action === "demote_admin") {
      nextFields.role = "student";
      clientReturnFields.role = "student";
      defaultAuditDetails = `Demoted ${targetEmail || targetDisplayName} from admin to student.`;
    } else if (action === "suspend_user") {
      nextFields.isSuspended = true;
      clientReturnFields.isSuspended = true;
      defaultAuditDetails = `Suspended account ${targetEmail || targetDisplayName}.`;
    } else if (action === "unsuspend_user") {
      nextFields.isSuspended = false;
      clientReturnFields.isSuspended = false;
      defaultAuditDetails = `Unsuspended account ${targetEmail || targetDisplayName}.`;
    } else if (action === "toggle_vip") {
      const nextVip =
        typeof patch.isVIP === "boolean" ? patch.isVIP : !Boolean(targetDoc.isVIP);
      nextFields.isVIP = nextVip;
      clientReturnFields.isVIP = nextVip;
      defaultAuditDetails = nextVip
        ? `Granted VIP / Beta Tester badge to ${targetEmail || targetDisplayName}.`
        : `Removed VIP badge from ${targetEmail || targetDisplayName}.`;
    } else if (action === "reset_streak") {
      nextFields.streakDays = 0;
      nextFields.lastSessionDate = null;
      clientReturnFields.streakDays = 0;
      clientReturnFields.lastSessionDate = null;
      defaultAuditDetails = `Reset study streak for ${targetEmail || targetDisplayName}.`;
    } else if (action === "grant_pro") {
      const planType: PlanType = isValidPlanType(patch.planType)
        ? patch.planType
        : "monthly";
      const durationDays =
        planType === "lifetime" || patch.durationDays === null
          ? null
          : Math.max(1, Math.round(patch.durationDays ?? (planType === "yearly" ? 365 : 30)));
      const expiresMs =
        durationDays === null
          ? null
          : nowMs + durationDays * 24 * 60 * 60 * 1000;
      const freezes = Math.max(
        existingFreezes,
        STUDIO_CONFIG.monetization.proLimits.monthlyStreakFreezes,
      );

      nextFields.plan = "premium";
      nextFields.planType = planType;
      nextFields.planExpiresAt = expiresMs !== null ? new Date(expiresMs) : null;
      nextFields.streakFreezesLeft = freezes;

      clientReturnFields.plan = "premium";
      clientReturnFields.planType = planType;
      clientReturnFields.planExpiresAt = expiresMs;
      clientReturnFields.streakFreezesLeft = freezes;

      const expiryLabel =
        expiresMs !== null
          ? new Date(expiresMs).toISOString().slice(0, 10)
          : "never (Lifetime)";
      defaultAuditDetails = `Granted AscentLab Pro (${planType}, expires ${expiryLabel}).`;
    } else if (action === "revoke_pro") {
      nextFields.plan = "free";
      nextFields.planType = null;
      nextFields.planExpiresAt = null;
      nextFields.streakFreezesLeft = 0;

      clientReturnFields.plan = "free";
      clientReturnFields.planType = null;
      clientReturnFields.planExpiresAt = null;
      clientReturnFields.streakFreezesLeft = 0;

      defaultAuditDetails = "Revoked AscentLab Pro and reverted account to Free plan.";
    }

    const auditDetails =
      (body.details ?? "").trim().slice(0, 500) || defaultAuditDetails;

    const updateFieldPaths = Object.keys(nextFields);
    const encodedUserFields: Record<string, ReturnType<typeof toFirestoreValue>> = {};
    for (const key of updateFieldPaths) {
      encodedUserFields[key] = toFirestoreValue(nextFields[key]);
    }

    await adminCommitWrites((docPrefix) => [
      {
        update: {
          name: `${docPrefix}/users/${targetUid}`,
          fields: encodedUserFields,
        },
        updateMask: {
          fieldPaths: updateFieldPaths,
        },
        currentDocument: { exists: true },
      },
      {
        update: {
          name: `${docPrefix}/admin_logs/${logId}`,
          fields: {
            actorUid: toFirestoreValue(verifiedCaller.uid),
            actorEmail: toFirestoreValue(verifiedCaller.email.trim().slice(0, 200)),
            actorRole: toFirestoreValue(callerRole),
            action: toFirestoreValue(action),
            targetType: toFirestoreValue("user"),
            targetId: toFirestoreValue(targetUid),
            targetLabel: toFirestoreValue((targetEmail || targetDisplayName).slice(0, 200)),
            details: toFirestoreValue(auditDetails),
            createdAt: toFirestoreValue(nowDate),
          },
        },
        currentDocument: { exists: false },
      },
    ]);

    return NextResponse.json({
      ok: true,
      action,
      targetUid,
      updatedFields: clientReturnFields,
    });
  } catch (err) {
    console.error("[/api/admin/manage-user] Error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Could not save changes to Cloud Firestore. Please try again.",
      },
      { status: 500 },
    );
  }
}
