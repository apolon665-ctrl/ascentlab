import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  startAfter,
  Timestamp,
  updateDoc,
  where,
  type DocumentData,
  type QueryDocumentSnapshot,
} from "firebase/firestore";
import {
  STUDIO_CONFIG,
  inferSubjectTag,
  isValidPersonaId,
} from "@/config/studioConfig";
import { getFirebaseAuth, getFirebaseDb } from "./firebase";
import { parseCustomTitle, type CustomTitle } from "./titles";
import {
  DEFAULT_SYSTEM_CONFIG,
  DEFAULT_USER_PREFERENCES,
  type ActivityAction,
  type ActivityEventRecord,
  type AdminAuditAction,
  type AdminAuditLogRecord,
  type AdminAuditTargetType,
  type BannerType,
  type ErrorLogCategory,
  type ErrorLogRecord,
  type GradeResponse,
  type PaymentCurrency,
  type PaymentProvider,
  type PaymentRecord,
  type PaymentStatus,
  type PersonaId,
  type PlanType,
  type PromoCodeRecord,
  type SavedSessionRecord,
  type SessionMode,
  type StoredTranscriptMessage,
  type StudyLevel,
  type StudyQueueItem,
  type SubjectTag,
  type SystemBannerConfig,
  type SystemConfig,
  type SystemFeaturesConfig,
  type UserPlan,
  type UserPreferences,
  type UserProfile,
  type UserRole,
} from "./types";

export interface SaveSessionInput {
  topic: string;
  subjectTag: SubjectTag;
  persona: PersonaId;
  sessionMode?: SessionMode;
  customPersonaName?: string | null;
  roundNumber: number;
  durationSeconds: number;
  transcript: StoredTranscriptMessage[];
  clarityReport: GradeResponse;
  whiteboardThumbnail: string | null;
}

export interface CreateProfileInput {
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string | null;
  studyLevel?: StudyLevel;
  isVerifiedOwner?: boolean;
}

export interface AdminActor {
  uid: string;
  email: string;
  role: "owner" | "admin";
}

