import {
  ALL_PERSONA_IDS,
  FREE_PERSONA_IDS,
  PRO_PERSONA_IDS,
  STUDIO_CONFIG,
  inferSubjectTag,
  isValidPersonaId,
  type BillingPlanType,
  type PersonaId,
  type PlanTier,
  type StudyLevel,
  type SubjectTag,
} from "@/config/studioConfig";
import type { CustomTitle } from "./titles";

export type {
  BillingPlanType,
  CustomTitle,
  PersonaId,
  PlanTier,
  StudyLevel,
  SubjectTag,
};
export {
  ALL_PERSONA_IDS,
  FREE_PERSONA_IDS,
  PRO_PERSONA_IDS,
  inferSubjectTag,
  isValidPersonaId,
};

export type FeynmanStep = 1 | 2 | 3 | 4;

export type VoiceStatus = "idle" | "listening" | "thinking" | "speaking";

export interface UserPreferences {
  defaultPersona: PersonaId;
  voiceSpeed: 1 | 1.15;
  autoRespond: boolean;
  showDotGrid: boolean;
  muted: boolean;
}

export const DEFAULT_USER_PREFERENCES: UserPreferences = {
  defaultPersona: "fifth_grader",
  voiceSpeed: 1,
  autoRespond: true,
  showDotGrid: true,
  muted: false,
};

export type UserRole = "owner" | "admin" | "student";

export type UserPlan = PlanTier;
export type PlanType = BillingPlanType;
export type SessionMode = "standard" | "oral_exam";

export interface CustomPersonaConfig {
  name: string;
  roleTag?: string;
  instructions: string;
}

export interface PublicProfileMeta {
  username: string | null;
  customPhotoURL: string | null;
  bio: string;
  showOnLeaderboard: boolean;
  customTitle: CustomTitle | null;
}

export const DEFAULT_PUBLIC_PROFILE_META: PublicProfileMeta = {
  username: null,
  customPhotoURL: null,
  bio: "",
  showOnLeaderboard: true,
  customTitle: null,
};

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL: string | null;
  studyLevel: StudyLevel;
  role: UserRole;
  isSuspended: boolean;
  isVIP: boolean;
  plan: UserPlan;
  planType: PlanType | null;
  planExpiresAt: number | null; // Epoch ms (Firestore Timestamp | null)
  dailySessionsUsed: number;
  streakFreezesLeft: number;
  createdAt: number;
  lastActiveAt: number;
  totalSessions: number;
  averageClarityScore: number;
  bestClarityScore: number;
  streakDays: number;
  lastSessionDate: string | null; // YYYY-MM-DD
  preferences: UserPreferences;
}

export type PaymentProvider =
  | "polar"
  | "payme"
  | "click"
  | "paddle"
  | "stripe"
  | "test"
  | "promo"
  | "manual";

export type PaymentStatus = "pending" | "paid" | "failed" | "refunded";
export type PaymentCurrency = "USD" | "UZS";

export interface PaymentRecord {
  id: string;
  uid: string;
  email: string;
  amount: number;
  currency: PaymentCurrency;
  provider: PaymentProvider;
  status: PaymentStatus;
  planType: PlanType;
  providerTransactionId?: string | null;
  promoCode?: string | null;
  createdAt: number;
  paidAt?: number | null;
}

export interface PromoCodeRecord {
  code: string;
  durationDays: number;
  planType: PlanType;
  maxUses: number;
  usedCount: number;
  active: boolean;
  note?: string | null;
  createdBy: string;
  createdAt: number;
}

export interface FlaggedJargonItem {
  term: string;
  reason: string;
}

export interface GradeJargonItem {
  term: string;
  simpler_way: string;
}

export interface TranscriptTurn {
  id: string;
  role: "student" | "ai";
  text: string;
  persona?: PersonaId;
  timestamp: number;
  flaggedJargon?: FlaggedJargonItem[];
  whiteboardObservation?: string;
  gapDetected?: boolean;
  readyToGrade?: boolean;
}

export interface StoredTranscriptMessage {
  id: string;
  role: "student" | "ai";
  text: string;
  persona?: PersonaId;
  timestamp: number;
  flagged_jargon?: FlaggedJargonItem[];
  whiteboard_observation?: string;
  gap_detected?: boolean;
}

export interface HistoryTurnPayload {
  role: "student" | "ai";
  text: string;
}

export interface ProbeRequest {
  mode: "probe";
  topic: string;
  persona: PersonaId;
  customPersona?: CustomPersonaConfig | null;
  sessionMode?: SessionMode;
  history: HistoryTurnPayload[];
  latestExplanation: string;
  whiteboardImageBase64?: string | null;
}

export interface ProbeResponse {
  reply: string;
  flagged_jargon: FlaggedJargonItem[];
  whiteboard_observation: string;
  gap_detected: boolean;
  ready_to_grade: boolean;
}

export interface GradeRequest {
  mode: "grade";
  topic: string;
  persona: PersonaId;
  customPersona?: CustomPersonaConfig | null;
  sessionMode?: SessionMode;
  includeProInsights?: boolean;
  history: HistoryTurnPayload[];
  whiteboardImageBase64?: string | null;
}

