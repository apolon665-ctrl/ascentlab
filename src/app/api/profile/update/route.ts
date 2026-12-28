import { NextResponse } from "next/server";
import { STUDIO_CONFIG } from "@/config/studioConfig";
import {
  isAvatarPresetValue,
  isValidCustomPhotoDataUrl,
  validateUsername,
} from "@/lib/avatars";
import {
  adminCommitWrites,
  adminGetDoc,
  isFirebaseAdminConfigured,
  toFirestoreValue,
  verifyFirebaseIdToken,
} from "@/lib/firebaseAdmin";
import type { StudyLevel } from "@/lib/types";

interface ProfileUpdateBody {
  displayName?: string;
  username?: string;
  studyLevel?: StudyLevel;
  bio?: string;
  showOnLeaderboard?: boolean;
  /**
   * "keep"     -> leave existing customPhotoURL untouched
   * "upload"   -> save validated compressed data:image/... (<50 KB)
   * "preset"   -> save validated "preset:<id>"
   * "google"   -> clear customPhotoURL so Google photo (or initials) shows
   * "initials" -> set customPhotoURL to "none" so crisp gradient initials show
   */
  photoAction?: "keep" | "upload" | "preset" | "google" | "initials";
  customPhotoURL?: string | null;
}

function extractBearerToken(request: Request): string | null {
  const header = request.headers.get("authorization") ?? "";
  if (!header.toLowerCase().startsWith("bearer ")) return null;
  return header.slice(7).trim() || null;
}