export function getTodayDateString(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function getDateOffsetString(daysAgo: number, date = new Date()): string {
  const prev = new Date(date);
  prev.setDate(prev.getDate() - daysAgo);
  return getTodayDateString(prev);
}

export function computeNextStreak(
  lastSessionDate: string | null,
  currentStreak: number,
  today = getTodayDateString(),
): number {
  if (!lastSessionDate) return 1;
  if (lastSessionDate === today) return Math.max(1, currentStreak);
  if (lastSessionDate === getDateOffsetString(1)) {
    return Math.max(1, currentStreak) + 1;
  }
  return 1;
}

export function computeNextStreakWithFreeze(
  lastSessionDate: string | null,
  currentStreak: number,
  streakFreezesLeft: number,
  today = getTodayDateString(),
): { streakDays: number; usedFreeze: boolean; nextFreezesLeft: number } {
  if (!lastSessionDate) {
    return {
      streakDays: 1,
      usedFreeze: false,
      nextFreezesLeft: Math.max(0, streakFreezesLeft),
    };
  }
  if (lastSessionDate === today) {
    return {
      streakDays: Math.max(1, currentStreak),
      usedFreeze: false,
      nextFreezesLeft: Math.max(0, streakFreezesLeft),
    };
  }
  if (lastSessionDate === getDateOffsetString(1)) {
    return {
      streakDays: Math.max(1, currentStreak) + 1,
      usedFreeze: false,
      nextFreezesLeft: Math.max(0, streakFreezesLeft),
    };
  }
  // Missed exactly 1 day (last session was 2 days ago) and has a Pro Streak Freeze
  if (
    lastSessionDate === getDateOffsetString(2) &&
    currentStreak > 0 &&
    streakFreezesLeft > 0
  ) {
    return {
      streakDays: currentStreak + 1,
      usedFreeze: true,
      nextFreezesLeft: Math.max(0, streakFreezesLeft - 1),
    };
  }
  return {
    streakDays: 1,
    usedFreeze: false,
    nextFreezesLeft: Math.max(0, streakFreezesLeft),
  };
}

function parseOptionalTimestampMillis(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  if (value instanceof Timestamp) return value.toMillis();
  if (
    typeof value === "object" &&
    "toMillis" in value &&
    typeof (value as { toMillis: unknown }).toMillis === "function"
  ) {
    return (value as { toMillis: () => number }).toMillis();
  }
  if (typeof value === "number" && Number.isFinite(value) && value > 0) {
    return value;
  }
  return null;
}

function parseTimestampMillis(value: unknown): number {
  return parseOptionalTimestampMillis(value) ?? Date.now();
}

function isValidPlan(value: unknown): value is UserPlan {
  return value === "free" || value === "premium";
}

function isValidPlanType(value: unknown): value is PlanType {
  return value === "monthly" || value === "yearly" || value === "lifetime";
}

function isValidSubjectTag(value: unknown): value is SubjectTag {
  return (
    typeof value === "string" &&
    (STUDIO_CONFIG.subjectTags as readonly string[]).includes(value)
  );
}

function isValidStudyLevel(value: unknown): value is StudyLevel {
  return (
    typeof value === "string" &&
    (STUDIO_CONFIG.studyLevels as readonly string[]).includes(value)
  );
}

function normalizeUserRole(value: unknown): UserRole | null {
  if (typeof value !== "string") return null;
  const lowered = value.trim().toLowerCase();
  if (lowered === "owner" || lowered === "admin" || lowered === "student") {
    return lowered;
  }
  return null;
}

function isValidRole(value: unknown): value is UserRole {
  return normalizeUserRole(value) !== null;
}

function normalizePreferences(raw: unknown): UserPreferences {
  if (!raw || typeof raw !== "object") return { ...DEFAULT_USER_PREFERENCES };
  const p = raw as Record<string, unknown>;
  return {
    defaultPersona: isValidPersonaId(p.defaultPersona)
      ? p.defaultPersona
      : "fifth_grader",
    voiceSpeed: p.voiceSpeed === 1.15 ? 1.15 : 1,
    autoRespond: typeof p.autoRespond === "boolean" ? p.autoRespond : true,
    showDotGrid: typeof p.showDotGrid === "boolean" ? p.showDotGrid : true,
    muted: typeof p.muted === "boolean" ? p.muted : false,
  };
}

function normalizeTranscript(raw: unknown): StoredTranscriptMessage[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(
      (item): item is Record<string, unknown> =>
        Boolean(item) && typeof item === "object",
    )
    .map((item, idx) => {
      const role = item.role === "ai" ? "ai" : "student";
      const msg: StoredTranscriptMessage = {
        id: typeof item.id === "string" ? item.id : `msg-${idx}`,
        role,
        text: typeof item.text === "string" ? item.text : "",
        timestamp:
          typeof item.timestamp === "number" ? item.timestamp : Date.now(),
      };
      if (isValidPersonaId(item.persona)) {
        msg.persona = item.persona;
      }
      const jargon = item.flagged_jargon ?? item.flaggedJargon;
      if (Array.isArray(jargon) && jargon.length > 0) {
        msg.flagged_jargon = jargon.filter(
          (j): j is { term: string; reason: string } =>
            Boolean(j) &&
            typeof j === "object" &&
            typeof (j as { term?: unknown }).term === "string" &&
            typeof (j as { reason?: unknown }).reason === "string",
        );
      }
      const obs = item.whiteboard_observation ?? item.whiteboardObservation;
      if (typeof obs === "string" && obs.trim()) {
        msg.whiteboard_observation = obs.trim();
      }
      const gap = item.gap_detected ?? item.gapDetected;
      if (typeof gap === "boolean") {
        msg.gap_detected = gap;
      }
      return msg;
    });
}

function mapUserProfileDoc(
  uid: string,
  data: Record<string, unknown>,
): UserProfile {
  return {
    uid,
    displayName:
      typeof data.displayName === "string" && data.displayName.trim()
        ? data.displayName.trim()
        : "Student",
    email: typeof data.email === "string" ? data.email : "",
    photoURL: typeof data.photoURL === "string" ? data.photoURL : null,
    studyLevel: isValidStudyLevel(data.studyLevel)
      ? data.studyLevel
      : "High School / A-Level",
    role: normalizeUserRole(data.role) ?? "student",
    isSuspended: Boolean(data.isSuspended),
    isVIP: Boolean(data.isVIP),
    plan: isValidPlan(data.plan) ? data.plan : "free",
    planType: isValidPlanType(data.planType) ? data.planType : null,
    planExpiresAt: parseOptionalTimestampMillis(data.planExpiresAt),
    dailySessionsUsed:
      typeof data.dailySessionsUsed === "number" && data.dailySessionsUsed >= 0
        ? Math.round(data.dailySessionsUsed)
        : 0,
    streakFreezesLeft:
      typeof data.streakFreezesLeft === "number" && data.streakFreezesLeft >= 0
        ? Math.round(data.streakFreezesLeft)
        : 0,
    createdAt: parseTimestampMillis(data.createdAt),
    lastActiveAt: parseTimestampMillis(data.lastActiveAt),
    totalSessions:
      typeof data.totalSessions === "number" && data.totalSessions >= 0
        ? Math.round(data.totalSessions)
        : 0,
    averageClarityScore:
      typeof data.averageClarityScore === "number" &&
      Number.isFinite(data.averageClarityScore)
        ? Math.round(data.averageClarityScore)
        : 0,
    bestClarityScore:
      typeof data.bestClarityScore === "number" &&
      Number.isFinite(data.bestClarityScore)
        ? Math.round(data.bestClarityScore)
        : 0,
    streakDays:
      typeof data.streakDays === "number" && data.streakDays >= 0
        ? Math.round(data.streakDays)
        : 0,
    lastSessionDate:
      typeof data.lastSessionDate === "string" ? data.lastSessionDate : null,
    preferences: normalizePreferences(data.preferences),
  };
}

function normalizeSystemConfig(raw: unknown): SystemConfig {
  if (!raw || typeof raw !== "object") return { ...DEFAULT_SYSTEM_CONFIG };
  const d = raw as Record<string, unknown>;
  const rawFeatures =
    d.features && typeof d.features === "object"
      ? (d.features as Record<string, unknown>)
      : {};
  const rawBanner =
    d.banner && typeof d.banner === "object"
      ? (d.banner as Record<string, unknown>)
      : {};

  const bannerType: BannerType =
    rawBanner.type === "warning" || rawBanner.type === "alert"
      ? rawBanner.type
      : "info";

  return {
    maintenanceMode: Boolean(d.maintenanceMode),
    maintenanceMessage:
      typeof d.maintenanceMessage === "string" && d.maintenanceMessage.trim()
        ? d.maintenanceMessage.trim()
        : DEFAULT_SYSTEM_CONFIG.maintenanceMessage,
    features: {
      voiceMode:
        typeof rawFeatures.voiceMode === "boolean"
          ? rawFeatures.voiceMode
          : true,
      whiteboard:
        typeof rawFeatures.whiteboard === "boolean"
          ? rawFeatures.whiteboard
          : true,
      personaFifthGrader:
        typeof rawFeatures.personaFifthGrader === "boolean"
          ? rawFeatures.personaFifthGrader
          : true,
      personaExaminer:
        typeof rawFeatures.personaExaminer === "boolean"
          ? rawFeatures.personaExaminer
          : true,
    },
    banner: {
      enabled: Boolean(rawBanner.enabled),
      type: bannerType,
      message: typeof rawBanner.message === "string" ? rawBanner.message : "",
    },
    updatedAt: parseTimestampMillis(d.updatedAt),
    updatedBy: typeof d.updatedBy === "string" ? d.updatedBy : "",
  };
}

/**
 * Reads `users/{uid}` or creates a fresh 21-field RBAC + AscentLab Pro profile document on first sign-in.
 * Safely backfills pre-upgrade documents missing RBAC or plan fields to safe non-privileged defaults.
 */
export async function ensureUserProfile(
  input: CreateProfileInput,
): Promise<UserProfile> {
  const db = getFirebaseDb();
  if (!db) {
    throw new Error("Cloud Firestore is not initialized.");
  }

  const userRef = doc(db, "users", input.uid);
  const existing = await getDoc(userRef);

  if (existing.exists()) {
    const raw = existing.data() as Record<string, unknown>;
    const profile = mapUserProfileDoc(input.uid, raw);
    const shouldBeOwner = Boolean(input.isVerifiedOwner);

    const missingRbac =
      typeof raw.uid !== "string" ||
      !isValidRole(raw.role) ||
      typeof raw.isSuspended !== "boolean" ||
      typeof raw.isVIP !== "boolean" ||
      (shouldBeOwner && profile.role !== "owner");

    const missingPlanFields =
      !isValidPlan(raw.plan) ||
      !("planType" in raw) ||
      !("planExpiresAt" in raw) ||
      typeof raw.dailySessionsUsed !== "number" ||
      typeof raw.streakFreezesLeft !== "number";

    // Suspended non-owners must not attempt writes (rules reject suspended writes)
    if (!profile.isSuspended || shouldBeOwner) {
      if (missingRbac || missingPlanFields) {
        const nextRole: UserRole = shouldBeOwner
          ? "owner"
          : isValidRole(raw.role)
            ? raw.role
            : "student";
        const patch: Record<string, unknown> = {
          lastActiveAt: serverTimestamp(),
        };
        if (missingRbac) {
          patch.uid = input.uid;
          patch.role = nextRole;
          patch.isSuspended = shouldBeOwner ? false : Boolean(raw.isSuspended);
          patch.isVIP = Boolean(raw.isVIP);
        }
        // Only backfill missing plan fields to safe free defaults (never touches existing premium fields)
        if (!isValidPlan(raw.plan)) patch.plan = "free";
        if (!("planType" in raw)) patch.planType = null;
        if (!("planExpiresAt" in raw)) patch.planExpiresAt = null;
        if (typeof raw.dailySessionsUsed !== "number")
          patch.dailySessionsUsed = 0;
        if (typeof raw.streakFreezesLeft !== "number")
          patch.streakFreezesLeft = 0;

        try {
          await updateDoc(userRef, patch);
          return {
            ...profile,
            role: nextRole,
            isSuspended: shouldBeOwner ? false : profile.isSuspended,
            lastActiveAt: Date.now(),
          };
        } catch {
          // Fall through and return existing mapped profile
        }
      } else {
        void updateDoc(userRef, { lastActiveAt: serverTimestamp() }).catch(
          () => {},
        );
      }
    }

    return profile;
  }

  const studyLevel: StudyLevel = input.studyLevel ?? "High School / A-Level";
  const displayName = (
    input.displayName.trim() ||
    input.email.split("@")[0] ||
    "Student"
  ).slice(0, 120);
  const initialRole: UserRole = input.isVerifiedOwner ? "owner" : "student";

  const initialPayload = {
    uid: input.uid,
    displayName,
    email: input.email.trim().slice(0, 200),
    photoURL: input.photoURL ? input.photoURL.slice(0, 2000) : null,
    studyLevel,
    role: initialRole,
    isSuspended: false,
    isVIP: false,
    plan: "free" as UserPlan,
    planType: null,
    planExpiresAt: null,
    dailySessionsUsed: 0,
    streakFreezesLeft: 0,
    createdAt: serverTimestamp(),
    lastActiveAt: serverTimestamp(),
    totalSessions: 0,
    averageClarityScore: 0,
    bestClarityScore: 0,
    streakDays: 0,
    lastSessionDate: null,
    preferences: { ...DEFAULT_USER_PREFERENCES },
  };

  await setDoc(userRef, initialPayload);

  const now = Date.now();
  return {
    uid: input.uid,
    displayName,
    email: input.email.trim().slice(0, 200),
    photoURL: input.photoURL ? input.photoURL.slice(0, 2000) : null,
    studyLevel,
    role: initialRole,
    isSuspended: false,
    isVIP: false,
    plan: "free",
    planType: null,
    planExpiresAt: null,
    dailySessionsUsed: 0,
    streakFreezesLeft: 0,
    createdAt: now,
    lastActiveAt: now,
    totalSessions: 0,
    averageClarityScore: 0,
    bestClarityScore: 0,
    streakDays: 0,
    lastSessionDate: null,
    preferences: { ...DEFAULT_USER_PREFERENCES },
  };
}

/**
 * Single-document real-time subscription to `users/{uid}`.
 * Enables instant zero-reload AscentLab Pro unlocking when a webhook, promo code,
 * or Owner override flips `plan` to `"premium"`, plus live suspension enforcement.
 */
export function subscribeUserProfile(
  uid: string,
  onUpdate: (profile: UserProfile) => void,
  onError?: (err: Error) => void,
): () => void {
  const db = getFirebaseDb();
  if (!db) return () => {};

  const ref = doc(db, "users", uid);
  return onSnapshot(
    ref,
    (snap) => {
      if (snap.exists()) {
        onUpdate(mapUserProfileDoc(uid, snap.data() as Record<string, unknown>));
      }
    },
    (err) => {
      onError?.(err);
    },
  );
}

export async function updateUserProfileFields(
  uid: string,
  fields: {
    displayName?: string;
    studyLevel?: StudyLevel;
    photoURL?: string | null;
  },
): Promise<void> {
  const db = getFirebaseDb();
  if (!db) throw new Error("Cloud Firestore is not initialized.");

  const userRef = doc(db, "users", uid);
  await updateDoc(userRef, {
    ...fields,
    lastActiveAt: serverTimestamp(),
  });
}

export async function updateUserPreferencesInDb(
  uid: string,
  preferences: UserPreferences,
): Promise<void> {
  const db = getFirebaseDb();
  if (!db) throw new Error("Cloud Firestore is not initialized.");

  const userRef = doc(db, "users", uid);
  await updateDoc(userRef, {
    preferences,
    lastActiveAt: serverTimestamp(),
  });
}

export async function updateUserStatsInDb(
  uid: string,
  stats: {
    totalSessions: number;
    averageClarityScore: number;
    bestClarityScore: number;
    streakDays: number;
    lastSessionDate: string | null;
    dailySessionsUsed?: number;
    streakFreezesLeft?: number;
  },
): Promise<void> {
  const db = getFirebaseDb();
  if (!db) throw new Error("Cloud Firestore is not initialized.");

  const userRef = doc(db, "users", uid);
  const patch: Record<string, unknown> = {
    totalSessions: Math.max(0, Math.round(stats.totalSessions)),
    averageClarityScore: Math.max(
      0,
      Math.min(100, Math.round(stats.averageClarityScore)),
    ),
    bestClarityScore: Math.max(
      0,
      Math.min(100, Math.round(stats.bestClarityScore)),
    ),
    streakDays: Math.max(0, Math.round(stats.streakDays)),
    lastSessionDate: stats.lastSessionDate,
    lastActiveAt: serverTimestamp(),
  };

  if (typeof stats.dailySessionsUsed === "number") {
    patch.dailySessionsUsed = Math.max(0, Math.round(stats.dailySessionsUsed));
  }
  if (typeof stats.streakFreezesLeft === "number") {
    patch.streakFreezesLeft = Math.max(0, Math.round(stats.streakFreezesLeft));
  }

  await updateDoc(userRef, patch);
}

/**
 * Atomically records a daily session count increment on `users/{uid}`,
 * resetting to 1 when rolling over to a new YYYY-MM-DD date.
 */
export async function incrementDailySessionUsageInDb(
  uid: string,
  currentProfile: UserProfile,
  today = getTodayDateString(),
): Promise<{ dailySessionsUsed: number; lastSessionDate: string }> {
  const db = getFirebaseDb();
  if (!db) throw new Error("Cloud Firestore is not initialized.");

  const isSameDay = currentProfile.lastSessionDate === today;
  const nextCount = isSameDay
    ? Math.max(0, currentProfile.dailySessionsUsed) + 1
    : 1;

  await updateDoc(doc(db, "users", uid), {
    dailySessionsUsed: nextCount,
    lastSessionDate: today,
    lastActiveAt: serverTimestamp(),
  });

  return { dailySessionsUsed: nextCount, lastSessionDate: today };
}

/**
 * Bounded one-time fetch of up to 30 recent sessions ordered by `createdAt desc`.
 */
export async function fetchUserSessions(
  uid: string,
): Promise<SavedSessionRecord[]> {
  const db = getFirebaseDb();
  if (!db) return [];

  const sessionsRef = collection(db, "users", uid, "sessions");
  const q = query(
    sessionsRef,
    orderBy("createdAt", "desc"),
    limit(STUDIO_CONFIG.firestore.maxSessionsToFetch),
  );

  const snapshot = await getDocs(q);
  const results: SavedSessionRecord[] = [];

  snapshot.forEach((docSnap) => {
    const data = docSnap.data() as Record<string, unknown>;
    if (typeof data.topic !== "string" || !data.clarityReport) return;

    const persona: PersonaId = isValidPersonaId(data.persona)
      ? data.persona
      : "fifth_grader";
    const sessionMode: SessionMode | undefined =
      data.sessionMode === "oral_exam" || data.sessionMode === "standard"
        ? data.sessionMode
        : undefined;
    const customPersonaName =
      typeof data.customPersonaName === "string" &&
      data.customPersonaName.trim()
        ? data.customPersonaName.trim()
        : null;

    results.push({
      id: docSnap.id,
      topic: data.topic,
      subjectTag: isValidSubjectTag(data.subjectTag)
        ? data.subjectTag
        : inferSubjectTag(data.topic),
      persona,
      ...(sessionMode ? { sessionMode } : {}),
      ...(customPersonaName ? { customPersonaName } : {}),
      roundNumber:
        typeof data.roundNumber === "number" && data.roundNumber >= 1
          ? Math.round(data.roundNumber)
          : 1,
      createdAt: parseTimestampMillis(data.createdAt),
      durationSeconds:
        typeof data.durationSeconds === "number" ? data.durationSeconds : 0,
      transcript: normalizeTranscript(data.transcript),
      clarityReport: data.clarityReport as GradeResponse,
      whiteboardThumbnail:
        typeof data.whiteboardThumbnail === "string" &&
        data.whiteboardThumbnail.length > 0
          ? data.whiteboardThumbnail
          : null,
      source: "cloud",
    });
  });

  return results;
}

/**
 * Saves a session document under `users/{uid}/sessions/{sessionId}`.
 */
export async function saveUserSession(
  uid: string,
  input: SaveSessionInput,
): Promise<SavedSessionRecord> {
  const db = getFirebaseDb();
  if (!db) throw new Error("Cloud Firestore is not initialized.");

  const safeThumbnail =
    input.whiteboardThumbnail &&
    input.whiteboardThumbnail.length <=
      STUDIO_CONFIG.whiteboard.thumbnailMaxChars
      ? input.whiteboardThumbnail
      : null;

  const subjectTag: SubjectTag = isValidSubjectTag(input.subjectTag)
    ? input.subjectTag
    : inferSubjectTag(input.topic);

  const sessionsRef = collection(db, "users", uid, "sessions");
  const payload: Record<string, unknown> = {
    topic: input.topic.trim().slice(0, 200),
    subjectTag,
    persona: input.persona,
    roundNumber: Math.max(1, Math.round(input.roundNumber)),
    createdAt: serverTimestamp(),
    durationSeconds: Math.max(0, Math.round(input.durationSeconds)),
    transcript: input.transcript,
    clarityReport: input.clarityReport,
    whiteboardThumbnail: safeThumbnail,
  };
  if (input.sessionMode) {
    payload.sessionMode = input.sessionMode;
  }
  if (input.customPersonaName?.trim()) {
    payload.customPersonaName = input.customPersonaName.trim().slice(0, 80);
  }
  const docRef = await addDoc(sessionsRef, payload);

  return {
    id: docRef.id,
    topic: input.topic.trim().slice(0, 200),
    subjectTag,
    persona: input.persona,
    ...(input.sessionMode ? { sessionMode: input.sessionMode } : {}),
    ...(input.customPersonaName?.trim()
      ? { customPersonaName: input.customPersonaName.trim().slice(0, 80) }
      : {}),
    roundNumber: Math.max(1, Math.round(input.roundNumber)),
    createdAt: Date.now(),
    durationSeconds: Math.max(0, Math.round(input.durationSeconds)),
    transcript: input.transcript,
    clarityReport: input.clarityReport,
    whiteboardThumbnail: safeThumbnail,
    source: "cloud",
  };
}

export async function deleteUserSession(
  uid: string,
  sessionId: string,
): Promise<void> {
  const db = getFirebaseDb();
  if (!db) throw new Error("Cloud Firestore is not initialized.");
  await deleteDoc(doc(db, "users", uid, "sessions", sessionId));
}

/**
 * Personal Study Queue (`users/{uid}/savedTopics/{topicId}`), bounded to 30 items.
 */
export async function fetchUserStudyQueue(
  uid: string,
): Promise<StudyQueueItem[]> {
  const db = getFirebaseDb();
  if (!db) return [];

  const queueRef = collection(db, "users", uid, "savedTopics");
  const q = query(
    queueRef,
    orderBy("createdAt", "desc"),
    limit(STUDIO_CONFIG.firestore.maxQueueTopicsToFetch),
  );

  const snapshot = await getDocs(q);
  const items: StudyQueueItem[] = [];

  snapshot.forEach((docSnap) => {
    const data = docSnap.data() as Record<string, unknown>;
    if (typeof data.topic !== "string" || !data.topic.trim()) return;
    items.push({
      id: docSnap.id,
      topic: data.topic.trim(),
      subjectTag: isValidSubjectTag(data.subjectTag)
        ? data.subjectTag
        : inferSubjectTag(data.topic),
      notes:
        typeof data.notes === "string" && data.notes.trim()
          ? data.notes.trim()
          : undefined,
      latestClarityScore:
        typeof data.latestClarityScore === "number"
          ? Math.round(data.latestClarityScore)
          : null,
      completed: Boolean(data.completed),
      createdAt: parseTimestampMillis(data.createdAt),
      source: "cloud",
    });
  });

  return items;
}

export async function addUserStudyTopic(
  uid: string,
  input: { topic: string; subjectTag: SubjectTag; notes?: string },
): Promise<StudyQueueItem> {
  const db = getFirebaseDb();
  if (!db) throw new Error("Cloud Firestore is not initialized.");

  const cleanTopic = input.topic.trim().slice(0, 200);
  const cleanNotes = (input.notes?.trim() ?? "").slice(0, 500);

  const queueRef = collection(db, "users", uid, "savedTopics");
  const docRef = await addDoc(queueRef, {
    topic: cleanTopic,
    subjectTag: input.subjectTag,
    notes: cleanNotes || null,
    latestClarityScore: null,
    completed: false,
    createdAt: serverTimestamp(),
  });

  return {
    id: docRef.id,
    topic: cleanTopic,
    subjectTag: input.subjectTag,
    notes: cleanNotes || undefined,
    latestClarityScore: null,
    completed: false,
    createdAt: Date.now(),
    source: "cloud",
  };
}

export async function updateUserStudyTopic(
  uid: string,
  topicId: string,
  patch: {
    completed?: boolean;
    latestClarityScore?: number | null;
    subjectTag?: SubjectTag;
    notes?: string | null;
  },
): Promise<void> {
  const db = getFirebaseDb();
  if (!db) throw new Error("Cloud Firestore is not initialized.");

  const ref = doc(db, "users", uid, "savedTopics", topicId);
  await updateDoc(ref, {
    ...patch,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteUserStudyTopic(
  uid: string,
  topicId: string,
): Promise<void> {
  const db = getFirebaseDb();
  if (!db) throw new Error("Cloud Firestore is not initialized.");
  await deleteDoc(doc(db, "users", uid, "savedTopics", topicId));
}

// ============================================================================
// System Config (`system/config`) — Maintenance Mode, Feature Flags & Banner
// ============================================================================

export async function fetchSystemConfig(): Promise<SystemConfig> {
  const db = getFirebaseDb();
  if (!db) return { ...DEFAULT_SYSTEM_CONFIG };

  try {
    const snap = await getDoc(doc(db, "system", "config"));
    if (!snap.exists()) return { ...DEFAULT_SYSTEM_CONFIG };
    return normalizeSystemConfig(snap.data());
  } catch {
    return { ...DEFAULT_SYSTEM_CONFIG };
  }
}

/**
 * Single-document real-time subscription (costs 1 read on connect + 1 read only when changed).
 */
export function subscribeSystemConfig(
  onUpdate: (config: SystemConfig) => void,
): () => void {
  const db = getFirebaseDb();
  if (!db) return () => {};

  const ref = doc(db, "system", "config");
  return onSnapshot(
    ref,
    (snap) => {
      if (snap.exists()) {
        onUpdate(normalizeSystemConfig(snap.data()));
      } else {
        onUpdate({ ...DEFAULT_SYSTEM_CONFIG });
      }
    },
    () => {
      // Keep default config on transient read error
    },
  );
}

/**
 * Updates `system/config` honoring Owner vs Admin permission boundaries in firestore.rules,
 * and records an immutable audit log entry in `admin_logs`.
 */
export async function updateSystemConfigAsAdmin(
  actor: AdminActor,
  options: {
    features?: SystemFeaturesConfig;
    banner?: SystemBannerConfig;
    maintenanceMode?: boolean;
    maintenanceMessage?: string;
    auditAction: "update_features" | "update_banner" | "toggle_maintenance";
    auditDetails: string;
  },
): Promise<SystemConfig> {
  const db = getFirebaseDb();
  if (!db) throw new Error("Cloud Firestore is not initialized.");

  const ref = doc(db, "system", "config");
  const snap = await getDoc(ref);
  const current = snap.exists()
    ? normalizeSystemConfig(snap.data())
    : { ...DEFAULT_SYSTEM_CONFIG };

  const isOwner = actor.role === "owner";

  if (!snap.exists()) {
    if (!isOwner) {
      throw new Error(
        "The Owner must initialize Website Controls once before Admins can edit flags.",
      );
    }
    const nextDoc: SystemConfig = {
      maintenanceMode:
        typeof options.maintenanceMode === "boolean"
          ? options.maintenanceMode
          : current.maintenanceMode,
      maintenanceMessage: (
        options.maintenanceMessage ?? current.maintenanceMessage
      ).slice(0, 500),
      features: options.features ?? current.features,
      banner: {
        enabled: options.banner?.enabled ?? current.banner.enabled,
        type: options.banner?.type ?? current.banner.type,
        message: (options.banner?.message ?? current.banner.message).slice(
          0,
          300,
        ),
      },
      updatedAt: Date.now(),
      updatedBy: actor.email.slice(0, 200),
    };

    await setDoc(ref, {
      maintenanceMode: nextDoc.maintenanceMode,
      maintenanceMessage: nextDoc.maintenanceMessage,
      features: nextDoc.features,
      banner: nextDoc.banner,
      updatedAt: serverTimestamp(),
      updatedBy: nextDoc.updatedBy,
    });

    await recordAdminAuditLog({
      actor,
      action: options.auditAction,
      targetType: "system_config",
      targetId: "system/config",
      targetLabel: "Website Controls",
      details: options.auditDetails,
    });

    return nextDoc;
  }

  // Existing document update: non-owner Admins NEVER include maintenanceMode/maintenanceMessage
  const patch: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
    updatedBy: actor.email.slice(0, 200),
  };

  if (options.features) {
    patch.features = options.features;
  }
  if (options.banner) {
    patch.banner = {
      enabled: Boolean(options.banner.enabled),
      type: options.banner.type,
      message: options.banner.message.slice(0, 300),
    };
  }
  if (isOwner) {
    if (typeof options.maintenanceMode === "boolean") {
      patch.maintenanceMode = options.maintenanceMode;
    }
    if (typeof options.maintenanceMessage === "string") {
      patch.maintenanceMessage = options.maintenanceMessage.slice(0, 500);
    }
  } else if (
    typeof options.maintenanceMode === "boolean" ||
    typeof options.maintenanceMessage === "string"
  ) {
    throw new Error("Only the Owner can toggle Maintenance Mode.");
  }

  await updateDoc(ref, patch);

  await recordAdminAuditLog({
    actor,
    action: options.auditAction,
    targetType: "system_config",
    targetId: "system/config",
    targetLabel: "Website Controls",
    details: options.auditDetails,
  });

  return {
    maintenanceMode:
      isOwner && typeof options.maintenanceMode === "boolean"
        ? options.maintenanceMode
        : current.maintenanceMode,
    maintenanceMessage:
      isOwner && typeof options.maintenanceMessage === "string"
        ? options.maintenanceMessage.slice(0, 500)
        : current.maintenanceMessage,
    features: options.features ?? current.features,
    banner: options.banner
      ? {
          enabled: Boolean(options.banner.enabled),
          type: options.banner.type,
          message: options.banner.message.slice(0, 300),
        }
      : current.banner,
    updatedAt: Date.now(),
    updatedBy: actor.email.slice(0, 200),
  };
}

// ============================================================================
// Activity Logs (`activity_logs`) & Error Logs (`error_logs`)
// ============================================================================

export interface RecordActivityInput {
  uid: string;
  userDisplayName: string;
  userEmail: string;
  action: ActivityAction;
  topic: string;
  subjectTag?: SubjectTag;
  persona?: PersonaId | null;
  clarityScore?: number | null;
  sessionId?: string | null;
}

const VALID_ACTIVITY_ACTIONS: readonly ActivityAction[] = [
  "topic_search",
  "session_started",
  "session_completed",
  "queue_added",
];

function isValidActivityAction(value: unknown): value is ActivityAction {
  return (
    typeof value === "string" &&
    (VALID_ACTIVITY_ACTIONS as readonly string[]).includes(value)
  );
}

function mapActivityLogDoc(
  id: string,
  data: Record<string, unknown>,
): ActivityEventRecord | null {
  if (typeof data.topic !== "string" || !data.topic.trim()) return null;
  if (!isValidActivityAction(data.action)) return null;
  return {
    id,
    uid: typeof data.uid === "string" ? data.uid : "",
    userDisplayName:
      typeof data.userDisplayName === "string" && data.userDisplayName.trim()
        ? data.userDisplayName.trim()
        : "Student",
    userEmail: typeof data.userEmail === "string" ? data.userEmail : "",
    action: data.action,
    topic: data.topic.trim(),
    subjectTag: isValidSubjectTag(data.subjectTag)
      ? data.subjectTag
      : inferSubjectTag(data.topic),
    persona: isValidPersonaId(data.persona) ? data.persona : null,
    clarityScore:
      typeof data.clarityScore === "number" &&
      Number.isFinite(data.clarityScore)
        ? Math.round(data.clarityScore)
        : null,
    sessionId: typeof data.sessionId === "string" ? data.sessionId : null,
    createdAt: parseTimestampMillis(data.createdAt),
  };
}

/**
 * Appends a lightweight student learning/search event to `activity_logs`.
 */
export async function recordActivityLog(
  input: RecordActivityInput,
): Promise<void> {
  const db = getFirebaseDb();
  if (!db) return;

  const cleanTopic = input.topic.trim().slice(0, 200);
  if (!cleanTopic) return;

  const subjectTag: SubjectTag = isValidSubjectTag(input.subjectTag)
    ? input.subjectTag
    : inferSubjectTag(cleanTopic);

  const safeScore =
    typeof input.clarityScore === "number" && Number.isFinite(input.clarityScore)
      ? Math.max(0, Math.min(100, Math.round(input.clarityScore)))
      : null;

  const safePersona: PersonaId | null = isValidPersonaId(input.persona)
    ? input.persona
    : null;

  const cleanSessionId = input.sessionId?.trim().slice(0, 120) || null;

  await addDoc(collection(db, "activity_logs"), {
    uid: input.uid,
    userDisplayName: (input.userDisplayName || "Student").trim().slice(0, 120),
    userEmail: (input.userEmail || "").trim().slice(0, 200),
    action: input.action,
    topic: cleanTopic,
    subjectTag,
    persona: safePersona,
    clarityScore: safeScore,
    sessionId: cleanSessionId,
    createdAt: serverTimestamp(),
  });
}

export async function recordErrorLog(input: {
  uid: string;
  userEmail: string;
  category: ErrorLogCategory;
  message: string;
  context?: string | null;
}): Promise<void> {
  const db = getFirebaseDb();
  if (!db) return;

  const cleanMessage = input.message.trim().slice(0, 500);
  if (!cleanMessage) return;

  await addDoc(collection(db, "error_logs"), {
    uid: input.uid,
    userEmail: (input.userEmail || "").trim().slice(0, 200),
    category: input.category,
    message: cleanMessage,
    context: input.context ? input.context.trim().slice(0, 500) : null,
    createdAt: serverTimestamp(),
  });
}

// ============================================================================
// Admin Audit Logs (`admin_logs`) & Admin Queries/Moderation
// ============================================================================

export async function recordAdminAuditLog(input: {
  actor: AdminActor;
  action: AdminAuditAction;
  targetType: AdminAuditTargetType;
  targetId: string;
  targetLabel: string;
  details: string;
}): Promise<void> {
  const db = getFirebaseDb();
  if (!db) return;

  await addDoc(collection(db, "admin_logs"), {
    actorUid: input.actor.uid,
    actorEmail: input.actor.email.trim().slice(0, 200),
    actorRole: input.actor.role,
    action: input.action,
    targetType: input.targetType,
    targetId: input.targetId.trim().slice(0, 200),
    targetLabel: input.targetLabel.trim().slice(0, 200),
    details: input.details.trim().slice(0, 500),
    createdAt: serverTimestamp(),
  });
}

export interface PaginatedUsersResult {
  users: UserProfile[];
  lastCursor: QueryDocumentSnapshot<DocumentData> | null;
  hasMore: boolean;
}

/**
 * Paginated one-time fetch of users ordered by `lastActiveAt desc` (Spark-friendly).
 */
export async function fetchUsersPageForAdmin(
  pageSize = 25,
  cursor?: QueryDocumentSnapshot<DocumentData> | null,
): Promise<PaginatedUsersResult> {
  const db = getFirebaseDb();
  if (!db) return { users: [], lastCursor: null, hasMore: false };

  const constraints = [
    orderBy("lastActiveAt", "desc"),
    ...(cursor ? [startAfter(cursor)] : []),
    limit(pageSize + 1),
  ];

  const snapshot = await getDocs(query(collection(db, "users"), ...constraints));
  const docs = snapshot.docs;
  const hasMore = docs.length > pageSize;
  const slice = hasMore ? docs.slice(0, pageSize) : docs;

  const users = slice.map((docSnap) =>
    mapUserProfileDoc(docSnap.id, docSnap.data() as Record<string, unknown>),
  );

  return {
    users,
    lastCursor: slice.length > 0 ? slice[slice.length - 1] : null,
    hasMore,
  };
}

/**
 * Bounded one-time fetch of recent activity logs for Overview KPIs & exports.
 */
export async function fetchActivityLogsForAdmin(
  maxItems: number = STUDIO_CONFIG.firestore.maxAdminEventsToFetch,
): Promise<ActivityEventRecord[]> {
  const db = getFirebaseDb();
  if (!db) return [];

  const q = query(
    collection(db, "activity_logs"),
    orderBy("createdAt", "desc"),
    limit(maxItems),
  );
  const snapshot = await getDocs(q);
  const events: ActivityEventRecord[] = [];
  snapshot.forEach((docSnap) => {
    const mapped = mapActivityLogDoc(
      docSnap.id,
      docSnap.data() as Record<string, unknown>,
    );
    if (mapped) events.push(mapped);
  });
  return events;
}

/**
 * Lightweight bounded live radar subscription (mounted ONLY while an Admin views Tab 1).
 */
export function subscribeActivityLogsForAdmin(
  maxItems: number,
  onUpdate: (events: ActivityEventRecord[]) => void,
  onError?: (err: Error) => void,
): () => void {
  const db = getFirebaseDb();
  if (!db) return () => {};

  const q = query(
    collection(db, "activity_logs"),
    orderBy("createdAt", "desc"),
    limit(maxItems),
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const events: ActivityEventRecord[] = [];
      snapshot.forEach((docSnap) => {
        const mapped = mapActivityLogDoc(
          docSnap.id,
          docSnap.data() as Record<string, unknown>,
        );
        if (mapped) events.push(mapped);
      });
      onUpdate(events);
    },
    (err) => {
      onError?.(err);
    },
  );
}

const VALID_ERROR_CATEGORIES: readonly ErrorLogCategory[] = [
  "ai_api",
  "voice_recognition",
  "tts",
  "whiteboard",
  "session_abandoned",
  "firestore",
  "other",
];

export async function fetchErrorLogsForAdmin(
  maxItems: number = STUDIO_CONFIG.firestore.maxAdminErrorsToFetch,
): Promise<ErrorLogRecord[]> {
  const db = getFirebaseDb();
  if (!db) return [];

  const q = query(
    collection(db, "error_logs"),
    orderBy("createdAt", "desc"),
    limit(maxItems),
  );
  const snapshot = await getDocs(q);
  const items: ErrorLogRecord[] = [];

  snapshot.forEach((docSnap) => {
    const d = docSnap.data() as Record<string, unknown>;
    if (typeof d.message !== "string") return;
    const category: ErrorLogCategory =
      typeof d.category === "string" &&
      (VALID_ERROR_CATEGORIES as readonly string[]).includes(d.category)
        ? (d.category as ErrorLogCategory)
        : "other";

    items.push({
      id: docSnap.id,
      uid: typeof d.uid === "string" ? d.uid : "",
      userEmail: typeof d.userEmail === "string" ? d.userEmail : "",
      category,
      message: d.message,
      context: typeof d.context === "string" ? d.context : null,
      createdAt: parseTimestampMillis(d.createdAt),
    });
  });

  return items;
}

export async function fetchAdminAuditLogsForAdmin(
  maxItems: number = STUDIO_CONFIG.firestore.maxAdminAuditLogsToFetch,
): Promise<AdminAuditLogRecord[]> {
  const db = getFirebaseDb();
  if (!db) return [];

  const q = query(
    collection(db, "admin_logs"),
    orderBy("createdAt", "desc"),
    limit(maxItems),
  );
  const snapshot = await getDocs(q);
  const items: AdminAuditLogRecord[] = [];

  snapshot.forEach((docSnap) => {
    const d = docSnap.data() as Record<string, unknown>;
    items.push({
      id: docSnap.id,
      actorUid: typeof d.actorUid === "string" ? d.actorUid : "",
      actorEmail: typeof d.actorEmail === "string" ? d.actorEmail : "",
      actorRole: d.actorRole === "owner" ? "owner" : "admin",
      action: (typeof d.action === "string"
        ? d.action
        : "update_features") as AdminAuditAction,
      targetType:
        d.targetType === "session" ||
        d.targetType === "system_config" ||
        d.targetType === "promo_code"
          ? d.targetType
          : "user",
      targetId: typeof d.targetId === "string" ? d.targetId : "",
      targetLabel: typeof d.targetLabel === "string" ? d.targetLabel : "",
      details: typeof d.details === "string" ? d.details : "",
      createdAt: parseTimestampMillis(d.createdAt),
    });
  });

  return items;
}

async function callAdminManageUserApi(payload: {
  targetUid: string;
  action: AdminAuditAction;
  patch?: Record<string, unknown>;
  details?: string;
}): Promise<{
  handled: boolean;
  updatedFields?: Record<string, unknown>;
}> {
  const auth = getFirebaseAuth();
  const currentUser = auth?.currentUser;
  if (!currentUser) {
    throw new Error("Your sign-in session expired. Please refresh and sign in again.");
  }

  const idToken = await currentUser.getIdToken();
  const res = await fetch("/api/admin/manage-user", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify(payload),
  });

  // 503 means local dev without FIREBASE_SERVICE_ACCOUNT_JSON — allow safe client fallback
  if (res.status === 503) {
    return { handled: false };
  }

  const data = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    error?: string;
    updatedFields?: Record<string, unknown>;
  };

  if (!res.ok || !data.ok) {
    throw new Error(
      data.error || `Could not save change to Cloud Firestore (HTTP ${res.status}).`,
    );
  }

  return { handled: true, updatedFields: data.updatedFields };
}