export interface GradeSubscores {
  simplicity: number;
  logic: number;
  visual_alignment: number;
}

export interface DeepGapAnalysisItem {
  concept: string;
  why_it_matters: string;
  how_to_fix: string;
}

export interface FlashcardItem {
  front: string;
  back: string;
}

export interface GradeResponse {
  clarity_score: number;
  subscores: GradeSubscores;
  strengths: string[];
  flagged_jargon: GradeJargonItem[];
  skipped_steps: string[];
  whiteboard_feedback: string;
  next_challenge: string;
  deep_gap_analysis?: DeepGapAnalysisItem[];
  flashcards?: FlashcardItem[];
}

export type FeynmanApiRequest = ProbeRequest | GradeRequest;

export interface SavedSessionRecord {
  id: string;
  topic: string;
  subjectTag: SubjectTag;
  persona: PersonaId;
  sessionMode?: SessionMode;
  customPersonaName?: string | null;
  roundNumber: number;
  createdAt: number;
  durationSeconds: number;
  transcript: StoredTranscriptMessage[];
  clarityReport: GradeResponse;
  whiteboardThumbnail: string | null;
  source: "cloud" | "local";
}

export interface StudyQueueItem {
  id: string;
  topic: string;
  subjectTag: SubjectTag;
  notes?: string;
  latestClarityScore: number | null;
  completed: boolean;
  createdAt: number;
  source: "cloud" | "local";
}

export type ActivityAction =
  | "topic_search"
  | "session_started"
  | "session_completed"
  | "queue_added";

export interface ActivityEventRecord {
  id: string;
  uid: string;
  userDisplayName: string;
  userEmail: string;
  action: ActivityAction;
  topic: string;
  subjectTag: SubjectTag;
  persona: PersonaId | null;
  clarityScore: number | null;
  sessionId: string | null;
  createdAt: number;
}

export interface SystemFeaturesConfig {
  voiceMode: boolean;
  whiteboard: boolean;
  personaFifthGrader: boolean;
  personaExaminer: boolean;
}

export type BannerType = "info" | "warning" | "alert";

export interface SystemBannerConfig {
  enabled: boolean;
  type: BannerType;
  message: string;
}

export interface SystemConfig {
  maintenanceMode: boolean;
  maintenanceMessage: string;
  features: SystemFeaturesConfig;
  banner: SystemBannerConfig;
  updatedAt: number;
  updatedBy: string;
}

export const DEFAULT_SYSTEM_CONFIG: SystemConfig = {
  maintenanceMode: false,
  maintenanceMessage:
    "AscentLab is undergoing scheduled maintenance. Please check back in a few minutes.",
  features: {
    voiceMode: true,
    whiteboard: true,
    personaFifthGrader: true,
    personaExaminer: true,
  },
  banner: {
    enabled: false,
    type: "info",
    message: "",
  },
  updatedAt: 0,
  updatedBy: "",
};

export type ErrorLogCategory =
  | "ai_api"
  | "voice_recognition"
  | "tts"
  | "whiteboard"
  | "session_abandoned"
  | "firestore"
  | "other";

export interface ErrorLogRecord {
  id: string;
  uid: string;
  userEmail: string;
  category: ErrorLogCategory;
  message: string;
  context: string | null;
  createdAt: number;
}

export type AdminAuditAction =
  | "suspend_user"
  | "unsuspend_user"
  | "toggle_vip"
  | "reset_streak"
  | "clear_session"
  | "promote_admin"
  | "demote_admin"
  | "update_features"
  | "update_banner"
  | "toggle_maintenance"
  | "grant_pro"
  | "revoke_pro"
  | "set_custom_title"
  | "remove_custom_title"
  | "create_promo_code"
  | "toggle_promo_code"
  | "delete_promo_code";

export type AdminAuditTargetType =
  | "user"
  | "session"
  | "system_config"
  | "promo_code";

export interface AdminAuditLogRecord {
  id: string;
  actorUid: string;
  actorEmail: string;
  actorRole: "owner" | "admin";
  action: AdminAuditAction;
  targetType: AdminAuditTargetType;
  targetId: string;
  targetLabel: string;
  details: string;
  createdAt: number;
}

export function turnsToStoredMessages(
  turns: TranscriptTurn[],
): StoredTranscriptMessage[] {
  return turns.map((turn) => {
    const base: StoredTranscriptMessage = {
      id: turn.id,
      role: turn.role,
      text: turn.text,
      timestamp: turn.timestamp,
    };
    if (turn.persona) base.persona = turn.persona;
    if (turn.flaggedJargon && turn.flaggedJargon.length > 0) {
      base.flagged_jargon = turn.flaggedJargon;
    }
    if (turn.whiteboardObservation) {
      base.whiteboard_observation = turn.whiteboardObservation;
    }
    if (typeof turn.gapDetected === "boolean") {
      base.gap_detected = turn.gapDetected;
    }
    return base;
  });
}

export const PRESET_TOPICS = STUDIO_CONFIG.presetTopics;
export const PERSONA_META = STUDIO_CONFIG.personas;
export const SUBJECT_TAGS = STUDIO_CONFIG.subjectTags;
export const STUDY_LEVELS = STUDIO_CONFIG.studyLevels;
