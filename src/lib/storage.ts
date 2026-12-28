import {
  STUDIO_CONFIG,
  inferSubjectTag,
  isValidPersonaId,
} from "@/config/studioConfig";
import {
  DEFAULT_USER_PREFERENCES,
  type GradeResponse,
  type PersonaId,
  type SavedSessionRecord,
  type SessionMode,
  type StudyQueueItem,
  type SubjectTag,
  type UserPreferences,
} from "./types";

const SESSIONS_KEY = "feynman-studio:sessions:v1";
const QUEUE_KEY = "ascentlab:queue:v1";
const PREFS_KEY = "ascentlab:prefs:v1";
const DAILY_USAGE_KEY = "ascentlab:daily-usage:v1";
const CHANGE_EVENT = "ascentlab-local-change";

export interface LocalDailyUsage {
  date: string;
  count: number;
}

const EMPTY_DAILY_USAGE: LocalDailyUsage = { date: "", count: 0 };
let cachedDailyUsageRaw: string | null = null;
let cachedDailyUsageParsed: LocalDailyUsage = EMPTY_DAILY_USAGE;

export function getServerDailyUsageSnapshot(): LocalDailyUsage {
  return EMPTY_DAILY_USAGE;
}

const EMPTY_SESSIONS: SavedSessionRecord[] = [];
const EMPTY_QUEUE: StudyQueueItem[] = [];

let cachedSessionsRaw: string | null = null;
let cachedSessionsParsed: SavedSessionRecord[] = EMPTY_SESSIONS;

let cachedQueueRaw: string | null = null;
let cachedQueueParsed: StudyQueueItem[] = EMPTY_QUEUE;

let cachedPrefsRaw: string | null = null;
let cachedPrefsParsed: UserPreferences = DEFAULT_USER_PREFERENCES;

export function getServerSessionsSnapshot(): SavedSessionRecord[] {
  return EMPTY_SESSIONS;
}

export function getServerQueueSnapshot(): StudyQueueItem[] {
  return EMPTY_QUEUE;
}

export function getServerPrefsSnapshot(): UserPreferences {
  return DEFAULT_USER_PREFERENCES;
}

function isValidSubjectTag(value: unknown): value is SubjectTag {
  return (
    typeof value === "string" &&
    (STUDIO_CONFIG.subjectTags as readonly string[]).includes(value)
  );
}

function normalizeLocalSession(raw: unknown): SavedSessionRecord | null {
  if (!raw || typeof raw !== "object") return null;
  const rec = raw as Record<string, unknown>;
  const clarityReport = (rec.clarityReport ?? rec.report) as
    | GradeResponse
    | undefined;
  if (
    typeof rec.id !== "string" ||
    typeof rec.topic !== "string" ||
    !clarityReport
  ) {
    return null;
  }

  const persona: PersonaId = isValidPersonaId(rec.persona)
    ? rec.persona
    : "fifth_grader";
  const sessionMode: SessionMode | undefined =
    rec.sessionMode === "oral_exam" || rec.sessionMode === "standard"
      ? rec.sessionMode
      : undefined;
  const customPersonaName =
    typeof rec.customPersonaName === "string" && rec.customPersonaName.trim()
      ? rec.customPersonaName.trim()
      : null;
  const roundVal =
    typeof rec.roundNumber === "number"
      ? rec.roundNumber
      : typeof rec.round === "number"
        ? rec.round
        : 1;

  return {
    id: rec.id,
    topic: rec.topic,
    subjectTag: isValidSubjectTag(rec.subjectTag)
      ? rec.subjectTag
      : inferSubjectTag(rec.topic),
    persona,
    ...(sessionMode ? { sessionMode } : {}),
    ...(customPersonaName ? { customPersonaName } : {}),
    roundNumber: Math.max(1, Math.round(roundVal)),
    createdAt: typeof rec.createdAt === "number" ? rec.createdAt : Date.now(),
    durationSeconds:
      typeof rec.durationSeconds === "number" ? rec.durationSeconds : 0,
    transcript: Array.isArray(rec.transcript) ? rec.transcript : [],
    clarityReport,
    whiteboardThumbnail:
      typeof rec.whiteboardThumbnail === "string" &&
      rec.whiteboardThumbnail.length > 0
        ? rec.whiteboardThumbnail
        : null,
    source: "local",
  };
}