/**
 * Moderates a target user document (suspend, VIP, reset streak, or Owner-only role change)
 * and appends an immutable entry in `admin_logs`.
 * Routes through verified server-side `/api/admin/manage-user` first so legacy or
 * manually edited user docs are automatically normalized and updated reliably.
 */
export async function moderateUserAsAdmin(
  actor: AdminActor,
  targetUser: UserProfile,
  patch: {
    role?: "student" | "admin";
    isSuspended?: boolean;
    isVIP?: boolean;
    streakDays?: number;
    lastSessionDate?: string | null;
  },
  auditAction: AdminAuditAction,
  details: string,
): Promise<Partial<UserProfile>> {
  const isOwnerSelfVip =
    actor.role === "owner" &&
    targetUser.role === "owner" &&
    auditAction === "toggle_vip" &&
    patch.role === undefined &&
    patch.isSuspended === undefined;

  if (targetUser.role === "owner" && !isOwnerSelfVip) {
    throw new Error("The Owner account cannot be modified here.");
  }
  if (actor.role !== "owner" && targetUser.role !== "student") {
    throw new Error("Admins can only moderate Student accounts.");
  }
  if (actor.role !== "owner" && patch.role !== undefined) {
    throw new Error("Only the Owner can promote or demote Admin roles.");
  }

  const apiResult = await callAdminManageUserApi({
    targetUid: targetUser.uid,
    action: auditAction,
    patch,
    details,
  });
  if (apiResult.handled) {
    return (apiResult.updatedFields ?? patch) as Partial<UserProfile>;
  }

  const db = getFirebaseDb();
  if (!db) throw new Error("Cloud Firestore is not initialized.");

  const updatePayload: Record<string, unknown> = {
    uid: targetUser.uid,
    role: patch.role ?? targetUser.role,
    isSuspended: patch.isSuspended ?? targetUser.isSuspended,
    isVIP: patch.isVIP ?? targetUser.isVIP,
    lastActiveAt: serverTimestamp(),
    // Preserve/backfill AscentLab Pro fields cleanly for pre-upgrade legacy docs (unchanged keys are ignored by diff())
    plan: targetUser.plan,
    planType: targetUser.planType,
    planExpiresAt:
      targetUser.planExpiresAt !== null
        ? Timestamp.fromMillis(targetUser.planExpiresAt)
        : null,
    dailySessionsUsed: Math.max(0, Math.round(targetUser.dailySessionsUsed)),
    streakFreezesLeft: Math.max(0, Math.round(targetUser.streakFreezesLeft)),
  };
  if (patch.streakDays !== undefined)
    updatePayload.streakDays = Math.max(0, Math.round(patch.streakDays));
  if (patch.lastSessionDate !== undefined)
    updatePayload.lastSessionDate = patch.lastSessionDate;

  await updateDoc(doc(db, "users", targetUser.uid), updatePayload);

  await recordAdminAuditLog({
    actor,
    action: auditAction,
    targetType: "user",
    targetId: targetUser.uid,
    targetLabel: targetUser.email || targetUser.displayName,
    details,
  });

  return patch;
}