function isValidStudyLevel(value: unknown): value is StudyLevel {
  return (
    typeof value === "string" &&
    (STUDIO_CONFIG.studyLevels as readonly string[]).includes(value)
  );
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
        { error: "Sign in to update your profile." },
        { status: 401 },
      );
    }

    const verified = await verifyFirebaseIdToken(idToken);
    if (!verified) {
      return NextResponse.json(
        { error: "Session expired. Please sign in again." },
        { status: 401 },
      );
    }

    const body = (await request.json().catch(() => ({}))) as ProfileUpdateBody;
    const [userDoc, existingPublic] = await Promise.all([
      adminGetDoc(`users/${verified.uid}`),
      adminGetDoc(`public_profiles/${verified.uid}`),
    ]);

    if (!userDoc) {
      return NextResponse.json(
        { error: "Account profile not found in Cloud Firestore." },
        { status: 404 },
      );
    }
    if (Boolean(userDoc.isSuspended)) {
      return NextResponse.json(
        { error: "Suspended accounts cannot update profile settings." },
        { status: 403 },
      );
    }

    const cleanDisplayName =
      typeof body.displayName === "string"
        ? body.displayName.trim().slice(0, 60)
        : typeof userDoc.displayName === "string"
          ? userDoc.displayName.trim().slice(0, 60)
          : "Student";

    if (cleanDisplayName.length < 1) {
      return NextResponse.json(
        { error: "Display name cannot be empty." },
        { status: 400 },
      );
    }

    const studyLevel: StudyLevel = isValidStudyLevel(body.studyLevel)
      ? body.studyLevel
      : isValidStudyLevel(userDoc.studyLevel)
        ? userDoc.studyLevel
        : "High School / A-Level";

    const cleanBio =
      typeof body.bio === "string"
        ? body.bio.replace(/\s+/g, " ").trim().slice(0, 140)
        : typeof existingPublic?.bio === "string"
          ? existingPublic.bio
          : "";

    const showOnLeaderboard =
      typeof body.showOnLeaderboard === "boolean"
        ? body.showOnLeaderboard
        : typeof existingPublic?.showOnLeaderboard === "boolean"
          ? existingPublic.showOnLeaderboard
          : true;

    // Validate username change
    const prevUsername =
      typeof existingPublic?.usernameLower === "string" &&
      existingPublic.usernameLower.trim()
        ? existingPublic.usernameLower.trim()
        : null;

    let nextUsername: string | null = prevUsername;
    if (typeof body.username === "string") {
      const check = validateUsername(body.username);
      if (!check.valid) {
        return NextResponse.json(
          { error: check.error || "Invalid username." },
          { status: 400 },
        );
      }
      nextUsername = check.normalized || null;
    }

    // Check username availability if claiming a different handle
    if (nextUsername && nextUsername !== prevUsername) {
      const claimDoc = await adminGetDoc(`usernames/${nextUsername}`);
      if (claimDoc && claimDoc.uid !== verified.uid) {
        return NextResponse.json(
          { error: `@${nextUsername} is already taken. Try a different handle.` },
          { status: 409 },
        );
      }
    }

    // Resolve customPhotoURL safely (100% Spark-friendly, zero Cloud Storage)
    let nextCustomPhotoURL: string | null =
      typeof existingPublic?.customPhotoURL === "string" &&
      existingPublic.customPhotoURL.trim()
        ? existingPublic.customPhotoURL.trim()
        : null;

    const photoAction = body.photoAction ?? "keep";
    if (photoAction === "google") {
      nextCustomPhotoURL = null;
    } else if (photoAction === "initials") {
      nextCustomPhotoURL = "none";
    } else if (photoAction === "preset") {
      const val = typeof body.customPhotoURL === "string" ? body.customPhotoURL.trim() : "";
      if (!isAvatarPresetValue(val)) {
        return NextResponse.json(
          { error: "Invalid studio avatar preset selected." },
          { status: 400 },
        );
      }
      nextCustomPhotoURL = val;
    } else if (photoAction === "upload") {
      const val = typeof body.customPhotoURL === "string" ? body.customPhotoURL.trim() : "";
      if (!isValidCustomPhotoDataUrl(val)) {
        return NextResponse.json(
          { error: "Profile photo is too large or unsupported. Please pick a JPG, PNG, or WebP image." },
          { status: 400 },
        );
      }
      nextCustomPhotoURL = val;
    }

    const now = new Date();
    const writes: Array<Record<string, unknown>> = [];

    // Atomically commit users/{uid} + public_profiles/{uid} + username reservations
    await adminCommitWrites((docPrefix) => {
      writes.length = 0;

      // 1. Update core users/{uid} displayName + studyLevel (preserves exact 21-field schema)
      writes.push({
        update: {
          name: `${docPrefix}/users/${verified.uid}`,
          fields: {
            displayName: toFirestoreValue(cleanDisplayName),
            studyLevel: toFirestoreValue(studyLevel),
            lastActiveAt: toFirestoreValue(now),
          },
        },
        updateMask: {
          fieldPaths: ["displayName", "studyLevel", "lastActiveAt"],
        },
        currentDocument: { exists: true },
      });

      // 2. Upsert public_profiles/{uid} using updateMask so admin-assigned customTitle is never erased
      writes.push({
        update: {
          name: `${docPrefix}/public_profiles/${verified.uid}`,
          fields: {
            uid: toFirestoreValue(verified.uid),
            displayName: toFirestoreValue(cleanDisplayName),
            username: toFirestoreValue(nextUsername),
            usernameLower: toFirestoreValue(nextUsername),
            customPhotoURL: toFirestoreValue(nextCustomPhotoURL),
            bio: toFirestoreValue(cleanBio),
            studyLevel: toFirestoreValue(studyLevel),
            showOnLeaderboard: toFirestoreValue(showOnLeaderboard),
            updatedAt: toFirestoreValue(now),
          },
        },
        updateMask: {
          fieldPaths: [
            "uid",
            "displayName",
            "username",
            "usernameLower",
            "customPhotoURL",
            "bio",
            "studyLevel",
            "showOnLeaderboard",
            "updatedAt",
          ],
        },
      });

      // 3. Reserve new username atomically (fails with 409 if raced by another student)
      if (nextUsername && nextUsername !== prevUsername) {
        writes.push({
          update: {
            name: `${docPrefix}/usernames/${nextUsername}`,
            fields: {
              uid: toFirestoreValue(verified.uid),
              username: toFirestoreValue(nextUsername),
              claimedAt: toFirestoreValue(now),
            },
          },
          currentDocument: { exists: false },
        });
      }

      // 4. Release previous username if changed or cleared
      if (prevUsername && prevUsername !== nextUsername) {
        writes.push({
          delete: `${docPrefix}/usernames/${prevUsername}`,
        });
      }

      return writes;
    });

    return NextResponse.json({
      ok: true,
      profile: {
        displayName: cleanDisplayName,
        studyLevel,
        username: nextUsername,
        customPhotoURL: nextCustomPhotoURL,
        bio: cleanBio,
        showOnLeaderboard,
      },
    });
  } catch (err) {
    const status =
      err && typeof err === "object" && "status" in err
        ? Number((err as { status?: number }).status)
        : 500;
    if (status === 409 || status === 412) {
      return NextResponse.json(
        { error: "That username was just claimed by another student. Please pick another!" },
        { status: 409 },
      );
    }
    console.error("[/api/profile/update] Error:", err);
    return NextResponse.json(
      { error: "Could not save profile changes right now. Please try again." },
      { status: 500 },
    );
  }
}