export function loadSavedSessions(): SavedSessionRecord[] {
  if (typeof window === "undefined") return EMPTY_SESSIONS;
  try {
    const raw = window.localStorage.getItem(SESSIONS_KEY);
    if (raw === cachedSessionsRaw) return cachedSessionsParsed;
    cachedSessionsRaw = raw;
    if (!raw) {
      cachedSessionsParsed = EMPTY_SESSIONS;
      return cachedSessionsParsed;
    }
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) {
      cachedSessionsParsed = EMPTY_SESSIONS;
      return cachedSessionsParsed;
    }
    cachedSessionsParsed = parsed
      .map(normalizeLocalSession)
      .filter((item): item is SavedSessionRecord => item !== null);
    return cachedSessionsParsed;
  } catch {
    return EMPTY_SESSIONS;
  }
}

export function loadLocalQueue(): StudyQueueItem[] {
  if (typeof window === "undefined") return EMPTY_QUEUE;
  try {
    const raw = window.localStorage.getItem(QUEUE_KEY);
    if (raw === cachedQueueRaw) return cachedQueueParsed;
    cachedQueueRaw = raw;
    if (!raw) {
      cachedQueueParsed = EMPTY_QUEUE;
      return cachedQueueParsed;
    }
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) {
      cachedQueueParsed = EMPTY_QUEUE;
      return cachedQueueParsed;
    }
    cachedQueueParsed = parsed
      .filter(
        (item): item is Record<string, unknown> =>
          Boolean(item) && typeof item === "object",
      )
      .map((item) => ({
        id: typeof item.id === "string" ? item.id : String(Date.now()),
        topic: typeof item.topic === "string" ? item.topic : "",
        subjectTag: isValidSubjectTag(item.subjectTag)
          ? item.subjectTag
          : inferSubjectTag(String(item.topic ?? "")),
        notes: typeof item.notes === "string" ? item.notes : undefined,
        latestClarityScore:
          typeof item.latestClarityScore === "number"
            ? item.latestClarityScore
            : null,
        completed: Boolean(item.completed),
        createdAt:
          typeof item.createdAt === "number" ? item.createdAt : Date.now(),
        source: "local" as const,
      }))
      .filter((item) => item.topic.trim().length > 0);
    return cachedQueueParsed;
  } catch {
    return EMPTY_QUEUE;
  }
}

export function loadLocalPreferences(): UserPreferences {
  if (typeof window === "undefined") return DEFAULT_USER_PREFERENCES;
  try {
    const raw = window.localStorage.getItem(PREFS_KEY);
    if (raw === cachedPrefsRaw) return cachedPrefsParsed;
    cachedPrefsRaw = raw;
    if (!raw) {
      cachedPrefsParsed = DEFAULT_USER_PREFERENCES;
      return cachedPrefsParsed;
    }
    const parsed = JSON.parse(raw) as Partial<UserPreferences>;
    cachedPrefsParsed = {
      defaultPersona: isValidPersonaId(parsed.defaultPersona)
        ? parsed.defaultPersona
        : "fifth_grader",
      voiceSpeed: parsed.voiceSpeed === 1.15 ? 1.15 : 1,
      autoRespond:
        typeof parsed.autoRespond === "boolean" ? parsed.autoRespond : true,
      showDotGrid:
        typeof parsed.showDotGrid === "boolean" ? parsed.showDotGrid : true,
      muted: typeof parsed.muted === "boolean" ? parsed.muted : false,
    };
    return cachedPrefsParsed;
  } catch {
    return DEFAULT_USER_PREFERENCES;
  }
}

export function loadLocalDailyUsage(): LocalDailyUsage {
  if (typeof window === "undefined") return EMPTY_DAILY_USAGE;
  try {
    const raw = window.localStorage.getItem(DAILY_USAGE_KEY);
    if (raw === cachedDailyUsageRaw) return cachedDailyUsageParsed;
    cachedDailyUsageRaw = raw;
    if (!raw) {
      cachedDailyUsageParsed = EMPTY_DAILY_USAGE;
      return cachedDailyUsageParsed;
    }
    const parsed = JSON.parse(raw) as Partial<LocalDailyUsage>;
    cachedDailyUsageParsed = {
      date: typeof parsed.date === "string" ? parsed.date : "",
      count:
        typeof parsed.count === "number" && parsed.count >= 0
          ? Math.round(parsed.count)
          : 0,
    };
    return cachedDailyUsageParsed;
  } catch {
    return EMPTY_DAILY_USAGE;
  }
}