/**
 * Clears a stuck/unwanted session on a student account and records an immutable audit log.
 */
export async function clearStudentSessionAsAdmin(
  actor: AdminActor,
  targetUser: UserProfile,
  session: SavedSessionRecord,
): Promise<void> {
  if (actor.role !== "owner" && targetUser.role !== "student") {
    throw new Error("Admins can only clear sessions on Student accounts.");
  }

  const details = `Cleared Round ${session.roundNumber} session ("${session.topic}", score ${session.clarityReport.clarity_score}/100).`;
  const apiResult = await callAdminManageUserApi({
    targetUid: targetUser.uid,
    action: "clear_session",
    patch: { sessionId: session.id },
    details,
  });
  if (apiResult.handled) return;

  const db = getFirebaseDb();
  if (!db) throw new Error("Cloud Firestore is not initialized.");

  await deleteDoc(doc(db, "users", targetUser.uid, "sessions", session.id));

  await recordAdminAuditLog({
    actor,
    action: "clear_session",
    targetType: "session",
    targetId: `${targetUser.uid}/sessions/${session.id}`,
    targetLabel: `${targetUser.email || targetUser.displayName} — ${session.topic}`,
    details,
  });
}

// ============================================================================
// AscentLab Pro Monetization — Payments, Promo Codes & Owner Manual Override
// ============================================================================

