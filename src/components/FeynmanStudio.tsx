"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  Award,
  Check,
  ChevronDown,
  Clock,
  Cloud,
  Crown,
  History,
  Loader2,
  Play,
  Sparkles,
  Timer,
  Volume2,
  VolumeX,
} from "lucide-react";
import { inferSubjectTag } from "@/config/studioConfig";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { useUpgradeModal } from "@/context/UpgradeModalContext";
import { useEntitlements } from "@/hooks/useEntitlements";
import { exportStudyNotesAsPdf } from "@/lib/exportPdf";
import {
  ALL_PERSONA_IDS,
  PERSONA_META,
  PRESET_TOPICS,
  SUBJECT_TAGS,
  turnsToStoredMessages,
  type CustomPersonaConfig,
  type FeynmanStep,
  type GradeResponse,
  type HistoryTurnPayload,
  type PersonaId,
  type ProbeResponse,
  type SavedSessionRecord,
  type SessionMode,
  type SubjectTag,
  type TranscriptTurn,
} from "@/lib/types";
import { getNextRoundNumber } from "@/lib/storage";
import { useFeynmanVoice } from "@/hooks/useFeynmanVoice";
import {
  SMOOTH_EASE,
  SNAPPY_SPRING,
} from "@/components/motion/MotionPrimitives";
import {
  CardSnowdrifts,
  SantaHatOverlay,
  StudioFairyLights,
} from "@/components/motion/ChristmasDecor";
import { AppShell } from "./AppShell";
import { PersonaAvatar } from "./PersonaAvatar";
import { ProBadge } from "./ProBadge";
import {
  WhiteboardCanvas,
  type WhiteboardHandle,
} from "./WhiteboardCanvas";
import { TranscriptFeed } from "./TranscriptFeed";
import { VoiceControls } from "./VoiceControls";
import { ClarityReportView } from "./ClarityReportView";
import { HistoryDrawer } from "./HistoryDrawer";
import { SessionReplayModal } from "./SessionReplayModal";
import { formatDuration } from "./StudioHeader";

interface FeynmanStudioProps {
  initialTopic?: string;
  initialPersona?: PersonaId;
  initialSubject?: SubjectTag;
  initialSessionMode?: SessionMode;
  initialCustomPersona?: CustomPersonaConfig;
}

const STEPS: Array<{ step: FeynmanStep; label: string; shortLabel: string }> = [
  { step: 1, label: "Choose Topic", shortLabel: "Topic" },
  { step: 2, label: "Teach Simply", shortLabel: "Teach" },
  { step: 3, label: "Spot Gaps", shortLabel: "Gaps" },
  { step: 4, label: "Simplify & Refine", shortLabel: "Refine" },
];

