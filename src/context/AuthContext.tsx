"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from "firebase/auth";
import { STUDIO_CONFIG } from "@/config/studioConfig";
import {
  canAccessAdminPanel,
  isOwnerEmail,
  resolveUserRole,
} from "@/lib/admin";
import {
  createGoogleAuthProvider,
  getFirebaseAuth,
  isFirebaseConfigured,
} from "@/lib/firebase";
import {
  addUserStudyTopic,
  computeNextStreakWithFreeze,
  deleteUserSession,
  deleteUserStudyTopic,
  ensureUserProfile,
  fetchUserSessions,
  fetchUserStudyQueue,
  getTodayDateString,
  incrementDailySessionUsageInDb,
  recordActivityLog,
  recordErrorLog,
  saveUserSession,
  subscribeSystemConfig,
  subscribeUserProfile,
  updateUserPreferencesInDb,
  updateUserProfileFields,
  updateUserStatsInDb,
  updateUserStudyTopic,
  type SaveSessionInput,
} from "@/lib/db";
import {
  clearAllSessions,
  deleteSessionRecord,
  getServerDailyUsageSnapshot,
  getServerPrefsSnapshot,
  getServerQueueSnapshot,
  getServerSessionsSnapshot,
  incrementLocalDailyUsage,
  loadLocalDailyUsage,
  loadLocalPreferences,
  loadLocalQueue,
  loadSavedSessions,
  saveLocalPreferences,
  saveLocalQueue,
  saveSessionRecord,
  subscribeLocalStore,
} from "@/lib/storage";
import { parseCustomTitle } from "@/lib/titles";
import {
  DEFAULT_PUBLIC_PROFILE_META,
  DEFAULT_SYSTEM_CONFIG,
  type ActivityAction,
  type ErrorLogCategory,
  type PersonaId,
  type PublicProfileMeta,
  type SavedSessionRecord,
  type StudyLevel,
  type StudyQueueItem,
  type SubjectTag,
  type SystemConfig,
  type UserPreferences,
  type UserProfile,
  type UserRole,
} from "@/lib/types";
import { useToast } from "./ToastContext";

export function formatFirebaseAuthError(err: unknown): string {
  const code =
    err && typeof err === "object" && "code" in err
      ? String((err as { code?: unknown }).code ?? "")
      : "";

  switch (code) {
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
      return "Incorrect email or password. Double-check your details or create a new account.";
    case "auth/email-already-in-use":
      return "An account with this email already exists. Try signing in instead.";
    case "auth/invalid-email":
      return "Please enter a valid email address.";
    case "auth/weak-password":
      return "Password is too weak. Use at least 6 characters with letters and numbers.";
    case "auth/popup-closed-by-user":
    case "auth/cancelled-popup-request":
      return "Google sign-in window was closed before completing. Try again whenever you're ready.";
    case "auth/popup-blocked":
      return "Your browser blocked the Google sign-in popup. Allow popups for this site or sign in with email.";
    case "auth/unauthorized-domain":
      return "This domain isn't authorized in Firebase Auth yet. Add it in Firebase Console → Authentication → Settings → Authorized domains.";
    case "auth/operation-not-allowed":
      return "This sign-in provider isn't enabled yet in Firebase Console → Authentication → Sign-in method.";
    case "auth/network-request-failed":
      return "Network error contacting Firebase. Check your connection and try again.";
    case "auth/too-many-requests":
      return "Too many attempts. Please wait a minute before trying again.";
    default:
      if (err instanceof Error && err.message) {
        return err.message;
      }
      return "Authentication failed. Please try again.";
  }
}

function createLocalId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function calculateStatsFromSessions(
  allSessions: SavedSessionRecord[],
  prevProfile: UserProfile,
): {
  totalSessions: number;
  averageClarityScore: number;
  bestClarityScore: number;
  streakDays: number;
  lastSessionDate: string | null;
  dailySessionsUsed: number;
  streakFreezesLeft?: number;
  usedStreakFreeze: boolean;
} {
  if (allSessions.length === 0) {
    return {
      totalSessions: 0,
      averageClarityScore: 0,
      bestClarityScore: 0,
      streakDays: 0,
      lastSessionDate: null,
      dailySessionsUsed: prevProfile.dailySessionsUsed,
      usedStreakFreeze: false,
    };
  }
  const scores = allSessions.map((s) => s.clarityReport.clarity_score);
  const sum = scores.reduce((acc, v) => acc + v, 0);
  const avg = Math.round(sum / scores.length);
  const best = Math.max(...scores);
  const today = getTodayDateString();
  const streakOutcome = computeNextStreakWithFreeze(
    prevProfile.lastSessionDate,
    prevProfile.streakDays,
    prevProfile.streakFreezesLeft,
    today,
  );
  const nextDailyUsed =
    prevProfile.lastSessionDate === today
      ? Math.max(1, prevProfile.dailySessionsUsed)
      : 1;

  return {
    totalSessions: Math.max(allSessions.length, prevProfile.totalSessions),
    averageClarityScore: avg,
    bestClarityScore: Math.max(best, prevProfile.bestClarityScore),
    streakDays: streakOutcome.streakDays,
    lastSessionDate: today,
    dailySessionsUsed: nextDailyUsed,
    ...(streakOutcome.usedFreeze
      ? { streakFreezesLeft: streakOutcome.nextFreezesLeft }
      : {}),
    usedStreakFreeze: streakOutcome.usedFreeze,
  };
}