const VALID_PAYMENT_PROVIDERS: readonly PaymentProvider[] = [
  "polar",
  "payme",
  "click",
  "paddle",
  "stripe",
  "test",
  "promo",
  "manual",
];

const VALID_PAYMENT_STATUSES: readonly PaymentStatus[] = [
  "pending",
  "paid",
  "failed",
  "refunded",
];

function mapPaymentDoc(
  id: string,
  d: Record<string, unknown>,
): PaymentRecord | null {
  if (typeof d.uid !== "string" || !d.uid) return null;
  const provider: PaymentProvider =
    typeof d.provider === "string" &&
    (VALID_PAYMENT_PROVIDERS as readonly string[]).includes(d.provider)
      ? (d.provider as PaymentProvider)
      : "test";
  const status: PaymentStatus =
    typeof d.status === "string" &&
    (VALID_PAYMENT_STATUSES as readonly string[]).includes(d.status)
      ? (d.status as PaymentStatus)
      : "pending";
  const currency: PaymentCurrency = d.currency === "UZS" ? "UZS" : "USD";
  const planType: PlanType = isValidPlanType(d.planType)
    ? d.planType
    : "monthly";

  return {
    id,
    uid: d.uid,
    email: typeof d.email === "string" ? d.email : "",
    amount:
      typeof d.amount === "number" && Number.isFinite(d.amount) ? d.amount : 0,
    currency,
    provider,
    status,
    planType,
    providerTransactionId:
      typeof d.providerTransactionId === "string"
        ? d.providerTransactionId
        : null,
    promoCode: typeof d.promoCode === "string" ? d.promoCode : null,
    createdAt: parseTimestampMillis(d.createdAt),
    paidAt: parseOptionalTimestampMillis(d.paidAt),
  };
}