function createId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function FeynmanStudio({
  initialTopic = "",
  initialPersona,
  initialSubject,
  initialSessionMode = "standard",
  initialCustomPersona,
}: FeynmanStudioProps) {
  const router = useRouter();
  const whiteboardRef = useRef<WhiteboardHandle | null>(null);
  const {
    user,
    systemConfig,
    preferences,
    sessions,
    isDataLoading,
    updatePreferences,
    recordCompletedSession,
    addStudyTopic,
    consumeDailySession,
    removeSession,
    clearGuestSessions,
    refreshCloudData,
    trackActivity,
    reportError,
  } = useAuth();
  const entitlements = useEntitlements();
  const { openUpgradeModal } = useUpgradeModal();
  const { showToast } = useToast();

  const [topicInput, setTopicInput] = useState(initialTopic);
  const [activeTopic, setActiveTopic] = useState(initialTopic);
  const [subjectTag, setSubjectTag] = useState<SubjectTag>(
    initialSubject ?? (initialTopic ? inferSubjectTag(initialTopic) : "General"),
  );
  const [personaOverride, setPersonaOverride] = useState<PersonaId | null>(
    initialPersona ?? null,
  );
  const [sessionMode, setSessionMode] = useState<SessionMode>(
    initialSessionMode,
  );
  const [customPersona, setCustomPersona] = useState<CustomPersonaConfig>(
    initialCustomPersona ?? {
      name: "IB Oral Exam Coach",
      instructions:
        "Probe my logic with tough conceptual edge cases and check diagram labels.",
    },
  );
  const [isPersonaMenuOpen, setIsPersonaMenuOpen] = useState(false);
  const sessionCountedRef = useRef(false);

  const isFifthGraderEnabled = systemConfig.features.personaFifthGrader;
  const isExaminerEnabled = systemConfig.features.personaExaminer;
  const whiteboardEnabled = systemConfig.features.whiteboard;
  const voiceModeEnabled = systemConfig.features.voiceMode;

  const isPersonaEnabledByAdmin = useCallback(
    (id: PersonaId): boolean => {
      if (id === "fifth_grader") return isFifthGraderEnabled;
      if (id === "examiner") return isExaminerEnabled;
      return true;
    },
    [isExaminerEnabled, isFifthGraderEnabled],
  );

  const rawPersona: PersonaId = personaOverride ?? preferences.defaultPersona;
  const persona: PersonaId =
    entitlements.canUsePersona(rawPersona) && isPersonaEnabledByAdmin(rawPersona)
      ? rawPersona
      : isFifthGraderEnabled
        ? "fifth_grader"
        : "examiner";

  const effectiveSessionMode: SessionMode =
    sessionMode === "oral_exam" && entitlements.canUseOralExamMode
      ? "oral_exam"
      : "standard";

  const maxSessionSeconds = entitlements.sessionMaxSeconds;

  const [turns, setTurns] = useState<TranscriptTurn[]>([]);
  const [roundNumber, setRoundNumber] = useState<number>(() =>
    initialTopic ? getNextRoundNumber(sessions, initialTopic) : 1,
  );
  const [previousScore, setPreviousScore] = useState<number | null>(null);
  const [previousChallenge, setPreviousChallenge] = useState<string | null>(
    null,
  );

  const [isProbing, setIsProbing] = useState(false);
  const [isGrading, setIsGrading] = useState(false);
  const [gradeReport, setGradeReport] = useState<GradeResponse | null>(null);
  const [viewMode, setViewMode] = useState<"session" | "report">("session");
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const isTimeCapReached = elapsedSeconds >= maxSessionSeconds;
  const remainingSeconds = Math.max(0, maxSessionSeconds - elapsedSeconds);
  const isOralExamLowTime =
    effectiveSessionMode === "oral_exam" &&
    remainingSeconds > 0 &&
    remainingSeconds <= 60;

  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [replayTarget, setReplayTarget] = useState<{
    session: SavedSessionRecord;
    progressionLabel: string | null;
  } | null>(null);

  const activeTopicRef = useRef(activeTopic);
  const personaRef = useRef(persona);
  const turnsRef = useRef(turns);
  const isBusyRef = useRef(false);
  const isGradingLockRef = useRef(false);

  useEffect(() => {
    activeTopicRef.current = activeTopic;
  }, [activeTopic]);

  useEffect(() => {
    personaRef.current = persona;
  }, [persona]);

  useEffect(() => {
    turnsRef.current = turns;
  }, [turns]);

  useEffect(() => {
    isBusyRef.current = isProbing || isGrading;
  }, [isGrading, isProbing]);

  // Session timer ticks while a topic is active and we are in teaching mode (capped by Free/Pro plan limit)
  useEffect(() => {
    if (!activeTopic || viewMode === "report") return;
    const interval = setInterval(() => {
      setElapsedSeconds((prev) => {
        if (prev >= maxSessionSeconds) return prev;
        return prev + 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [activeTopic, maxSessionSeconds, viewMode]);

  const speakAiReplyRef = useRef<(text: string) => void>(() => {});
  const handleFinishAndGradeRef = useRef<() => Promise<void>>(async () => {});
  const pauseMicRef = useRef<() => void>(() => {});
  const MAX_GUIDED_TURNS = 4;

  const isExplicitFinishCommand = (text: string): boolean => {
    const normalized = text.trim().toLowerCase().replace(/[.!?]+$/g, "");
    return /^(i'?m done|done|finish|finish session|grade me|score me|end session|that'?s all|that is all|wrap up|ready for my score)$/.test(
      normalized,
    );
  };

  const submitStudentExplanation = useCallback(
    async (rawText: string) => {
      const cleaned = rawText.trim();
      const currentTopic = activeTopicRef.current.trim();
      if (!cleaned || !currentTopic || isBusyRef.current) return;

      // If student explicitly asks to finish/grade after at least 1 explanation, grade immediately instead of extending the chat
      const priorStudentTurns = turnsRef.current.filter(
        (t) => t.role === "student",
      ).length;
      if (priorStudentTurns >= 1 && isExplicitFinishCommand(cleaned)) {
        void handleFinishAndGradeRef.current();
        return;
      }

      // Enforce Free daily session limit on the first turn of a new session
      if (!sessionCountedRef.current && !entitlements.canStartSession) {
        openUpgradeModal({
          featureName: "Unlimited Daily Sessions",
          reason: `You've used all ${entitlements.dailySessionLimit ?? 3} Free sessions today. Upgrade to AscentLab Pro for unlimited sessions and 20-minute timers.`,
        });
        return;
      }

      if (elapsedSeconds >= maxSessionSeconds) {
        openUpgradeModal({
          featureName: "20-Minute Extended Sessions",
          reason: `Your ${entitlements.sessionMaxMinutes}-minute Free timer ended. Click "Finish & Grade Session" now or upgrade to AscentLab Pro for 20-minute deep dives.`,
        });
        return;
      }

      if (!sessionCountedRef.current) {
        sessionCountedRef.current = true;
        void consumeDailySession();
      }

      const currentPersona = personaRef.current;
      const priorHistory: HistoryTurnPayload[] = turnsRef.current.map((t) => ({
        role: t.role,
        text: t.text,
      }));

      const studentTurnId = createId();
      const studentTurn: TranscriptTurn = {
        id: studentTurnId,
        role: "student",
        text: cleaned,
        timestamp: Date.now(),
      };

      isBusyRef.current = true;
      setTurns((prev) => [...prev, studentTurn]);
      setViewMode("session");
      setIsProbing(true);

      const snapshot = whiteboardEnabled
        ? (whiteboardRef.current?.captureWhiteboardSnapshot() ?? null)
        : null;

      try {
        const probeBody = JSON.stringify({
          mode: "probe",
          topic: currentTopic,
          persona: currentPersona,
          customPersona: currentPersona === "custom" ? customPersona : null,
          sessionMode: effectiveSessionMode,
          history: priorHistory,
          latestExplanation: cleaned,
          whiteboardImageBase64: snapshot,
        });

        let res: Response;
        try {
          res = await fetch("/api/feynman", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: probeBody,
          });
          if (res.status === 502 || res.status === 503 || res.status === 504) {
            await new Promise((r) => setTimeout(r, 600));
            res = await fetch("/api/feynman", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: probeBody,
            });
          }
        } catch {
          await new Promise((r) => setTimeout(r, 600));
          res = await fetch("/api/feynman", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: probeBody,
          });
        }

        const data = (await res.json().catch(() => ({}))) as Partial<ProbeResponse> & {
          error?: string;
        };

        if (!res.ok) {
          reportError(
            "ai_api",
            data.error || `Probe failed with HTTP ${res.status}`,
            `mode:probe|status:${res.status}|topic:${currentTopic}`,
          );
          if (res.status === 429) {
            showToast(
              data.error ||
                "Free tier limit reached — wait a few seconds and try again.",
              "warning",
            );
          } else {
            showToast(
              data.error ||
                "Could not reach AscentLab AI right now. Please try again.",
              "error",
            );
          }
          return;
        }

        const flaggedJargon = Array.isArray(data.flagged_jargon)
          ? data.flagged_jargon
          : [];
        const replyText =
          typeof data.reply === "string" && data.reply.trim()
            ? data.reply.trim()
            : "Wait — could you explain that step with a simple everyday example?";
        const observation =
          typeof data.whiteboard_observation === "string"
            ? data.whiteboard_observation.trim()
            : "";

        const readyToGrade =
          Boolean(data.ready_to_grade) ||
          priorHistory.filter((h) => h.role === "student").length + 1 >=
            MAX_GUIDED_TURNS;

        const aiTurn: TranscriptTurn = {
          id: createId(),
          role: "ai",
          text: replyText,
          persona: currentPersona,
          timestamp: Date.now(),
          whiteboardObservation: observation || undefined,
          gapDetected: Boolean(data.gap_detected),
          readyToGrade,
        };

        setTurns((prev) => [
          ...prev.map((turn) =>
            turn.id === studentTurnId ? { ...turn, flaggedJargon } : turn,
          ),
          aiTurn,
        ]);

        // Stop continuous auto-mic loop once the guided Feynman exchange wraps up so chat doesn't keep extending
        if (readyToGrade) {
          pauseMicRef.current();
        }

        speakAiReplyRef.current(replyText);
      } catch (err) {
        reportError(
          "ai_api",
          err instanceof Error ? err.message : "Network error contacting /api/feynman",
          `mode:probe|topic:${currentTopic}`,
        );
        showToast(
          "Network error while contacting /api/feynman. Please check your connection and try again.",
          "error",
        );
      } finally {
        isBusyRef.current = false;
        setIsProbing(false);
      }
    },
    [
      consumeDailySession,
      customPersona,
      effectiveSessionMode,
      elapsedSeconds,
      entitlements.canStartSession,
      entitlements.dailySessionLimit,
      entitlements.sessionMaxMinutes,
      maxSessionSeconds,
      openUpgradeModal,
      reportError,
      showToast,
      whiteboardEnabled,
    ],
  );

  const voice = useFeynmanVoice({
    autoRespond: preferences.autoRespond,
    isMuted: preferences.muted,
    speechRate: preferences.voiceSpeed,
    persona,
    isThinking: isProbing || isGrading,
    onAutoSubmit: (spoken) => {
      void submitStudentExplanation(spoken);
    },
    onVoiceError: (msg) => {
      reportError("voice_recognition", msg, `topic:${activeTopicRef.current}`);
      showToast(msg, "warning");
    },
  });

  useEffect(() => {
    speakAiReplyRef.current = voice.speakAiReply;
    pauseMicRef.current = voice.pauseMic;
  }, [voice.pauseMic, voice.speakAiReply]);

  const startTopicSession = useCallback(
    (rawTopic: string, explicitSubject?: SubjectTag) => {
      const cleaned = rawTopic.trim();
      if (!cleaned) return;

      if (!entitlements.canStartSession) {
        openUpgradeModal({
          featureName: "Unlimited Daily Sessions",
          reason: `You've used all ${entitlements.dailySessionLimit ?? 3} Free sessions today. Upgrade to AscentLab Pro for unlimited daily practice.`,
        });
        return;
      }

      sessionCountedRef.current = false;

      const hadActiveConversation =
        turnsRef.current.length > 0 || gradeReport !== null;
      const isDifferentTopic =
        activeTopicRef.current.trim().toLowerCase() !== cleaned.toLowerCase();

      if (turnsRef.current.length > 0 && gradeReport === null && isDifferentTopic) {
        reportError(
          "session_abandoned",
          `Abandoned session on "${activeTopicRef.current}" after ${turnsRef.current.length} turn(s) without grading.`,
          `switchedTo:${cleaned}`,
        );
      }

      voice.stopAiSpeaking();
      voice.clearLiveTranscript();

      if (hadActiveConversation && isDifferentTopic) {
        whiteboardRef.current?.clear();
      }

      const resolvedSubject = explicitSubject ?? inferSubjectTag(cleaned);
      const nextRound = getNextRoundNumber(sessions, cleaned);
      const priorMatch = sessions.find(
        (s) => s.topic.trim().toLowerCase() === cleaned.toLowerCase(),
      );

      setTopicInput(cleaned);
      setActiveTopic(cleaned);
      setSubjectTag(resolvedSubject);
      setTurns([]);
      setGradeReport(null);
      setViewMode("session");
      setElapsedSeconds(0);
      setRoundNumber(nextRound);
      setPreviousScore(
        priorMatch ? priorMatch.clarityReport.clarity_score : null,
      );
      setPreviousChallenge(
        priorMatch ? priorMatch.clarityReport.next_challenge : null,
      );
      trackActivity({
        action: "session_started",
        topic: cleaned,
        subjectTag: resolvedSubject,
        persona: personaRef.current,
      });
    },
    [
      entitlements.canStartSession,
      entitlements.dailySessionLimit,
      gradeReport,
      openUpgradeModal,
      reportError,
      sessions,
      trackActivity,
      voice,
    ],
  );

  const handleSwitchPersona = useCallback(
    (nextPersona: PersonaId) => {
      if (!isPersonaEnabledByAdmin(nextPersona)) return;
      if (!entitlements.canUsePersona(nextPersona)) {
        const meta = PERSONA_META[nextPersona];
        setIsPersonaMenuOpen(false);
        openUpgradeModal({
          featureName: meta.name,
          reason: `${meta.name} (${meta.roleTag}) is part of AscentLab Pro. Upgrade to unlock all 5 AI personas and the Custom Persona Builder.`,
        });
        return;
      }
      setPersonaOverride(nextPersona);
      setIsPersonaMenuOpen(false);
      void updatePreferences({ defaultPersona: nextPersona });
    },
    [entitlements, isPersonaEnabledByAdmin, openUpgradeModal, updatePreferences],
  );

  const handleExportPdf = useCallback(() => {
    if (!entitlements.canExportPdf) {
      openUpgradeModal({
        featureName: "Export Whiteboard & Notes as PDF",
        reason:
          "Download crisp, printable PDF study sheets with your whiteboard diagram, Clarity Score breakdown, flashcards, and transcript.",
      });
      return;
    }
    const boardImg = whiteboardEnabled
      ? (whiteboardRef.current?.captureWhiteboardDataUrl() ?? null)
      : null;
    const ok = exportStudyNotesAsPdf({
      topic: activeTopic || "Feynman Study Session",
      subjectTag,
      personaName:
        persona === "custom" && customPersona.name.trim()
          ? customPersona.name.trim()
          : PERSONA_META[persona].name,
      roundNumber,
      whiteboardImageDataUrl: boardImg,
      report: gradeReport,
      turns,
    });
    if (!ok) {
      showToast(
        "Allow popups in your browser to export your PDF study sheet.",
        "warning",
      );
    }
  }, [
    activeTopic,
    customPersona.name,
    entitlements.canExportPdf,
    gradeReport,
    openUpgradeModal,
    persona,
    roundNumber,
    showToast,
    subjectTag,
    turns,
    whiteboardEnabled,
  ]);

  const handleManualCheckMe = useCallback(() => {
    const spoken = voice.consumeLiveTranscript();
    if (!spoken) return;
    void submitStudentExplanation(spoken);
  }, [submitStudentExplanation, voice]);

  const handleFinishAndGrade = useCallback(async () => {
    if (
      !activeTopic ||
      turns.length === 0 ||
      isProbing ||
      isGrading ||
      isGradingLockRef.current ||
      isBusyRef.current
    ) {
      return;
    }

    isGradingLockRef.current = true;
    isBusyRef.current = true;
    voice.pauseMic();
    voice.stopAiSpeaking();
    voice.clearLiveTranscript();
    setIsGrading(true);

    const historyPayload: HistoryTurnPayload[] = turns.map((t) => ({
      role: t.role,
      text: t.text,
    }));
    const snapshot = whiteboardEnabled
      ? (whiteboardRef.current?.captureWhiteboardSnapshot() ?? null)
      : null;
    const thumbnail = whiteboardEnabled
      ? (whiteboardRef.current?.captureWhiteboardThumbnail() ?? null)
      : null;

    try {
      const gradeBody = JSON.stringify({
        mode: "grade",
        topic: activeTopic,
        persona,
        customPersona: persona === "custom" ? customPersona : null,
        sessionMode: effectiveSessionMode,
        includeProInsights: entitlements.isPro,
        history: historyPayload,
        whiteboardImageBase64: snapshot,
      });

      let res: Response;
      try {
        res = await fetch("/api/feynman", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: gradeBody,
        });
        if (res.status === 502 || res.status === 503 || res.status === 504) {
          await new Promise((r) => setTimeout(r, 700));
          res = await fetch("/api/feynman", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: gradeBody,
          });
        }
      } catch {
        await new Promise((r) => setTimeout(r, 700));
        res = await fetch("/api/feynman", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: gradeBody,
        });
      }

      const data = (await res.json().catch(() => ({}))) as Partial<GradeResponse> & {
        error?: string;
      };

      if (!res.ok) {
        reportError(
          "ai_api",
          data.error || `Grade failed with HTTP ${res.status}`,
          `mode:grade|status:${res.status}|topic:${activeTopic}`,
        );
        if (res.status === 429) {
          showToast(
            data.error ||
              "Free tier limit reached — wait a few seconds and try again.",
            "warning",
          );
        } else {
          showToast(
            data.error ||
              "Could not generate Clarity Score Report right now. Please try again in a moment.",
            "error",
          );
        }
        return;
      }

      const report = data as GradeResponse;
      setGradeReport(report);
      setViewMode("report");

      await recordCompletedSession({
        topic: activeTopic,
        subjectTag,
        persona,
        sessionMode: effectiveSessionMode,
        customPersonaName:
          persona === "custom" ? customPersona.name.trim() || null : null,
        roundNumber,
        durationSeconds: elapsedSeconds,
        transcript: turnsToStoredMessages(turns),
        clarityReport: report,
        whiteboardThumbnail: thumbnail,
      });
    } catch (err) {
      reportError(
        "ai_api",
        err instanceof Error ? err.message : "Network error while grading session",
        `mode:grade|topic:${activeTopic}`,
      );
      showToast(
        "Network error while grading session. Please check your connection and try again.",
        "error",
      );
    } finally {
      isGradingLockRef.current = false;
      isBusyRef.current = false;
      setIsGrading(false);
    }
  }, [
    activeTopic,
    customPersona,
    effectiveSessionMode,
    elapsedSeconds,
    entitlements.isPro,
    isGrading,
    isProbing,
    persona,
    recordCompletedSession,
    reportError,
    roundNumber,
    showToast,
    subjectTag,
    turns,
    voice,
    whiteboardEnabled,
  ]);

  const handleStartNextRound = useCallback(() => {
    if (!activeTopic || !gradeReport) return;
    if (!entitlements.canStartSession) {
      openUpgradeModal({
        featureName: "Unlimited Daily Sessions",
        reason: `You've used all ${entitlements.dailySessionLimit ?? 3} Free sessions today. Upgrade to AscentLab Pro for unlimited rounds.`,
      });
      return;
    }
    sessionCountedRef.current = false;
    voice.stopAiSpeaking();
    voice.clearLiveTranscript();
    setPreviousScore(gradeReport.clarity_score);
    setPreviousChallenge(gradeReport.next_challenge);
    setRoundNumber((r) => r + 1);
    setTurns([]);
    setGradeReport(null);
    setViewMode("session");
    setElapsedSeconds(0);
  }, [
    activeTopic,
    entitlements.canStartSession,
    entitlements.dailySessionLimit,
    gradeReport,
    openUpgradeModal,
    voice,
  ]);

  const handlePracticeNextFromReplay = useCallback(
    (session: SavedSessionRecord) => {
      voice.stopAiSpeaking();
      voice.clearLiveTranscript();
      setTopicInput(session.topic);
      setActiveTopic(session.topic);
      setSubjectTag(session.subjectTag);
      setPersonaOverride(session.persona);
      setRoundNumber(getNextRoundNumber(sessions, session.topic));
      setPreviousScore(session.clarityReport.clarity_score);
      setPreviousChallenge(session.clarityReport.next_challenge);
      setTurns([]);
      setGradeReport(null);
      setViewMode("session");
      setElapsedSeconds(0);
    },
    [sessions, voice],
  );

  const currentStep: FeynmanStep = useMemo(() => {
    if (!activeTopic) return 1;
    if (viewMode === "report" || roundNumber > 1) return 4;
    const hasAiFeedback = turns.some((t) => t.role === "ai");
    if (hasAiFeedback) return 3;
    return 2;
  }, [activeTopic, roundNumber, turns, viewMode]);

  const studentTurnCount = useMemo(
    () => turns.filter((t) => t.role === "student").length,
    [turns],
  );

  const isReadyToGrade = useMemo(() => {
    if (studentTurnCount === 0) return false;
    const lastTurn = turns[turns.length - 1];
    return Boolean(
      (lastTurn?.role === "ai" && lastTurn.readyToGrade) ||
        studentTurnCount >= MAX_GUIDED_TURNS,
    );
  }, [studentTurnCount, turns]);

  useEffect(() => {
    handleFinishAndGradeRef.current = handleFinishAndGrade;
  }, [handleFinishAndGrade]);

  const activePersonaMeta = PERSONA_META[persona];
  const activePersonaDisplayName =
    persona === "custom" && customPersona.name.trim()
      ? customPersona.name.trim()
      : activePersonaMeta.name;

  return (
    <AppShell fullBleed>
      <div className="flex min-h-dvh flex-1 flex-col bg-[#0D0916] lg:h-dvh lg:overflow-hidden">
        {/* Compact Calm Studio Sub-Header with Seasonal Fairy-Light Garland */}
        <div className="relative flex shrink-0 flex-wrap items-center justify-between gap-2.5 border-b border-white/[0.08] bg-[#130D20] px-4 py-2.5 lg:px-5">
          <StudioFairyLights />
          {/* 4-Step Feynman Progress Indicator (animated progress track + sliding layoutId pill) */}
          <nav
            aria-label="Feynman method progress"
            className="overflow-x-auto pb-0.5 lg:pb-0"
          >
            <ol className="flex items-center gap-1.5">
              {STEPS.map((item, idx) => {
                const isCompleted = item.step < currentStep;
                const isActive = item.step === currentStep;
                return (
                  <li
                    key={item.step}
                    aria-current={isActive ? "step" : undefined}
                    className="flex shrink-0 items-center gap-1.5"
                  >
                    <div
                      className={`relative flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                        isActive
                          ? "border-transparent text-[#F8FAFC]"
                          : isCompleted
                            ? "border-white/[0.08] bg-[#1a1229] text-[#C4B5FD]"
                            : "border-transparent bg-transparent text-[#94A3B8]"
                      }`}
                    >
                      {isActive && (
                        <motion.span
                          layoutId="active-feynman-step"
                          transition={SNAPPY_SPRING}
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0 z-0 rounded-lg border border-purple-400/45 bg-[#1B1530]"
                        />
                      )}
                      <span
                        aria-hidden="true"
                        className={`relative z-10 flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-bold transition-colors ${
                          isActive
                            ? "bg-gradient-to-br from-[#7C3AED] to-[#D946EF] text-white"
                            : isCompleted
                              ? "bg-[#7C3AED] text-white"
                              : "bg-white/[0.08] text-[#94A3B8]"
                        }`}
                      >
                        {isCompleted ? <Check className="h-2.5 w-2.5" /> : item.step}
                      </span>
                      <span className="relative z-10 hidden sm:inline">
                        {item.label}
                      </span>
                      <span className="relative z-10 sm:hidden">
                        {item.shortLabel}
                      </span>
                    </div>
                    {idx < STEPS.length - 1 && (
                      <span
                        aria-hidden="true"
                        className="relative h-[2px] w-3.5 overflow-hidden rounded-full bg-white/[0.08]"
                      >
                        <motion.span
                          initial={false}
                          animate={{ scaleX: isCompleted ? 1 : 0 }}
                          transition={{ duration: 0.3, ease: SMOOTH_EASE }}
                          className="absolute inset-0 origin-left bg-gradient-to-r from-[#7C3AED] to-[#D946EF]"
                        />
                      </span>
                    )}
                  </li>
                );
              })}
            </ol>
          </nav>

          {/* Studio Utilities: Oral Exam Mode, Timer Cap, Voice Mute, Quick History */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              aria-pressed={effectiveSessionMode === "oral_exam"}
              onClick={() => {
                if (!entitlements.canUseOralExamMode) {
                  openUpgradeModal({
                    featureName: "Timed Oral Exam Simulator",
                    reason:
                      "Simulate high-pressure timed oral exams with strict rubric follow-ups and zero hand-holding.",
                  });
                  return;
                }
                setSessionMode((m) =>
                  m === "oral_exam" ? "standard" : "oral_exam",
                );
              }}
              className={`inline-flex min-h-8 items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                effectiveSessionMode === "oral_exam"
                  ? "border-[#D946EF]/60 bg-[#D946EF]/18 text-[#F5D0FE]"
                  : "border-white/[0.08] bg-[#1a1229] text-[#CBD5E1] hover:border-purple-400/25 hover:text-white"
              }`}
            >
              <Timer className="h-3.5 w-3.5 text-[#D946EF]" aria-hidden="true" />
              <span className="hidden md:inline">
                {effectiveSessionMode === "oral_exam" ? "Oral Exam" : "Exam Sim"}
              </span>
              {!entitlements.canUseOralExamMode && <ProBadge locked />}
            </button>

            <div
              aria-label={
                effectiveSessionMode === "oral_exam"
                  ? `Oral exam time remaining ${formatDuration(remainingSeconds)}`
                  : `Session timer ${formatDuration(elapsedSeconds)} of ${formatDuration(maxSessionSeconds)}`
              }
              className={`inline-flex min-h-8 items-center gap-1.5 rounded-lg border px-2.5 py-1 font-mono text-xs font-semibold tabular-nums ${
                isTimeCapReached || isOralExamLowTime
                  ? "border-rose-500/55 bg-rose-500/15 text-rose-200"
                  : effectiveSessionMode === "oral_exam"
                    ? "border-[#D946EF]/45 bg-[#D946EF]/12 text-[#F5D0FE]"
                    : "border-white/[0.08] bg-[#1a1229] text-[#F8FAFC]"
              }`}
            >
              <Clock className="h-3.5 w-3.5 text-[#C4B5FD]" aria-hidden="true" />
              <span>
                {effectiveSessionMode === "oral_exam"
                  ? `${formatDuration(remainingSeconds)} left`
                  : `${formatDuration(elapsedSeconds)} / ${formatDuration(maxSessionSeconds)}`}
              </span>
            </div>

            <button
              type="button"
              aria-pressed={preferences.muted}
              aria-label={preferences.muted ? "Unmute AI voice" : "Mute AI voice"}
              title={preferences.muted ? "Unmute AI voice" : "Mute AI voice"}
              onClick={() =>
                void updatePreferences({ muted: !preferences.muted })
              }
              className={`inline-flex min-h-8 items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                preferences.muted
                  ? "border-rose-500/35 bg-rose-500/10 text-rose-300"
                  : "border-white/[0.08] bg-[#1a1229] text-[#F8FAFC] hover:border-purple-400/25"
              }`}
            >
              {preferences.muted ? (
                <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Volume2 className="h-3.5 w-3.5 text-[#C4B5FD]" aria-hidden="true" />
              )}
              <span className="hidden sm:inline">
                {preferences.muted ? "Muted" : "Voice"}
              </span>
            </button>

            <button
              type="button"
              aria-controls="history-drawer"
              aria-expanded={isHistoryOpen}
              onClick={() => setIsHistoryOpen(true)}
              className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-white/[0.08] bg-[#1a1229] px-2.5 py-1 text-xs font-medium text-[#F8FAFC] transition-colors hover:border-purple-400/25"
            >
              <History className="h-3.5 w-3.5 text-[#C4B5FD]" aria-hidden="true" />
              <span>History</span>
              {sessions.length > 0 && (
                <span className="rounded bg-white/[0.08] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#C4B5FD]">
                  {sessions.length}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Split-Screen Workspace: 58% Whiteboard / 42% Coach Panel */}
        {/* Main Split-Screen Studio Workspace (viewport-locked so chat scrolls internally & never extends) */}
        <main className="grid min-h-0 flex-1 grid-cols-1 gap-4 p-4 lg:grid-cols-[minmax(0,58%)_minmax(0,42%)] lg:overflow-hidden">
          {/* Left Panel: Interactive Whiteboard */}
          <div className="relative min-h-[440px] lg:h-full lg:min-h-0">
            <CardSnowdrifts variant="launch" />
            {whiteboardEnabled ? (
              <WhiteboardCanvas
                ref={whiteboardRef}
                topic={activeTopic}
                showDotGrid={preferences.showDotGrid}
                onToggleDotGrid={(next) =>
                  void updatePreferences({ showDotGrid: next })
                }
                canUploadPhoto={entitlements.canUploadDiagramPhoto}
                onLockedPhotoUpload={() =>
                  openUpgradeModal({
                    featureName: "Handwritten Notes & Photo Vision",
                    reason:
                      "Upload photos of handwritten notes, homework, or textbook diagrams onto your whiteboard so AscentLab Vision can quiz you on them.",
                  })
                }
                canExportPdf={entitlements.canExportPdf}
                onExportPdf={handleExportPdf}
              />
            ) : (
              <div className="flex h-full min-h-[440px] flex-col items-center justify-center rounded-2xl border border-white/[0.08] bg-[#130D20] p-8 text-center">
                <Sparkles
                  className="mb-3 h-7 w-7 text-amber-300"
                  aria-hidden="true"
                />
                <h2 className="text-base font-semibold text-[#F8FAFC]">
                  Whiteboard Temporarily Paused
                </h2>
                <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-[#94A3B8]">
                  An administrator has temporarily paused the whiteboard canvas.
                  You can still teach aloud or type your explanations in the
                  coach panel on the right.
                </p>
              </div>
            )}
          </div>

          {/* Right Panel: Persona Header, Topic Switcher (if empty), Transcript/Report, Voice Controls */}
          <aside
            aria-label="AscentLab teaching coach panel"
            className="relative flex h-[620px] max-h-[82dvh] min-h-0 flex-col rounded-2xl border border-white/[0.08] bg-[#130D20] lg:h-full lg:max-h-none"
          >
            <CardSnowdrifts variant="compact" />
            <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl">
            {/* Active Persona Header Card */}
            <div className="shrink-0 space-y-3 border-b border-white/[0.08] bg-[#130D20] px-4 py-3.5">
              <div className="flex items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="relative inline-flex shrink-0">
                    <PersonaAvatar
                      persona={persona}
                      size={48}
                      voiceStatus={voice.voiceStatus}
                    />
                    <SantaHatOverlay size="sm" />
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <h1 className="truncate text-sm font-semibold tracking-tight text-[#F8FAFC]">
                        {activePersonaDisplayName}
                      </h1>
                      <span className="rounded-md border border-white/[0.08] bg-[#1a1229] px-1.5 py-0.5 text-[10px] font-medium text-[#C4B5FD]">
                        {activePersonaMeta.roleTag}
                      </span>
                      {effectiveSessionMode === "oral_exam" && (
                        <span className="rounded-md border border-[#D946EF]/40 bg-[#D946EF]/15 px-1.5 py-0.5 text-[10px] font-semibold text-[#F5D0FE]">
                          Oral Exam
                        </span>
                      )}
                    </div>
                    {activeTopic ? (
                      <p className="mt-0.5 truncate text-xs text-[#94A3B8]">
                        <span className="font-medium text-[#F8FAFC]">
                          {activeTopic}
                        </span>{" "}
                        • {subjectTag} • Round {roundNumber}
                        {" • "}
                        <span className="font-mono text-[#C4B5FD]">
                          Turn {Math.min(studentTurnCount, MAX_GUIDED_TURNS)}/{MAX_GUIDED_TURNS}
                        </span>
                      </p>
                    ) : (
                      <p className="mt-0.5 text-xs text-[#94A3B8]">
                        Pick a concept below to start teaching
                      </p>
                    )}
                  </div>
                </div>

                {/* All-6 Persona Switcher Dropdown */}
                <div className="relative">
                  <button
                    type="button"
                    aria-expanded={isPersonaMenuOpen}
                    onClick={() => setIsPersonaMenuOpen((o) => !o)}
                    className="inline-flex min-h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-white/[0.08] bg-[#1a1229] px-2.5 py-1 text-[11px] font-medium text-[#CBD5E1] transition-colors hover:border-purple-400/25 hover:text-[#F8FAFC]"
                  >
                    <span className="hidden sm:inline">Switch AI</span>
                    <ChevronDown
                      className="h-3.5 w-3.5 shrink-0 text-[#C4B5FD]"
                      aria-hidden="true"
                    />
                  </button>

                  {isPersonaMenuOpen && (
                    <div className="absolute right-0 top-10 z-40 w-64 rounded-xl border border-white/[0.1] bg-[#130D20] p-1.5 shadow-[0_20px_50px_rgba(0,0,0,0.75)]">
                      {ALL_PERSONA_IDS.map((id) => {
                        const meta = PERSONA_META[id];
                        const locked = !entitlements.canUsePersona(id);
                        const paused = !isPersonaEnabledByAdmin(id);
                        const active = persona === id;
                        return (
                          <button
                            key={id}
                            type="button"
                            disabled={paused}
                            onClick={() => handleSwitchPersona(id)}
                            className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition-colors disabled:opacity-40 ${
                              active
                                ? "bg-[#1B1530] text-white"
                                : "text-[#CBD5E1] hover:bg-white/[0.05] hover:text-white"
                            }`}
                          >
                            <div className="min-w-0">
                              <p className="truncate font-semibold">
                                {meta.name}
                              </p>
                              <p className="truncate text-[10px] text-[#94A3B8]">
                                {meta.roleTag}
                              </p>
                            </div>
                            {locked ? (
                              <ProBadge locked />
                            ) : active ? (
                              <Check
                                className="h-3.5 w-3.5 shrink-0 text-[#D946EF]"
                                aria-hidden="true"
                              />
                            ) : null}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              {/* Pro Custom Persona Quick Editor */}
              {persona === "custom" && entitlements.canUseCustomPersona && (
                <div className="grid grid-cols-1 gap-2 rounded-xl border border-[#D946EF]/30 bg-[#1a1229] p-2.5 sm:grid-cols-2">
                  <input
                    type="text"
                    aria-label="Custom persona name"
                    value={customPersona.name}
                    onChange={(e) =>
                      setCustomPersona((prev) => ({
                        ...prev,
                        name: e.target.value,
                      }))
                    }
                    placeholder="Interviewer Name"
                    className="min-h-8 rounded-lg border border-white/[0.08] bg-[#130D20] px-2.5 py-1 text-xs text-white focus:border-[#7C3AED] focus:outline-none"
                  />
                  <input
                    type="text"
                    aria-label="Custom persona instructions"
                    value={customPersona.instructions}
                    onChange={(e) =>
                      setCustomPersona((prev) => ({
                        ...prev,
                        instructions: e.target.value,
                      }))
                    }
                    placeholder="Questioning style..."
                    className="min-h-8 rounded-lg border border-white/[0.08] bg-[#130D20] px-2.5 py-1 text-xs text-white focus:border-[#7C3AED] focus:outline-none"
                  />
                </div>
              )}

              {/* Oral Exam Simulator Live Defense HUD */}
              {effectiveSessionMode === "oral_exam" &&
                activeTopic &&
                viewMode === "session" && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#D946EF]/35 bg-[#D946EF]/10 px-3 py-2 text-[11px] text-[#F5D0FE]">
                    <span className="inline-flex items-center gap-1.5 font-semibold">
                      <Timer className="h-3.5 w-3.5 text-[#D946EF]" aria-hidden="true" />
                      <span>Oral Exam Simulator Active</span>
                    </span>
                    <span className="text-[#E9D5FF]/90">
                      Formal defense · Strict rubric · Countdown{" "}
                      <strong className="font-mono text-white">
                        {formatDuration(remainingSeconds)}
                      </strong>
                    </span>
                  </div>
                )}

              {/* Gentle Session Timer Cap Banner */}
              {isTimeCapReached && viewMode === "session" && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-400/35 bg-amber-500/10 px-3 py-2 text-xs text-amber-100">
                  <span>
                    {entitlements.sessionMaxMinutes}-min session timer reached.
                    {!entitlements.isPro && " Upgrade for 20-min deep dives."}
                  </span>
                  {!entitlements.isPro && (
                    <button
                      type="button"
                      onClick={() =>
                        openUpgradeModal({
                          featureName: "20-Minute Sessions",
                          reason:
                            "Free sessions cap at 5 minutes. Upgrade to AscentLab Pro for 20-minute extended teaching sessions.",
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-lg bg-gradient-to-r from-[#7C3AED] to-[#D946EF] px-2.5 py-1 text-[11px] font-semibold text-white"
                    >
                      <Crown className="h-3 w-3" aria-hidden="true" />
                      <span>Upgrade</span>
                    </button>
                  )}
                </div>
              )}

              {/* Inline Topic Picker when user navigates directly to /studio without a topic */}
              {!activeTopic && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    startTopicSession(topicInput, subjectTag);
                  }}
                  className="space-y-2 pt-1"
                >
                  <div className="flex items-center gap-2">
                    <label htmlFor="studio-topic-input" className="visually-hidden">
                      What concept will you teach today?
                    </label>
                    <input
                      id="studio-topic-input"
                      type="text"
                      value={topicInput}
                      onChange={(e) => {
                        setTopicInput(e.target.value);
                        setSubjectTag(inferSubjectTag(e.target.value));
                      }}
                      placeholder="Topic to teach today..."
                      className="h-9 min-w-0 flex-1 rounded-xl border border-white/[0.08] bg-[#1a1229] px-3 py-1.5 text-sm text-[#F8FAFC] placeholder:text-[#94A3B8]/70 focus:border-[#7C3AED] focus:outline-none"
                    />
                    <select
                      aria-label="Subject tag"
                      value={subjectTag}
                      onChange={(e) =>
                        setSubjectTag(e.target.value as SubjectTag)
                      }
                      className="h-9 shrink-0 rounded-xl border border-white/[0.08] bg-[#1a1229] px-2.5 py-1.5 text-xs font-medium text-[#F8FAFC] focus:border-[#7C3AED] focus:outline-none"
                    >
                      {SUBJECT_TAGS.map((tag) => (
                        <option key={tag} value={tag} className="bg-[#130D20]">
                          {tag}
                        </option>
                      ))}
                    </select>
                    <button
                      type="submit"
                      disabled={!topicInput.trim()}
                      className="inline-flex h-9 shrink-0 items-center gap-1 whitespace-nowrap rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#D946EF] px-3 py-1.5 text-xs font-semibold text-white transition-all hover:brightness-110 disabled:opacity-40"
                    >
                      <Play className="h-3 w-3 fill-current" aria-hidden="true" />
                      <span>Start</span>
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {PRESET_TOPICS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() =>
                          startTopicSession(preset, inferSubjectTag(preset))
                        }
                        className="rounded-lg border border-white/[0.08] bg-[#1a1229] px-2.5 py-1 text-[11px] font-medium text-[#CBD5E1] transition-colors hover:border-purple-400/25 hover:text-white"
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                </form>
              )}

              {/* Prominent Finish & Grade CTA once >= 1 student turn exists */}
              {studentTurnCount >= 1 && viewMode === "session" && (
                <button
                  type="button"
                  disabled={isGrading || isProbing}
                  onClick={() => void handleFinishAndGrade()}
                  className="inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#D946EF] px-4 py-2 text-xs font-semibold text-white transition-all hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isGrading ? (
                    <>
                      <Loader2
                        className="h-4 w-4 animate-spin"
                        aria-hidden="true"
                      />
                      <span>Scoring Your Clarity &amp; Whiteboard...</span>
                    </>
                  ) : (
                    <>
                      <Award className="h-4 w-4" aria-hidden="true" />
                      <span>Finish &amp; Grade Session</span>
                      <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    </>
                  )}
                </button>
              )}
            </div>

            {/* Center Body: Clarity Report OR Live Transcript + Voice Controls */}
            {viewMode === "report" && gradeReport ? (
              <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
                {!user && (
                  <div className="flex items-center justify-between gap-2 border-b border-white/[0.08] bg-[#1a1229] px-4 py-2.5 text-xs">
                    <span className="flex items-center gap-1.5 text-[#CBD5E1]">
                      <Cloud
                        className="h-3.5 w-3.5 text-[#C4B5FD]"
                        aria-hidden="true"
                      />
                      Save this score &amp; sketch to the cloud?
                    </span>
                    <Link
                      href="/auth?next=/vault"
                      className="shrink-0 font-semibold text-[#C4B5FD] hover:text-white"
                    >
                      Create free account →
                    </Link>
                  </div>
                )}
                <ClarityReportView
                  topic={activeTopic}
                  roundNumber={roundNumber}
                  previousScore={previousScore}
                  report={gradeReport}
                  isPro={entitlements.isPro}
                  onExportPdf={handleExportPdf}
                  onAddGapToQueue={(concept, note) => {
                    void addStudyTopic({
                      topic: concept,
                      subjectTag,
                      notes: note,
                    });
                  }}
                  onUnlockFeature={(featureName, reason) =>
                    openUpgradeModal({ featureName, reason })
                  }
                  onStartNextRound={handleStartNextRound}
                  onBackToTranscript={() => setViewMode("session")}
                />
              </div>
            ) : (
              <>
                <TranscriptFeed
                  turns={turns}
                  topic={activeTopic}
                  persona={persona}
                  liveTranscript={voice.liveTranscript}
                  isThinking={isProbing || isGrading}
                  roundNumber={roundNumber}
                  previousChallenge={previousChallenge}
                  readyToGrade={isReadyToGrade}
                  isGrading={isGrading}
                  onFinishAndGrade={() => void handleFinishAndGrade()}
                />

                <VoiceControls
                  topic={activeTopic}
                  voiceStatus={voice.voiceStatus}
                  isSpeechSupported={voice.isSpeechSupported}
                  isMicActive={voice.isMicActive}
                  isAiSpeaking={voice.isAiSpeaking}
                  autoRespond={preferences.autoRespond}
                  onToggleAutoRespond={() =>
                    void updatePreferences({
                      autoRespond: !preferences.autoRespond,
                    })
                  }
                  speechRate={preferences.voiceSpeed}
                  onToggleSpeechRate={() =>
                    void updatePreferences({
                      voiceSpeed: preferences.voiceSpeed === 1 ? 1.15 : 1,
                    })
                  }
                  liveTranscript={voice.liveTranscript}
                  silenceCountdownActive={voice.silenceCountdownActive}
                  onToggleMic={() => {
                    if (!voiceModeEnabled) {
                      showToast(
                        "Voice mode is temporarily paused by an administrator.",
                        "info",
                      );
                      return;
                    }
                    voice.toggleMic();
                  }}
                  onStopAiSpeaking={voice.stopAiSpeaking}
                  onManualCheckMe={handleManualCheckMe}
                  onSendText={(txt) => void submitStudentExplanation(txt)}
                  isBusy={isProbing || isGrading}
                  voiceDisabledByAdmin={!voiceModeEnabled}
                />
              </>
            )}
            </div>
          </aside>
        </main>
      </div>

      {/* Quick History Drawer inside Studio */}
      <HistoryDrawer
        isOpen={isHistoryOpen}
        isCloudUser={Boolean(user)}
        isLoadingCloud={isDataLoading}
        sessions={sessions}
        onClose={() => setIsHistoryOpen(false)}
        onRefreshCloud={() => void refreshCloudData()}
        onOpenAuth={() => router.push("/auth?next=/studio")}
        onReplaySession={(session, progressionLabel) => {
          voice.pauseMic();
          voice.stopAiSpeaking();
          setReplayTarget({ session, progressionLabel });
        }}
        onDeleteSession={removeSession}
        onClearLocalAll={clearGuestSessions}
      />

      {/* Read-Only Session Replay Modal */}
      <SessionReplayModal
        session={replayTarget?.session ?? null}
        progressionLabel={replayTarget?.progressionLabel ?? null}
        onClose={() => setReplayTarget(null)}
        onPracticeNextRound={handlePracticeNextFromReplay}
      />
    </AppShell>
  );
}