interface SignUpParams {
  fullName: string;
  email: string;
  password: string;
  studyLevel: StudyLevel;
}

interface UpdateAccountProfileFields {
  displayName: string;
  studyLevel: StudyLevel;
  username?: string;
  bio?: string;
  showOnLeaderboard?: boolean;
  photoAction?: "keep" | "upload" | "preset" | "google" | "initials";
  customPhotoURL?: string | null;
}

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  publicProfile: PublicProfileMeta;
  effectivePhotoURL: string | null;
  role: UserRole;
  isOwner: boolean;
  isAdmin: boolean;
  isSuspended: boolean;
  isVIP: boolean;
  justUpgradedToPro: boolean;
  dismissUpgradeCelebration: () => void;
  dailySessionsUsedToday: number;
  consumeDailySession: () => Promise<void>;
  systemConfig: SystemConfig;
  preferences: UserPreferences;
  sessions: SavedSessionRecord[];
  studyQueue: StudyQueueItem[];
  isConfigured: boolean;
  isAuthLoading: boolean;
  isDataLoading: boolean;

  signInWithGoogle: () => Promise<User>;
  signInWithEmail: (email: string, password: string) => Promise<User>;
  signUpWithEmail: (params: SignUpParams) => Promise<User>;
  sendResetEmail: (email: string) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  logout: () => Promise<void>;

  refreshCloudData: () => Promise<void>;
  updatePreferences: (patch: Partial<UserPreferences>) => Promise<void>;
  updateAccountProfile: (fields: UpdateAccountProfileFields) => Promise<void>;

  trackActivity: (input: {
    action: ActivityAction;
    topic: string;
    subjectTag?: SubjectTag;
    persona?: PersonaId | null;
    clarityScore?: number | null;
    sessionId?: string | null;
  }) => void;
  reportError: (
    category: ErrorLogCategory,
    message: string,
    context?: string | null,
  ) => void;

  recordCompletedSession: (
    input: SaveSessionInput,
  ) => Promise<SavedSessionRecord>;
  removeSession: (session: SavedSessionRecord) => Promise<void>;
  clearGuestSessions: () => void;

  addStudyTopic: (input: {
    topic: string;
    subjectTag: SubjectTag;
    notes?: string;
  }) => Promise<StudyQueueItem>;
  toggleStudyTopicCompleted: (item: StudyQueueItem) => Promise<void>;
  removeStudyTopic: (item: StudyQueueItem) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const { showToast } = useToast();

  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [publicProfile, setPublicProfile] = useState<PublicProfileMeta>(
    DEFAULT_PUBLIC_PROFILE_META,
  );
  const [systemConfig, setSystemConfig] = useState<SystemConfig>(
    DEFAULT_SYSTEM_CONFIG,
  );
  const [cloudSessions, setCloudSessions] = useState<SavedSessionRecord[]>([]);
  const [cloudQueue, setCloudQueue] = useState<StudyQueueItem[]>([]);
  const [isAuthLoading, setIsAuthLoading] = useState<boolean>(
    isFirebaseConfigured,
  );
  const [isDataLoading, setIsDataLoading] = useState<boolean>(false);
  const [justUpgradedToPro, setJustUpgradedToPro] = useState<boolean>(false);
  const prevPlanRef = useRef<"free" | "premium" | null>(null);

  const localSessions = useSyncExternalStore(
    subscribeLocalStore,
    loadSavedSessions,
    getServerSessionsSnapshot,
  );
  const localQueue = useSyncExternalStore(
    subscribeLocalStore,
    loadLocalQueue,
    getServerQueueSnapshot,
  );
  const localPreferences = useSyncExternalStore(
    subscribeLocalStore,
    loadLocalPreferences,
    getServerPrefsSnapshot,
  );
  const localDailyUsage = useSyncExternalStore(
    subscribeLocalStore,
    loadLocalDailyUsage,
    getServerDailyUsageSnapshot,
  );

  const pendingSignupMetaRef = useRef<{
    displayName?: string;
    studyLevel?: StudyLevel;
  } | null>(null);

  const hydrateCloudAccount = useCallback(
    async (firebaseUser: User) => {
      setIsDataLoading(true);
      try {
        const pendingMeta = pendingSignupMetaRef.current;
        pendingSignupMetaRef.current = null;

        const isVerifiedOwner = Boolean(
          firebaseUser.emailVerified && isOwnerEmail(firebaseUser.email),
        );

        const ensuredProfile = await ensureUserProfile({
          uid: firebaseUser.uid,
          displayName:
            pendingMeta?.displayName ||
            firebaseUser.displayName ||
            firebaseUser.email?.split("@")[0] ||
            "Student",
          email: firebaseUser.email ?? "",
          photoURL: firebaseUser.photoURL ?? null,
          studyLevel: pendingMeta?.studyLevel,
          isVerifiedOwner,
        });

        // If suspended (and not Owner), stop hydration here so the Account Suspended gate takes over
        if (ensuredProfile.isSuspended && !isVerifiedOwner) {
          setProfile(ensuredProfile);
          setCloudSessions([]);
          setCloudQueue([]);
          return;
        }

        const [fetchedSessions, fetchedQueue, fetchedPublic] = await Promise.all([
          fetchUserSessions(firebaseUser.uid),
          fetchUserStudyQueue(firebaseUser.uid),
          firebaseUser
            .getIdToken()
            .then((token) =>
              fetch("/api/profile/me", {
                headers: { Authorization: `Bearer ${token}` },
              }),
            )
            .then((res) => (res.ok ? res.json() : null))
            .catch(() => null) as Promise<Partial<PublicProfileMeta> | null>,
        ]);

        if (fetchedPublic) {
          setPublicProfile({
            username:
              typeof fetchedPublic.username === "string" &&
              fetchedPublic.username.trim()
                ? fetchedPublic.username.trim()
                : null,
            customPhotoURL:
              typeof fetchedPublic.customPhotoURL === "string" &&
              fetchedPublic.customPhotoURL.trim()
                ? fetchedPublic.customPhotoURL.trim()
                : null,
            bio:
              typeof fetchedPublic.bio === "string" ? fetchedPublic.bio : "",
            showOnLeaderboard:
              typeof fetchedPublic.showOnLeaderboard === "boolean"
                ? fetchedPublic.showOnLeaderboard
                : true,
            customTitle: parseCustomTitle(fetchedPublic.customTitle),
          });
        } else {
          setPublicProfile(DEFAULT_PUBLIC_PROFILE_META);
        }

        let finalSessions = fetchedSessions;
        let finalProfile = ensuredProfile;

        const guestSessionsToMigrate = loadSavedSessions();
        if (guestSessionsToMigrate.length > 0) {
          const migrated: SavedSessionRecord[] = [];
          for (const guestItem of guestSessionsToMigrate.slice(0, 10)) {
            try {
              const saved = await saveUserSession(firebaseUser.uid, {
                topic: guestItem.topic,
                subjectTag: guestItem.subjectTag,
                persona: guestItem.persona,
                roundNumber: guestItem.roundNumber,
                durationSeconds: guestItem.durationSeconds,
                transcript: guestItem.transcript,
                clarityReport: guestItem.clarityReport,
                whiteboardThumbnail: guestItem.whiteboardThumbnail,
              });
              migrated.push(saved);
            } catch {
              break;
            }
          }

          if (migrated.length > 0) {
            clearAllSessions();
            finalSessions = [...migrated, ...fetchedSessions].slice(
              0,
              STUDIO_CONFIG.firestore.maxSessionsToFetch,
            );
            showToast(
              `Synced ${migrated.length} guest ${migrated.length === 1 ? "session" : "sessions"} to your cloud vault.`,
              "success",
            );
          }
        }

        // Self-heal server stats if saved sessions outpace profile.totalSessions (e.g., after migration or prior rule hiccup)
        if (
          finalSessions.length > 0 &&
          (finalProfile.totalSessions < finalSessions.length ||
            finalProfile.averageClarityScore === 0)
        ) {
          try {
            const token = await firebaseUser.getIdToken();
            const syncRes = await fetch("/api/profile/sync-stats", {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${token}`,
              },
              body: JSON.stringify({
                today: getTodayDateString(),
                event: "reconcile",
              }),
            });
            if (syncRes.ok) {
              const syncData = (await syncRes.json()) as {
                stats?: Partial<UserProfile>;
              };
              if (syncData.stats) {
                finalProfile = {
                  ...finalProfile,
                  ...syncData.stats,
                  lastActiveAt: Date.now(),
                };
              }
            }
          } catch {
            // Non-blocking reconcile
          }
        }

        if (prevPlanRef.current === null) {
          prevPlanRef.current = finalProfile.plan;
        }
        setProfile(finalProfile);
        setCloudSessions(finalSessions);
        setCloudQueue(fetchedQueue);
      } catch (err) {
        console.error("[AuthProvider] Cloud hydration failed:", err);
        showToast(
          "Signed in, but could not load Firestore data. Ensure Cloud Firestore & firestore.rules are published.",
          "warning",
        );
      } finally {
        setIsDataLoading(false);
      }
    },
    [showToast],
  );

  useEffect(() => {
    if (!isFirebaseConfigured) return;
    const auth = getFirebaseAuth();
    if (!auth) return;

    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setIsAuthLoading(false);

      if (nextUser) {
        void hydrateCloudAccount(nextUser);
      } else {
        setProfile(null);
        setPublicProfile(DEFAULT_PUBLIC_PROFILE_META);
        setCloudSessions([]);
        setCloudQueue([]);
        setSystemConfig(DEFAULT_SYSTEM_CONFIG);
        setJustUpgradedToPro(false);
        prevPlanRef.current = null;
        setIsDataLoading(false);
      }
    });

    return () => unsubscribe();
  }, [hydrateCloudAccount]);

  // Real-time singleton subscription to `system/config` while signed in (1 read on mount)
  useEffect(() => {
    if (!isFirebaseConfigured || !user) return;
    const unsubscribe = subscribeSystemConfig((nextCfg) => {
      setSystemConfig(nextCfg);
    });
    return () => unsubscribe();
  }, [user]);

  // Real-time single-document subscription to `users/{uid}` for instant zero-reload AscentLab Pro unlock
  useEffect(() => {
    if (!isFirebaseConfigured || !user) return;
    const unsubscribe = subscribeUserProfile(user.uid, (liveProfile) => {
      const prevPlan = prevPlanRef.current;
      prevPlanRef.current = liveProfile.plan;
      if (prevPlan === "free" && liveProfile.plan === "premium") {
        setJustUpgradedToPro(true);
      }
      setProfile(liveProfile);
    });
    return () => unsubscribe();
  }, [user]);

  const dismissUpgradeCelebration = useCallback(() => {
    setJustUpgradedToPro(false);
  }, []);

  const role = useMemo<UserRole>(
    () => resolveUserRole(user, profile),
    [profile, user],
  );
  const isOwner = role === "owner";
  const isAdmin = canAccessAdminPanel(role);
  const isSuspended = Boolean(profile?.isSuspended && !isOwner);
  const isVIP = Boolean(profile?.isVIP);

  const dailySessionsUsedToday = useMemo(() => {
    const today = getTodayDateString();
    if (user && profile) {
      return profile.lastSessionDate === today
        ? Math.max(0, profile.dailySessionsUsed)
        : 0;
    }
    return localDailyUsage.date === today
      ? Math.max(0, localDailyUsage.count)
      : 0;
  }, [localDailyUsage.count, localDailyUsage.date, profile, user]);

  const consumeDailySession = useCallback(async () => {
    const today = getTodayDateString();
    if (user && profile && !isSuspended) {
      const nextCount =
        profile.lastSessionDate === today
          ? Math.max(0, profile.dailySessionsUsed) + 1
          : 1;
      setProfile((prev) =>
        prev
          ? {
              ...prev,
              dailySessionsUsed: nextCount,
              lastSessionDate: today,
              lastActiveAt: Date.now(),
            }
          : prev,
      );
      try {
        await incrementDailySessionUsageInDb(user.uid, profile, today);
      } catch {
        // Non-blocking usage tracking fallback
      }
      return;
    }
    incrementLocalDailyUsage(today);
  }, [isSuspended, profile, user]);

  const signInWithGoogle = useCallback(async () => {
    const auth = getFirebaseAuth();
    if (!auth) {
      throw new Error(
        "Firebase is not configured yet. Add your 6 NEXT_PUBLIC_FIREBASE_* keys to .env.local.",
      );
    }
    const cred = await signInWithPopup(auth, createGoogleAuthProvider());
    return cred.user;
  }, []);

  const signInWithEmail = useCallback(
    async (email: string, password: string) => {
      const auth = getFirebaseAuth();
      if (!auth) {
        throw new Error(
          "Firebase is not configured yet. Add your 6 NEXT_PUBLIC_FIREBASE_* keys to .env.local.",
        );
      }
      const cred = await signInWithEmailAndPassword(
        auth,
        email.trim(),
        password,
      );
      return cred.user;
    },
    [],
  );

  const signUpWithEmail = useCallback(
    async ({ fullName, email, password, studyLevel }: SignUpParams) => {
      const auth = getFirebaseAuth();
      if (!auth) {
        throw new Error(
          "Firebase is not configured yet. Add your 6 NEXT_PUBLIC_FIREBASE_* keys to .env.local.",
        );
      }

      const trimmedName = fullName.trim();
      pendingSignupMetaRef.current = {
        displayName: trimmedName || email.split("@")[0],
        studyLevel,
      };

      const cred = await createUserWithEmailAndPassword(
        auth,
        email.trim(),
        password,
      );

      if (trimmedName) {
        try {
          await updateProfile(cred.user, { displayName: trimmedName });
        } catch {
          // Non-blocking profile name update
        }
      }

      void sendEmailVerification(cred.user).catch(() => {});

      return cred.user;
    },
    [],
  );

  const sendResetEmail = useCallback(async (email: string) => {
    const auth = getFirebaseAuth();
    if (!auth) {
      throw new Error(
        "Firebase is not configured yet. Add your 6 NEXT_PUBLIC_FIREBASE_* keys to .env.local.",
      );
    }
    await sendPasswordResetEmail(auth, email.trim());
  }, []);

  const resendVerificationEmail = useCallback(async () => {
    const auth = getFirebaseAuth();
    if (!auth?.currentUser) {
      throw new Error("Sign in first to resend a verification email.");
    }
    await sendEmailVerification(auth.currentUser);
  }, []);

  const logout = useCallback(async () => {
    const auth = getFirebaseAuth();
    if (!auth) return;
    await signOut(auth);
  }, []);

  const refreshCloudData = useCallback(async () => {
    if (!user) return;
    await hydrateCloudAccount(user);
  }, [hydrateCloudAccount, user]);

  const trackActivity = useCallback(
    (input: {
      action: ActivityAction;
      topic: string;
      subjectTag?: SubjectTag;
      persona?: PersonaId | null;
      clarityScore?: number | null;
      sessionId?: string | null;
    }) => {
      if (!user || isSuspended) return;
      void recordActivityLog({
        uid: user.uid,
        userDisplayName:
          profile?.displayName ||
          user.displayName ||
          user.email?.split("@")[0] ||
          "Student",
        userEmail: user.email ?? "",
        action: input.action,
        topic: input.topic,
        subjectTag: input.subjectTag,
        persona: input.persona ?? null,
        clarityScore: input.clarityScore ?? null,
        sessionId: input.sessionId ?? null,
      }).catch(() => {
        // Non-blocking telemetry
      });
    },
    [isSuspended, profile?.displayName, user],
  );

  const reportError = useCallback(
    (category: ErrorLogCategory, message: string, context?: string | null) => {
      if (!user) return;
      void recordErrorLog({
        uid: user.uid,
        userEmail: user.email ?? "",
        category,
        message,
        context: context ?? null,
      }).catch(() => {
        // Non-blocking error telemetry
      });
    },
    [user],
  );

  const preferences = useMemo<UserPreferences>(
    () => (user && profile ? profile.preferences : localPreferences),
    [localPreferences, profile, user],
  );

  const updatePreferences = useCallback(
    async (patch: Partial<UserPreferences>) => {
      const next: UserPreferences = {
        ...preferences,
        ...patch,
      };
      if (user && profile && !isSuspended) {
        setProfile((prev) => (prev ? { ...prev, preferences: next } : prev));
        try {
          const token = await user.getIdToken();
          const res = await fetch("/api/profile/preferences", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify(next),
          });
          if (!res.ok) {
            if (res.status === 503) {
              await updateUserPreferencesInDb(user.uid, next);
            } else {
              throw new Error(`Preferences API returned ${res.status}`);
            }
          }
        } catch (err) {
          console.error("[Preferences] Cloud preference sync failed:", err);
          showToast("Could not sync preference to cloud right now.", "warning");
        }
      } else {
        saveLocalPreferences(patch);
      }
    },
    [isSuspended, preferences, profile, showToast, user],
  );

  const updateAccountProfile = useCallback(
    async (fields: UpdateAccountProfileFields) => {
      if (!user || isSuspended) return;
      const cleanName = fields.displayName.trim() || "Student";
      const token = await user.getIdToken();

      const res = await fetch("/api/profile/update", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          displayName: cleanName,
          studyLevel: fields.studyLevel,
          username: fields.username,
          bio: fields.bio,
          showOnLeaderboard: fields.showOnLeaderboard,
          photoAction: fields.photoAction ?? "keep",
          customPhotoURL: fields.customPhotoURL,
        }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        profile?: {
          displayName: string;
          studyLevel: StudyLevel;
          username: string | null;
          customPhotoURL: string | null;
          bio: string;
          showOnLeaderboard: boolean;
        };
      };

      if (!res.ok || !data.ok) {
        // Fallback for local dev without FIREBASE_SERVICE_ACCOUNT_JSON
        if (res.status === 503) {
          await updateUserProfileFields(user.uid, {
            displayName: cleanName,
            studyLevel: fields.studyLevel,
          });
        } else {
          throw new Error(
            data.error || "Could not update your profile. Please try again.",
          );
        }
      }

      const auth = getFirebaseAuth();
      if (auth?.currentUser && auth.currentUser.displayName !== cleanName) {
        await updateProfile(auth.currentUser, { displayName: cleanName }).catch(
          () => {},
        );
      }

      setProfile((prev) =>
        prev
          ? {
              ...prev,
              displayName: data.profile?.displayName ?? cleanName,
              studyLevel: data.profile?.studyLevel ?? fields.studyLevel,
              lastActiveAt: Date.now(),
            }
          : prev,
      );

      if (data.profile) {
        setPublicProfile((prev) => ({
          username: data.profile!.username,
          customPhotoURL: data.profile!.customPhotoURL,
          bio: data.profile!.bio,
          showOnLeaderboard: data.profile!.showOnLeaderboard,
          customTitle: prev.customTitle,
        }));
      }
    },
    [isSuspended, user],
  );

  const recordCompletedSession = useCallback(
    async (input: SaveSessionInput): Promise<SavedSessionRecord> => {
      const topicLower = input.topic.trim().toLowerCase();
      const score = input.clarityReport.clarity_score;

      if (user && profile && !isSuspended) {
        let savedCloud: SavedSessionRecord | null = null;
        try {
          savedCloud = await saveUserSession(user.uid, input);
        } catch (err) {
          console.error("[Firestore] Session save failed, saving locally instead:", err);
          reportError(
            "firestore",
            err instanceof Error ? err.message : "Failed to save session",
            `topic:${input.topic}`,
          );
          showToast(
            "Cloud save failed — stored a local backup in this browser.",
            "warning",
          );
        }

        if (savedCloud) {
          const nextSessions = [
            savedCloud,
            ...cloudSessions.filter((s) => s.id !== savedCloud.id),
          ].slice(0, STUDIO_CONFIG.firestore.maxSessionsToFetch);
          setCloudSessions(nextSessions);

          // Sync authoritative stats server-side via Admin SDK (immune to client rule quirks)
          let statsSynced = false;
          try {
            const token = await user.getIdToken();
            const syncRes = await fetch("/api/profile/sync-stats", {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${token}`,
              },
              body: JSON.stringify({
                today: getTodayDateString(),
                event: "completed",
              }),
            });
            if (syncRes.ok) {
              const syncData = (await syncRes.json()) as {
                usedStreakFreeze?: boolean;
                stats?: Partial<UserProfile>;
              };
              if (syncData.stats) {
                setProfile((prev) =>
                  prev
                    ? { ...prev, ...syncData.stats, lastActiveAt: Date.now() }
                    : prev,
                );
                statsSynced = true;
                if (syncData.usedStreakFreeze && syncData.stats.streakDays) {
                  showToast(
                    `Used 1 AscentLab Pro Streak Freeze — your ${syncData.stats.streakDays}-day streak is safe!`,
                    "info",
                  );
                }
              }
            }
          } catch {
            // Fall through to client stats update fallback
          }

          if (!statsSynced) {
            const { usedStreakFreeze, ...statsPayload } =
              calculateStatsFromSessions(nextSessions, profile);
            try {
              await updateUserStatsInDb(user.uid, statsPayload);
              setProfile((prev) =>
                prev
                  ? { ...prev, ...statsPayload, lastActiveAt: Date.now() }
                  : prev,
              );
              if (usedStreakFreeze) {
                showToast(
                  `Used 1 AscentLab Pro Streak Freeze — your ${statsPayload.streakDays}-day streak is safe!`,
                  "info",
                );
              }
            } catch (statsErr) {
              // Session itself IS safely saved in Firestore; never duplicate to localStorage!
              console.warn("[Firestore] Fallback client stats sync skipped:", statsErr);
            }
          }

          const matchingQueue = cloudQueue.find(
            (q) => q.topic.trim().toLowerCase() === topicLower,
          );
          if (matchingQueue) {
            void updateUserStudyTopic(user.uid, matchingQueue.id, {
              latestClarityScore: score,
            }).catch(() => {});
            setCloudQueue((prev) =>
              prev.map((q) =>
                q.id === matchingQueue.id
                  ? { ...q, latestClarityScore: score }
                  : q,
              ),
            );
          }

          showToast("Session saved to your AscentLab cloud vault.", "success");
          trackActivity({
            action: "session_completed",
            topic: savedCloud.topic,
            subjectTag: savedCloud.subjectTag,
            persona: savedCloud.persona,
            clarityScore: score,
            sessionId: savedCloud.id,
          });
          return savedCloud;
        }
      }

      const localRecord: SavedSessionRecord = {
        id: createLocalId(),
        topic: input.topic.trim(),
        subjectTag: input.subjectTag,
        persona: input.persona,
        roundNumber: Math.max(1, Math.round(input.roundNumber)),
        createdAt: Date.now(),
        durationSeconds: Math.max(0, Math.round(input.durationSeconds)),
        transcript: input.transcript,
        clarityReport: input.clarityReport,
        whiteboardThumbnail: input.whiteboardThumbnail,
        source: "local",
      };
      saveSessionRecord(localRecord);

      const currentLocalQueue = loadLocalQueue();
      const hasMatch = currentLocalQueue.some(
        (q) => q.topic.trim().toLowerCase() === topicLower,
      );
      if (hasMatch) {
        saveLocalQueue(
          currentLocalQueue.map((q) =>
            q.topic.trim().toLowerCase() === topicLower
              ? { ...q, latestClarityScore: score }
              : q,
          ),
        );
      }

      return localRecord;
    },
    [
      cloudQueue,
      cloudSessions,
      isSuspended,
      profile,
      reportError,
      showToast,
      trackActivity,
      user,
    ],
  );

  const removeSession = useCallback(
    async (session: SavedSessionRecord) => {
      if (user && !isSuspended && session.source === "cloud") {
        await deleteUserSession(user.uid, session.id);
        const remaining = cloudSessions.filter((s) => s.id !== session.id);
        setCloudSessions(remaining);
        if (profile) {
          const scores = remaining.map((s) => s.clarityReport.clarity_score);
          const avg =
            scores.length > 0
              ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length)
              : 0;
          const best = scores.length > 0 ? Math.max(...scores) : 0;
          const nextStats = {
            totalSessions: remaining.length,
            averageClarityScore: avg,
            bestClarityScore: best,
            streakDays: remaining.length > 0 ? profile.streakDays : 0,
            lastSessionDate: remaining.length > 0 ? profile.lastSessionDate : null,
          };
          setProfile((prev) => (prev ? { ...prev, ...nextStats } : prev));
          void user
            .getIdToken()
            .then((token) =>
              fetch("/api/profile/sync-stats", {
                method: "POST",
                headers: {
                  "Content-Type": "application/json",
                  Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify({
                  today: getTodayDateString(),
                  event: "deleted",
                }),
              }),
            )
            .catch(() => {
              void updateUserStatsInDb(user.uid, nextStats).catch(() => {});
            });
        }
        showToast(
          `Deleted "${session.topic}" Round ${session.roundNumber}.`,
          "info",
        );
      } else {
        deleteSessionRecord(session.id);
        showToast(
          `Deleted "${session.topic}" Round ${session.roundNumber}.`,
          "info",
        );
      }
    },
    [cloudSessions, isSuspended, profile, showToast, user],
  );

  const clearGuestSessions = useCallback(() => {
    clearAllSessions();
    showToast("Cleared local guest history.", "info");
  }, [showToast]);

  const addStudyTopic = useCallback(
    async (input: {
      topic: string;
      subjectTag: SubjectTag;
      notes?: string;
    }): Promise<StudyQueueItem> => {
      if (user && !isSuspended) {
        const created = await addUserStudyTopic(user.uid, input);
        setCloudQueue((prev) =>
          [created, ...prev].slice(
            0,
            STUDIO_CONFIG.firestore.maxQueueTopicsToFetch,
          ),
        );
        showToast(`Added "${created.topic}" to your Study Queue.`, "success");
        trackActivity({
          action: "queue_added",
          topic: created.topic,
          subjectTag: created.subjectTag,
          persona: null,
          clarityScore: null,
          sessionId: null,
        });
        return created;
      }

      const localItem: StudyQueueItem = {
        id: createLocalId(),
        topic: input.topic.trim(),
        subjectTag: input.subjectTag,
        notes: input.notes?.trim() || undefined,
        latestClarityScore: null,
        completed: false,
        createdAt: Date.now(),
        source: "local",
      };
      saveLocalQueue([localItem, ...loadLocalQueue()]);
      showToast(
        `Added "${localItem.topic}" to your local Study Queue.`,
        "success",
      );
      return localItem;
    },
    [isSuspended, showToast, trackActivity, user],
  );

  const toggleStudyTopicCompleted = useCallback(
    async (item: StudyQueueItem) => {
      const nextCompleted = !item.completed;
      if (user && !isSuspended && item.source === "cloud") {
        setCloudQueue((prev) =>
          prev.map((q) =>
            q.id === item.id ? { ...q, completed: nextCompleted } : q,
          ),
        );
        try {
          await updateUserStudyTopic(user.uid, item.id, {
            completed: nextCompleted,
          });
        } catch {
          setCloudQueue((prev) =>
            prev.map((q) =>
              q.id === item.id ? { ...q, completed: item.completed } : q,
            ),
          );
          showToast("Could not update topic status in Firestore.", "error");
        }
      } else {
        saveLocalQueue(
          loadLocalQueue().map((q) =>
            q.id === item.id ? { ...q, completed: nextCompleted } : q,
          ),
        );
      }
    },
    [isSuspended, showToast, user],
  );

  const removeStudyTopic = useCallback(
    async (item: StudyQueueItem) => {
      if (user && !isSuspended && item.source === "cloud") {
        await deleteUserStudyTopic(user.uid, item.id);
        setCloudQueue((prev) => prev.filter((q) => q.id !== item.id));
      } else {
        saveLocalQueue(loadLocalQueue().filter((q) => q.id !== item.id));
      }
      showToast(`Removed "${item.topic}" from Study Queue.`, "info");
    },
    [isSuspended, showToast, user],
  );

  const effectivePhotoURL = useMemo<string | null>(() => {
    if (publicProfile.customPhotoURL === "none") return null;
    if (publicProfile.customPhotoURL) return publicProfile.customPhotoURL;
    return profile?.photoURL || user?.photoURL || null;
  }, [profile?.photoURL, publicProfile.customPhotoURL, user?.photoURL]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      profile,
      publicProfile,
      effectivePhotoURL,
      role,
      isOwner,
      isAdmin,
      isSuspended,
      isVIP,
      justUpgradedToPro,
      dismissUpgradeCelebration,
      dailySessionsUsedToday,
      consumeDailySession,
      systemConfig,
      preferences,
      sessions: user ? cloudSessions : localSessions,
      studyQueue: user ? cloudQueue : localQueue,
      isConfigured: isFirebaseConfigured,
      isAuthLoading,
      isDataLoading,
      signInWithGoogle,
      signInWithEmail,
      signUpWithEmail,
      sendResetEmail,
      resendVerificationEmail,
      logout,
      refreshCloudData,
      updatePreferences,
      updateAccountProfile,
      trackActivity,
      reportError,
      recordCompletedSession,
      removeSession,
      clearGuestSessions,
      addStudyTopic,
      toggleStudyTopicCompleted,
      removeStudyTopic,
    }),
    [
      addStudyTopic,
      clearGuestSessions,
      cloudQueue,
      cloudSessions,
      consumeDailySession,
      dailySessionsUsedToday,
      dismissUpgradeCelebration,
      effectivePhotoURL,
      isAdmin,
      isAuthLoading,
      isDataLoading,
      isOwner,
      isSuspended,
      isVIP,
      justUpgradedToPro,
      localQueue,
      localSessions,
      logout,
      preferences,
      profile,
      publicProfile,
      recordCompletedSession,
      refreshCloudData,
      removeSession,
      removeStudyTopic,
      reportError,
      resendVerificationEmail,
      role,
      sendResetEmail,
      signInWithEmail,
      signInWithGoogle,
      signUpWithEmail,
      systemConfig,
      toggleStudyTopicCompleted,
      trackActivity,
      updateAccountProfile,
      updatePreferences,
      user,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider.");
  }
  return ctx;
}