function mapPromoCodeDoc(
  docId: string,
  d: Record<string, unknown>,
): PromoCodeRecord {
  return {
    code: typeof d.code === "string" && d.code.trim() ? d.code.trim() : docId,
    durationDays:
      typeof d.durationDays === "number" && d.durationDays >= 1
        ? Math.round(d.durationDays)
        : 30,
    planType: isValidPlanType(d.planType) ? d.planType : "monthly",
    maxUses:
      typeof d.maxUses === "number" && d.maxUses >= 1
        ? Math.round(d.maxUses)
        : 1,
    usedCount:
      typeof d.usedCount === "number" && d.usedCount >= 0
        ? Math.round(d.usedCount)
        : 0,
    active: Boolean(d.active),
    note: typeof d.note === "string" && d.note.trim() ? d.note.trim() : null,
    createdBy: typeof d.createdBy === "string" ? d.createdBy : "",
    createdAt: parseTimestampMillis(d.createdAt),
  };
}

/**
 * Fetches a signed-in user's own payment history (bounded, no composite index needed).
 */
export async function fetchUserPayments(uid: string): Promise<PaymentRecord[]> {
  const db = getFirebaseDb();
  if (!db) return [];

  const q = query(
    collection(db, "payments"),
    where("uid", "==", uid),
    limit(STUDIO_CONFIG.firestore.maxUserPaymentsToFetch),
  );
  const snapshot = await getDocs(q);
  const items: PaymentRecord[] = [];
  snapshot.forEach((docSnap) => {
    const mapped = mapPaymentDoc(
      docSnap.id,
      docSnap.data() as Record<string, unknown>,
    );
    if (mapped) items.push(mapped);
  });
  return items.sort((a, b) => b.createdAt - a.createdAt);
}