export function incrementLocalDailyUsage(today: string): LocalDailyUsage {
  const current = loadLocalDailyUsage();
  const next: LocalDailyUsage = {
    date: today,
    count: current.date === today ? current.count + 1 : 1,
  };
  if (typeof window !== "undefined") {
    try {
      const serialized = JSON.stringify(next);
      window.localStorage.setItem(DAILY_USAGE_KEY, serialized);
      cachedDailyUsageRaw = serialized;
      cachedDailyUsageParsed = next;
      notifyLocalChange();
    } catch {
      // Ignore storage quota errors
    }
  }
  return next;
}

export function subscribeLocalStore(listener: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const onStorage = (event: StorageEvent) => {
    if (
      event.key === null ||
      event.key === SESSIONS_KEY ||
      event.key === QUEUE_KEY ||
      event.key === PREFS_KEY ||
      event.key === DAILY_USAGE_KEY
    ) {
      listener();
    }
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(CHANGE_EVENT, listener);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(CHANGE_EVENT, listener);
  };
}

export const subscribeSavedSessions = subscribeLocalStore;

function notifyLocalChange() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(CHANGE_EVENT));
  }
}

function writeSessions(next: SavedSessionRecord[]): SavedSessionRecord[] {
  if (typeof window !== "undefined") {
    try {
      const serialized = JSON.stringify(next);
      window.localStorage.setItem(SESSIONS_KEY, serialized);
      cachedSessionsRaw = serialized;
      cachedSessionsParsed = next;
      notifyLocalChange();
    } catch {
      try {
        const trimmed = next.map((item, idx) =>
          idx > 5 ? { ...item, whiteboardThumbnail: null } : item,
        );
        const serialized = JSON.stringify(trimmed);
        window.localStorage.setItem(SESSIONS_KEY, serialized);
        cachedSessionsRaw = serialized;
        cachedSessionsParsed = trimmed;
        notifyLocalChange();
        return trimmed;
      } catch {
        // Ignore quota errors gracefully
      }
    }
  }
  return next;
}

export function saveSessionRecord(
  record: SavedSessionRecord,
): SavedSessionRecord[] {
  const existing = loadSavedSessions();
  const next = [record, ...existing.filter((s) => s.id !== record.id)].slice(
    0,
    STUDIO_CONFIG.firestore.localStorageMaxSessions,
  );
  return writeSessions(next);
}

export function deleteSessionRecord(id: string): SavedSessionRecord[] {
  const next = loadSavedSessions().filter((s) => s.id !== id);
  return writeSessions(next);
}

export function clearAllSessions(): SavedSessionRecord[] {
  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(SESSIONS_KEY);
      cachedSessionsRaw = null;
      cachedSessionsParsed = EMPTY_SESSIONS;
      notifyLocalChange();
    } catch {
      // Ignore
    }
  }
  return EMPTY_SESSIONS;
}

export function saveLocalQueue(next: StudyQueueItem[]): StudyQueueItem[] {
  const capped = next.slice(0, STUDIO_CONFIG.firestore.maxQueueTopicsToFetch);
  if (typeof window !== "undefined") {
    try {
      const serialized = JSON.stringify(capped);
      window.localStorage.setItem(QUEUE_KEY, serialized);
      cachedQueueRaw = serialized;
      cachedQueueParsed = capped;
      notifyLocalChange();
    } catch {
      // Ignore
    }
  }
  return capped;
}

export function saveLocalPreferences(
  patch: Partial<UserPreferences>,
): UserPreferences {
  const merged: UserPreferences = {
    ...loadLocalPreferences(),
    ...patch,
  };
  if (typeof window !== "undefined") {
    try {
      const serialized = JSON.stringify(merged);
      window.localStorage.setItem(PREFS_KEY, serialized);
      cachedPrefsRaw = serialized;
      cachedPrefsParsed = merged;
      notifyLocalChange();
    } catch {
      // Ignore
    }
  }
  return merged;
}

export function getNextRoundNumber(
  sessions: SavedSessionRecord[],
  topic: string,
): number {
  const normalized = topic.trim().toLowerCase();
  if (!normalized) return 1;
  const matching = sessions.filter(
    (s) => s.topic.trim().toLowerCase() === normalized,
  );
  if (matching.length === 0) return 1;
  return Math.max(...matching.map((m) => m.roundNumber)) + 1;
}
