"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { STUDIO_CONFIG } from "@/config/studioConfig";
import { PERSONA_META, type PersonaId, type VoiceStatus } from "@/lib/types";

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionResultListLike {
  length: number;
  [index: number]: SpeechRecognitionResultLike;
}

interface SpeechRecognitionEventLike extends Event {
  resultIndex: number;
  results: SpeechRecognitionResultListLike;
}

interface SpeechRecognitionErrorEventLike extends Event {
  error: string;
  message?: string;
}

interface SpeechRecognitionInstanceLike extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onstart: ((ev: Event) => void) | null;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: SpeechRecognitionErrorEventLike) => void) | null;
  onend: ((ev: Event) => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionConstructorLike = new () => SpeechRecognitionInstanceLike;

declare global {
  interface Window {
    SpeechRecognition?: SpeechRecognitionConstructorLike;
    webkitSpeechRecognition?: SpeechRecognitionConstructorLike;
  }
}

interface UseFeynmanVoiceOptions {
  autoRespond: boolean;
  isMuted: boolean;
  speechRate: 1 | 1.15;
  persona: PersonaId;
  isThinking: boolean;
  onAutoSubmit: (transcript: string) => void;
  onVoiceError?: (message: string) => void;
}

const SILENCE_DELAY_MS = STUDIO_CONFIG.voice.silenceDelayMs;
const MIN_AUTO_SUBMIT_WORDS = STUDIO_CONFIG.voice.minAutoSubmitWords;

function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

function noopSubscribe(): () => void {
  return () => {};
}

function getSpeechSupportClient(): boolean {
  if (typeof window === "undefined") return true;
  return Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
}

function getSpeechSupportServer(): boolean {
  return true;
}

export function useFeynmanVoice({
  autoRespond,
  isMuted,
  speechRate,
  persona,
  isThinking,
  onAutoSubmit,
  onVoiceError,
}: UseFeynmanVoiceOptions) {
  const isSpeechSupported = useSyncExternalStore(
    noopSubscribe,
    getSpeechSupportClient,
    getSpeechSupportServer,
  );

  const [isMicActive, setIsMicActive] = useState(false);
  const [isAiSpeakingState, setIsAiSpeakingState] = useState(false);
  const [liveTranscript, setLiveTranscript] = useState("");
  const [silenceCountdownState, setSilenceCountdownState] = useState(false);

  const recognitionRef = useRef<SpeechRecognitionInstanceLike | null>(null);
  const isMicWantedRef = useRef(false);
  const isAiSpeakingRef = useRef(false);
  const isThinkingRef = useRef(isThinking);
  const autoRespondRef = useRef(autoRespond);
  const isMutedRef = useRef(isMuted);
  const speechRateRef = useRef(speechRate);
  const personaRef = useRef(persona);
  const onAutoSubmitRef = useRef(onAutoSubmit);
  const onVoiceErrorRef = useRef(onVoiceError);
  const startHardwareRef = useRef<() => void>(() => {});

  const finalSegmentsRef = useRef("");
  const currentSessionFinalRef = useRef("");
  const latestTranscriptRef = useRef("");
  const silenceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const restartTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const utteranceTokenRef = useRef(0);

  useEffect(() => {
    isThinkingRef.current = isThinking;
  }, [isThinking]);

  useEffect(() => {
    autoRespondRef.current = autoRespond;
  }, [autoRespond]);

  useEffect(() => {
    isMutedRef.current = isMuted;
  }, [isMuted]);

  useEffect(() => {
    speechRateRef.current = speechRate;
  }, [speechRate]);

  useEffect(() => {
    personaRef.current = persona;
  }, [persona]);

  useEffect(() => {
    onAutoSubmitRef.current = onAutoSubmit;
  }, [onAutoSubmit]);

  useEffect(() => {
    onVoiceErrorRef.current = onVoiceError;
  }, [onVoiceError]);

  // Pure timer/hardware helpers (no setState inside, safe to call from effects)
  const clearSilenceTimerOnly = useCallback(() => {
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
  }, []);

  const clearRestartTimer = useCallback(() => {
    if (restartTimerRef.current) {
      clearTimeout(restartTimerRef.current);
      restartTimerRef.current = null;
    }
  }, []);

  const stopRecognitionHardware = useCallback(() => {
    clearSilenceTimerOnly();
    clearRestartTimer();
    const rec = recognitionRef.current;
    if (rec) {
      rec.onresult = null;
      rec.onerror = null;
      rec.onend = null;
      rec.onstart = null;
      try {
        rec.stop();
      } catch {
        // Ignore if already stopped
      }
      try {
        rec.abort();
      } catch {
        // Ignore
      }
      recognitionRef.current = null;
    }
  }, [clearRestartTimer, clearSilenceTimerOnly]);

  const startRecognitionHardware = useCallback(() => {
    if (typeof window === "undefined") return;
    if (!isMicWantedRef.current) return;
    if (isAiSpeakingRef.current || isThinkingRef.current) return;

    const Ctor = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Ctor) {
      isMicWantedRef.current = false;
      setIsMicActive(false);
      return;
    }

    stopRecognitionHardware();

    const recognition = new Ctor();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = "en-US";

    recognition.onresult = (event: SpeechRecognitionEventLike) => {
      if (isAiSpeakingRef.current || isThinkingRef.current) return;

      // Rebuild this SpeechRecognition session's transcript from index 0 on every event
      // so browsers that re-emit finalized segments (Chrome/Android) never duplicate or extend text.
      let sessionFinal = "";
      let sessionInterim = "";

      for (let i = 0; i < event.results.length; i += 1) {
        const result = event.results[i];
        const piece = (result[0]?.transcript ?? "").trim();
        if (!piece) continue;
        if (result.isFinal) {
          sessionFinal = sessionFinal ? `${sessionFinal} ${piece}` : piece;
        } else {
          sessionInterim = sessionInterim
            ? `${sessionInterim} ${piece}`
            : piece;
        }
      }

      currentSessionFinalRef.current = sessionFinal;

      const combined = [
        finalSegmentsRef.current,
        sessionFinal,
        sessionInterim,
      ]
        .filter(Boolean)
        .join(" ")
        .replace(/\s+/g, " ")
        .trim();

      latestTranscriptRef.current = combined;
      setLiveTranscript(combined);

      clearSilenceTimerOnly();
      setSilenceCountdownState(false);

      if (
        autoRespondRef.current &&
        countWords(combined) >= MIN_AUTO_SUBMIT_WORDS
      ) {
        setSilenceCountdownState(true);
        silenceTimerRef.current = setTimeout(() => {
          const textToSend = latestTranscriptRef.current.trim();
          if (
            !textToSend ||
            countWords(textToSend) < MIN_AUTO_SUBMIT_WORDS ||
            isThinkingRef.current ||
            isAiSpeakingRef.current
          ) {
            setSilenceCountdownState(false);
            return;
          }

          // Pause mic immediately before sending so we never echo or double-submit
          stopRecognitionHardware();
          finalSegmentsRef.current = "";
          currentSessionFinalRef.current = "";
          latestTranscriptRef.current = "";
          setLiveTranscript("");
          setSilenceCountdownState(false);

          onAutoSubmitRef.current(textToSend);
        }, SILENCE_DELAY_MS);
      }
    };

    recognition.onerror = (event: SpeechRecognitionErrorEventLike) => {
      const code = event.error;
      if (code === "aborted" || code === "no-speech") {
        return;
      }

      if (code === "not-allowed" || code === "service-not-allowed") {
        isMicWantedRef.current = false;
        setIsMicActive(false);
        setSilenceCountdownState(false);
        stopRecognitionHardware();
        onVoiceErrorRef.current?.(
          "Microphone access was blocked. Allow microphone permissions in your browser or use the text box below.",
        );
        return;
      }

      if (code === "audio-capture") {
        isMicWantedRef.current = false;
        setIsMicActive(false);
        setSilenceCountdownState(false);
        stopRecognitionHardware();
        onVoiceErrorRef.current?.(
          "No microphone detected. Plug in a mic or type your explanation below.",
        );
      }
    };

    recognition.onend = () => {
      if (recognitionRef.current === recognition) {
        recognitionRef.current = null;
      }
      // Preserve finalized text from this ended instance cleanly before restarting
      if (currentSessionFinalRef.current) {
        finalSegmentsRef.current = [
          finalSegmentsRef.current,
          currentSessionFinalRef.current,
        ]
          .filter(Boolean)
          .join(" ")
          .replace(/\s+/g, " ")
          .trim();
        currentSessionFinalRef.current = "";
      }
      if (
        isMicWantedRef.current &&
        !isAiSpeakingRef.current &&
        !isThinkingRef.current
      ) {
        clearRestartTimer();
        restartTimerRef.current = setTimeout(() => {
          startHardwareRef.current();
        }, 250);
      }
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
    } catch {
      // Ignore InvalidStateError if browser is still tearing down prior handle
    }
  }, [clearRestartTimer, clearSilenceTimerOnly, stopRecognitionHardware]);

  useEffect(() => {
    startHardwareRef.current = startRecognitionHardware;
  }, [startRecognitionHardware]);

  const stopAiSpeaking = useCallback(() => {
    utteranceTokenRef.current += 1;
    isAiSpeakingRef.current = false;
    setIsAiSpeakingState(false);

    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore
      }
    }

    if (isMicWantedRef.current && !isThinkingRef.current) {
      clearRestartTimer();
      restartTimerRef.current = setTimeout(() => {
        startHardwareRef.current();
      }, 160);
    }
  }, [clearRestartTimer]);

  const speakAiReply = useCallback(
    (text: string) => {
      const clean = text.trim();
      if (!clean) return;

      // STRICT ANTI-ECHO LOCK: stop recognition immediately before TTS begins
      stopRecognitionHardware();
      setSilenceCountdownState(false);

      if (
        isMutedRef.current ||
        typeof window === "undefined" ||
        !("speechSynthesis" in window)
      ) {
        isAiSpeakingRef.current = false;
        setIsAiSpeakingState(false);
        if (isMicWantedRef.current && !isThinkingRef.current) {
          clearRestartTimer();
          restartTimerRef.current = setTimeout(() => {
            startHardwareRef.current();
          }, 180);
        }
        return;
      }

      const token = utteranceTokenRef.current + 1;
      utteranceTokenRef.current = token;

      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore
      }

      isAiSpeakingRef.current = true;
      setIsAiSpeakingState(true);

      const utterance = new SpeechSynthesisUtterance(clean);
      utterance.rate = speechRateRef.current;
      utterance.pitch = PERSONA_META[personaRef.current].voicePitch;
      utterance.lang = "en-US";

      const voices = window.speechSynthesis.getVoices();
      if (voices.length > 0) {
        const preferred =
          voices.find(
            (v) =>
              v.lang.startsWith("en") &&
              /google|natural|aria|jenny|samantha|zira/i.test(v.name),
          ) ?? voices.find((v) => v.lang.startsWith("en"));
        if (preferred) {
          utterance.voice = preferred;
        }
      }

      const handleSpeechDone = () => {
        if (utteranceTokenRef.current !== token) return;
        isAiSpeakingRef.current = false;
        setIsAiSpeakingState(false);

        // Resume recognition ONLY inside onend/onerror after AI finishes speaking
        if (isMicWantedRef.current && !isThinkingRef.current) {
          clearRestartTimer();
          restartTimerRef.current = setTimeout(() => {
            if (
              utteranceTokenRef.current === token &&
              isMicWantedRef.current &&
              !isAiSpeakingRef.current &&
              !isThinkingRef.current
            ) {
              startHardwareRef.current();
            }
          }, 220);
        }
      };

      utterance.onend = handleSpeechDone;
      utterance.onerror = handleSpeechDone;

      try {
        window.speechSynthesis.speak(utterance);
      } catch {
        handleSpeechDone();
      }
    },
    [clearRestartTimer, stopRecognitionHardware],
  );

  // Cancel TTS hardware cleanly if muted while speaking
  useEffect(() => {
    if (!isMuted || !isAiSpeakingRef.current) return;
    utteranceTokenRef.current += 1;
    isAiSpeakingRef.current = false;
    const resetTimer = setTimeout(() => {
      setIsAiSpeakingState(false);
    }, 0);
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore
      }
    }
    if (isMicWantedRef.current && !isThinkingRef.current) {
      clearRestartTimer();
      restartTimerRef.current = setTimeout(() => {
        startHardwareRef.current();
      }, 160);
    }
    return () => clearTimeout(resetTimer);
  }, [clearRestartTimer, isMuted]);

  // Pause mic hardware while thinking; resume afterward if mic is wanted
  useEffect(() => {
    if (isThinking) {
      stopRecognitionHardware();
    } else if (isMicWantedRef.current && !isAiSpeakingRef.current) {
      clearRestartTimer();
      restartTimerRef.current = setTimeout(() => {
        startHardwareRef.current();
      }, 150);
    }
  }, [clearRestartTimer, isThinking, stopRecognitionHardware]);

  const toggleMic = useCallback(() => {
    if (!isSpeechSupported) {
      onVoiceErrorRef.current?.(
        "Voice recognition requires Chrome or Edge. You can still type your explanation below.",
      );
      return;
    }

    if (isMicWantedRef.current) {
      isMicWantedRef.current = false;
      setIsMicActive(false);
      setSilenceCountdownState(false);
      stopRecognitionHardware();
    } else {
      if (isAiSpeakingRef.current) {
        utteranceTokenRef.current += 1;
        isAiSpeakingRef.current = false;
        setIsAiSpeakingState(false);
        if (typeof window !== "undefined" && "speechSynthesis" in window) {
          try {
            window.speechSynthesis.cancel();
          } catch {
            // Ignore
          }
        }
      }
      isMicWantedRef.current = true;
      setIsMicActive(true);
      if (!isThinkingRef.current) {
        startRecognitionHardware();
      }
    }
  }, [isSpeechSupported, startRecognitionHardware, stopRecognitionHardware]);

  const pauseMic = useCallback(() => {
    isMicWantedRef.current = false;
    setIsMicActive(false);
    setSilenceCountdownState(false);
    stopRecognitionHardware();
  }, [stopRecognitionHardware]);

  const consumeLiveTranscript = useCallback((): string => {
    const captured = latestTranscriptRef.current.trim();
    stopRecognitionHardware();
    setSilenceCountdownState(false);
    finalSegmentsRef.current = "";
    currentSessionFinalRef.current = "";
    latestTranscriptRef.current = "";
    setLiveTranscript("");
    return captured;
  }, [stopRecognitionHardware]);

  const clearLiveTranscript = useCallback(() => {
    stopRecognitionHardware();
    setSilenceCountdownState(false);
    finalSegmentsRef.current = "";
    currentSessionFinalRef.current = "";
    latestTranscriptRef.current = "";
    setLiveTranscript("");
  }, [stopRecognitionHardware]);

  useEffect(() => {
    return () => {
      utteranceTokenRef.current += 1;
      isMicWantedRef.current = false;
      stopRecognitionHardware();
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        try {
          window.speechSynthesis.cancel();
        } catch {
          // Ignore
        }
      }
    };
  }, [stopRecognitionHardware]);

  const isAiSpeaking = isAiSpeakingState && !isMuted;
  const silenceCountdownActive =
    silenceCountdownState && isMicActive && !isThinking && !isAiSpeaking;

  const voiceStatus: VoiceStatus = isThinking
    ? "thinking"
    : isAiSpeaking
      ? "speaking"
      : isMicActive
        ? "listening"
        : "idle";

  return {
    isSpeechSupported,
    isMicActive,
    isAiSpeaking,
    voiceStatus,
    liveTranscript,
    silenceCountdownActive,
    toggleMic,
    pauseMic,
    speakAiReply,
    stopAiSpeaking,
    consumeLiveTranscript,
    clearLiveTranscript,
  };
}