/**
 * Owner-only bounded fetch of all platform payments ordered by `createdAt desc`.
 */
export async function fetchAllPaymentsForOwner(
  maxItems: number = STUDIO_CONFIG.firestore.maxAdminPaymentsToFetch,
): Promise<PaymentRecord[]> {
  const db = getFirebaseDb();
  if (!db) return [];

  const q = query(
    collection(db, "payments"),
    orderBy("createdAt", "desc"),
    limit(maxItems),
  );
  const snapshot = await getDocs(q);
  const items: PaymentRecord[] = [];
  snapshot.forEach((docSnap) => {
    const mapped = mapPaymentDoc(
      docSnap.id,
      docSnap.data() as Record<string, unknown>,
    );
    if (mapped) items.push(mapped);
  });
  return items;
}

/**
 * Owner-only bounded fetch of promo/activation codes ordered by `createdAt desc`.
 */
export async function fetchPromoCodesForOwner(
  maxItems: number = STUDIO_CONFIG.firestore.maxAdminPromoCodesToFetch,
): Promise<PromoCodeRecord[]> {
  const db = getFirebaseDb();
  if (!db) return [];

  const q = query(
    collection(db, "promo_codes"),
    orderBy("createdAt", "desc"),
    limit(maxItems),
  );
  const snapshot = await getDocs(q);
  const items: PromoCodeRecord[] = [];
  snapshot.forEach((docSnap) => {
    items.push(
      mapPromoCodeDoc(docSnap.id, docSnap.data() as Record<string, unknown>),
    );
  });
  return items;
}

/**
 * Owner-only promo code generator (`promo_codes/{CODE}`) + immutable audit log.
 */
export async function createPromoCodeAsOwner(
  actor: AdminActor,
  input: {
    code: string;
    durationDays: number;
    planType: PlanType;
    maxUses: number;
    note?: string | null;
  },
): Promise<PromoCodeRecord> {
  const db = getFirebaseDb();
  if (!db) throw new Error("Cloud Firestore is not initialized.");
  if (actor.role !== "owner") {
    throw new Error("Only the Owner can generate promo codes.");
  }

  const normalizedCode = input.code
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, "");
  if (normalizedCode.length < 3 || normalizedCode.length > 40) {
    throw new Error(
      "Promo code must be 3 to 40 letters, numbers, hyphens, or underscores.",
    );
  }

  const ref = doc(db, "promo_codes", normalizedCode);
  const existing = await getDoc(ref);
  if (existing.exists()) {
    throw new Error(`Promo code "${normalizedCode}" already exists.`);
  }

  const durationDays = Math.max(
    1,
    Math.min(36500, Math.round(input.durationDays)),
  );
  const maxUses = Math.max(1, Math.min(100000, Math.round(input.maxUses)));
  const cleanNote = input.note?.trim() ? input.note.trim().slice(0, 200) : null;

  await setDoc(ref, {
    code: normalizedCode,
    durationDays,
    planType: input.planType,
    maxUses,
    usedCount: 0,
    active: true,
    note: cleanNote,
    createdBy: actor.email.trim().slice(0, 200),
    createdAt: serverTimestamp(),
  });

  await recordAdminAuditLog({
    actor,
    action: "create_promo_code",
    targetType: "promo_code",
    targetId: normalizedCode,
    targetLabel: normalizedCode,
    details: `Created ${input.planType} promo code (${durationDays} days, max ${maxUses} uses).`,
  });

  return {
    code: normalizedCode,
    durationDays,
    planType: input.planType,
    maxUses,
    usedCount: 0,
    active: true,
    note: cleanNote,
    createdBy: actor.email.trim().slice(0, 200),
    createdAt: Date.now(),
  };
}

/**
 * Owner-only toggle to pause or re-enable an existing promo code.
 */
export async function togglePromoCodeAsOwner(
  actor: AdminActor,
  code: string,
  active: boolean,
): Promise<void> {
  const db = getFirebaseDb();
  if (!db) throw new Error("Cloud Firestore is not initialized.");
  if (actor.role !== "owner") {
    throw new Error("Only the Owner can modify promo codes.");
  }

  await updateDoc(doc(db, "promo_codes", code), { active });

  await recordAdminAuditLog({
    actor,
    action: "toggle_promo_code",
    targetType: "promo_code",
    targetId: code,
    targetLabel: code,
    details: active ? `Activated promo code "${code}".` : `Deactivated promo code "${code}".`,
  });
}

/**
 * Owner-only deletion of a promo code + immutable audit log.
 */
export async function deletePromoCodeAsOwner(
  actor: AdminActor,
  code: string,
): Promise<void> {
  const db = getFirebaseDb();
  if (!db) throw new Error("Cloud Firestore is not initialized.");
  if (actor.role !== "owner") {
    throw new Error("Only the Owner can delete promo codes.");
  }

  await deleteDoc(doc(db, "promo_codes", code));

  await recordAdminAuditLog({
    actor,
    action: "delete_promo_code",
    targetType: "promo_code",
    targetId: code,
    targetLabel: code,
    details: `Deleted promo code "${code}".`,
  });
}

/**
 * Owner-only manual AscentLab Pro grant or revocation from the Student Inspector Drawer.
 * Updates `plan`, `planType`, `planExpiresAt`, and `streakFreezesLeft` and writes an immutable audit log.
 */
export async function setUserPlanAsOwner(
  actor: AdminActor,
  targetUser: UserProfile,
  input:
    | {
        plan: "premium";
        planType: PlanType;
        durationDays: number | null; // null = lifetime
      }
    | {
        plan: "free";
      },
): Promise<{
  plan: UserPlan;
  planType: PlanType | null;
  planExpiresAt: number | null;
  streakFreezesLeft: number;
}> {
  if (actor.role !== "owner") {
    throw new Error("Only the Owner can grant or revoke AscentLab Pro plans.");
  }

  const apiResult = await callAdminManageUserApi({
    targetUid: targetUser.uid,
    action: input.plan === "premium" ? "grant_pro" : "revoke_pro",
    patch:
      input.plan === "premium"
        ? {
            plan: "premium",
            planType: input.planType,
            durationDays: input.durationDays,
          }
        : { plan: "free" },
  });

  if (apiResult.handled && apiResult.updatedFields) {
    const f = apiResult.updatedFields;
    return {
      plan: f.plan === "premium" ? "premium" : "free",
      planType: isValidPlanType(f.planType) ? f.planType : null,
      planExpiresAt:
        typeof f.planExpiresAt === "number" ? f.planExpiresAt : null,
      streakFreezesLeft:
        typeof f.streakFreezesLeft === "number" ? f.streakFreezesLeft : 0,
    };
  }

  const db = getFirebaseDb();
  if (!db) throw new Error("Cloud Firestore is not initialized.");

  if (input.plan === "premium") {
    const expiresMs =
      input.planType === "lifetime" || input.durationDays === null
        ? null
        : Date.now() + Math.max(1, input.durationDays) * 24 * 60 * 60 * 1000;
    const freezes = STUDIO_CONFIG.monetization.proLimits.monthlyStreakFreezes;

    await updateDoc(doc(db, "users", targetUser.uid), {
      uid: targetUser.uid,
      role: targetUser.role,
      plan: "premium",
      planType: input.planType,
      planExpiresAt: expiresMs !== null ? Timestamp.fromMillis(expiresMs) : null,
      streakFreezesLeft: Math.max(targetUser.streakFreezesLeft, freezes),
      dailySessionsUsed: Math.max(0, Math.round(targetUser.dailySessionsUsed)),
      lastActiveAt: serverTimestamp(),
    });

    const expiryLabel =
      expiresMs !== null
        ? new Date(expiresMs).toISOString().slice(0, 10)
        : "never (Lifetime)";

    await recordAdminAuditLog({
      actor,
      action: "grant_pro",
      targetType: "user",
      targetId: targetUser.uid,
      targetLabel: targetUser.email || targetUser.displayName,
      details: `Granted AscentLab Pro (${input.planType}, expires ${expiryLabel}).`,
    });

    return {
      plan: "premium",
      planType: input.planType,
      planExpiresAt: expiresMs,
      streakFreezesLeft: Math.max(targetUser.streakFreezesLeft, freezes),
    };
  }

  await updateDoc(doc(db, "users", targetUser.uid), {
    uid: targetUser.uid,
    role: targetUser.role,
    plan: "free",
    planType: null,
    planExpiresAt: null,
    streakFreezesLeft: 0,
    dailySessionsUsed: Math.max(0, Math.round(targetUser.dailySessionsUsed)),
    lastActiveAt: serverTimestamp(),
  });

  await recordAdminAuditLog({
    actor,
    action: "revoke_pro",
    targetType: "user",
    targetId: targetUser.uid,
    targetLabel: targetUser.email || targetUser.displayName,
    details: "Revoked AscentLab Pro and reverted account to Free plan.",
  });

  return {
    plan: "free",
    planType: null,
    planExpiresAt: null,
    streakFreezesLeft: 0,
  };
}

/**
 * Fetches all currently assigned custom titles keyed by uid for `/admin` views.
 */
export async function fetchCustomTitlesForAdmin(): Promise<
  Record<string, CustomTitle>
> {
  const auth = getFirebaseAuth();
  const currentUser = auth?.currentUser;
  if (!currentUser) return {};
  try {
    const token = await currentUser.getIdToken();
    const res = await fetch("/api/admin/titles", {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    if (!res.ok) return {};
    const data = (await res.json()) as {
      titles?: Record<string, unknown>;
    };
    const out: Record<string, CustomTitle> = {};
    if (data.titles && typeof data.titles === "object") {
      for (const [uid, raw] of Object.entries(data.titles)) {
        const parsed = parseCustomTitle(raw);
        if (parsed) out[uid] = parsed;
      }
    }
    return out;
  } catch {
    return {};
  }
}

/**
 * Grants, updates, or removes a custom shining title for a student (Admin & Owner).
 */
export async function setUserCustomTitleAsAdmin(
  actor: AdminActor,
  targetUser: UserProfile,
  customTitle: CustomTitle | null,
): Promise<CustomTitle | null> {
  if (actor.role !== "owner" && actor.role !== "admin") {
    throw new Error("Only verified Admins or the Owner can assign custom titles.");
  }
  const auth = getFirebaseAuth();
  const currentUser = auth?.currentUser;
  if (!currentUser) {
    throw new Error("Sign in to your Admin or Owner account to assign titles.");
  }

  const token = await currentUser.getIdToken();
  const res = await fetch("/api/admin/manage-user", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      targetUid: targetUser.uid,
      action: customTitle ? "set_custom_title" : "remove_custom_title",
      patch: { customTitle },
    }),
  });

  const data = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    error?: string;
    customTitle?: unknown;
  };
  if (!res.ok || !data.ok) {
    throw new Error(
      data.error || "Could not update custom title right now. Please try again.",
    );
  }
  return parseCustomTitle(data.customTitle);
}
