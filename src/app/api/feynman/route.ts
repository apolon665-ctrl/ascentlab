import { NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import { STUDIO_CONFIG, isValidPersonaId } from "@/config/studioConfig";
import type {
  CustomPersonaConfig,
  DeepGapAnalysisItem,
  FeynmanApiRequest,
  FlashcardItem,
  GradeResponse,
  HistoryTurnPayload,
  PersonaId,
  ProbeResponse,
  SessionMode,
} from "@/lib/types";

const MODEL_ID = STUDIO_CONFIG.aiModel;
const PLACEHOLDER_KEYS = new Set([
  "",
  "PASTE_YOUR_GOOGLE_AI_STUDIO_KEY_HERE",
  "YOUR_API_KEY",
  "YOUR_GEMINI_API_KEY",
]);

const PROBE_RESPONSE_SCHEMA = {
  type: "object",
  properties: {
    reply: {
      type: "string",
      description:
        "One short, natural, conversational follow-up question strictly under 2 sentences, spoken directly to the student.",
    },
    flagged_jargon: {
      type: "array",
      description:
        "Textbook jargon, buzzwords, or unexplained technical phrases the student used in their latest explanation.",
      items: {
        type: "object",
        properties: {
          term: {
            type: "string",
            description:
              "Exact word or short phrase copied verbatim from the student's latest explanation.",
          },
          reason: {
            type: "string",
            description:
              "Short plain-English explanation of why this term needs to be broken down more simply.",
          },
        },
        required: ["term", "reason"],
        additionalProperties: false,
      },
    },
    whiteboard_observation: {
      type: "string",
      description:
        "Brief 1-sentence note about what is drawn on the student's whiteboard sketch and whether it matches their explanation, or an empty string if no whiteboard image was provided or the board is blank.",
    },
    gap_detected: {
      type: "boolean",
      description:
        "True if the student used unexplained jargon, skipped a logical step, or had a mismatch between speech and sketch.",
    },
    ready_to_grade: {
      type: "boolean",
      description:
        "True when the student has completed enough turns (Turn 4+) OR explained the concept clearly enough to wrap up and receive their Clarity Score Report without asking another open-ended follow-up question.",
    },
  },
  required: [
    "reply",
    "flagged_jargon",
    "whiteboard_observation",
    "gap_detected",
    "ready_to_grade",
  ],
  additionalProperties: false,
};

const GRADE_RESPONSE_SCHEMA = {
  type: "object",
  properties: {
    clarity_score: {
      type: "integer",
      description: "Overall Feynman clarity score from 0 to 100.",
    },
    subscores: {
      type: "object",
      properties: {
        simplicity: {
          type: "integer",
          description: "0-100 score for plain-English simplicity and avoiding unexplained jargon.",
        },
        logic: {
          type: "integer",
          description: "0-100 score for step-by-step logical flow and cause-and-effect completeness.",
        },
        visual_alignment: {
          type: "integer",
          description:
            "0-100 score for how clearly the whiteboard diagram aligned with and supported the spoken explanation (give a fair neutral score around 40-55 if the whiteboard was left blank, noting how sketching helps).",
        },
      },
      required: ["simplicity", "logic", "visual_alignment"],
      additionalProperties: false,
    },
    strengths: {
      type: "array",
      items: { type: "string" },
      description: "2 to 4 concrete things the student explained clearly.",
    },
    flagged_jargon: {
      type: "array",
      description: "Unexplained jargon or technical terms used during the session, paired with simpler plain-English phrasing.",
      items: {
        type: "object",
        properties: {
          term: { type: "string" },
          simpler_way: { type: "string" },
        },
        required: ["term", "simpler_way"],
        additionalProperties: false,
      },
    },
    skipped_steps: {
      type: "array",
      items: { type: "string" },
      description: "Specific missing logical links, hidden assumptions, or conceptual gaps.",
    },
    whiteboard_feedback: {
      type: "string",
      description:
        "Actionable feedback on whether the sketch matched the spoken explanation and how to make the visual diagram clearer.",
    },
    next_challenge: {
      type: "string",
      description:
        "One targeted, motivating Simplify & Refine challenge for Round 2 so the student can beat their score.",
    },
  },
  required: [
    "clarity_score",
    "subscores",
    "strengths",
    "flagged_jargon",
    "skipped_steps",
    "whiteboard_feedback",
    "next_challenge",
  ],
  additionalProperties: false,
};

const GRADE_PRO_RESPONSE_SCHEMA = {
  ...GRADE_RESPONSE_SCHEMA,
  properties: {
    ...GRADE_RESPONSE_SCHEMA.properties,
    deep_gap_analysis: {
      type: "array",
      description:
        "2 to 4 exact missing underlying concepts or exam-critical links, explaining why each matters and how to fix it.",
      items: {
        type: "object",
        properties: {
          concept: { type: "string" },
          why_it_matters: { type: "string" },
          how_to_fix: { type: "string" },
        },
        required: ["concept", "why_it_matters", "how_to_fix"],
        additionalProperties: false,
      },
    },
    flashcards: {
      type: "array",
      description:
        "4 to 6 crisp active-recall flashcards (question front, concise plain-English answer back) targeting weak spots from this session.",
      items: {
        type: "object",
        properties: {
          front: { type: "string" },
          back: { type: "string" },
        },
        required: ["front", "back"],
        additionalProperties: false,
      },
    },
  },
  required: [
    ...GRADE_RESPONSE_SCHEMA.required,
    "deep_gap_analysis",
    "flashcards",
  ],
};

function sanitizeBase64Image(raw?: string | null): string | null {
  if (!raw || typeof raw !== "string") return null;
  const cleaned = raw
    .trim()
    .replace(/^data:image\/[a-zA-Z+.-]+;base64,/, "")
    .replace(/\s+/g, "");
  if (!cleaned || cleaned.length < 32) return null;
  // Cap at ~3MB base64 to keep latency low and reject oversized payloads
  if (cleaned.length > 4_000_000) return null;
  return cleaned;
}

function formatHistory(history: HistoryTurnPayload[]): string {
  if (!Array.isArray(history) || history.length === 0) {
    return "(No prior turns yet — this is the start of the student's explanation.)";
  }
  return history
    .slice(-16)
    .map((turn, idx) => {
      const speaker = turn.role === "student" ? "Student" : "AI Listener";
      return `${idx + 1}. ${speaker}: ${String(turn.text ?? "").trim()}`;
    })
    .join("\n");
}

function buildProbeSystemInstruction(
  persona: PersonaId,
  topic: string,
  customPersona?: CustomPersonaConfig | null,
  sessionMode?: SessionMode,
): string {
  const base = STUDIO_CONFIG.personas[persona].buildProbeSystemPrompt(
    topic,
    customPersona
      ? {
          name: customPersona.name,
          instructions: customPersona.instructions,
        }
      : undefined,
  );
  if (sessionMode === "oral_exam") {
    return [
      base,
      "ORAL EXAM SIMULATOR MODE ACTIVE:",
      "- Treat this as a timed formal oral exam defense. Do NOT give away hints or soften tough logical gaps.",
      "- Push for crisp definitions, mechanisms, and clear visual diagrams under time pressure.",
    ].join("\n");
  }
  return base;
}

function buildGradeSystemInstruction(
  persona: PersonaId,
  topic: string,
  includeProInsights: boolean,
  sessionMode?: SessionMode,
): string {
  const parts = [STUDIO_CONFIG.buildGradeSystemPrompt(persona, topic)];
  if (sessionMode === "oral_exam") {
    parts.push(
      "This session ran in Timed Oral Exam Simulator Mode — grade rigorously as an oral defense.",
    );
  }
  if (includeProInsights) {
    parts.push(
      "ASCENTLAB PRO DEEP INSIGHTS REQUIRED:",
      "- Populate deep_gap_analysis with 2-4 exact missing underlying concepts, why each matters, and a concrete 1-sentence fix.",
      "- Populate flashcards with 4-6 high-yield active-recall Q&A cards targeting the student's exact gaps and jargon.",
    );
  }
  return parts.join("\n");
}

function parseJsonSafely<T>(rawText: string | null | undefined): T {
  if (!rawText) {
    throw new Error("Model returned an empty response.");
  }
  const trimmed = rawText.trim();
  const unfenced = trimmed
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  try {
    return JSON.parse(unfenced) as T;
  } catch (firstErr) {
    // Fallback: extract the outermost balanced JSON object if extra text surrounded it
    const firstBrace = unfenced.indexOf("{");
    const lastBrace = unfenced.lastIndexOf("}");
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      return JSON.parse(unfenced.slice(firstBrace, lastBrace + 1)) as T;
    }
    throw firstErr;
  }
}

function isRetryableModelFailure(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const record = err as Record<string, unknown>;
  const status = record.status ?? record.statusCode ?? record.code;
  if (status === 502 || status === 503 || status === 504 || status === "503") {
    return true;
  }
  const msg = String(record.message ?? "").toLowerCase();
  return (
    msg.includes("503") ||
    msg.includes("high demand") ||
    msg.includes("unavailable") ||
    msg.includes("unterminated string") ||
    msg.includes("unexpected end of json") ||
    msg.includes("empty response") ||
    msg.includes("expected property name") ||
    msg.includes("not valid json")
  );
}

function clampScore(value: unknown, fallback = 50): number {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(0, Math.min(100, Math.round(n)));
}

function isRateLimitError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const record = err as Record<string, unknown>;
  const status = record.status ?? record.statusCode ?? record.code;
  if (status === 429 || status === "429" || status === "RESOURCE_EXHAUSTED") {
    return true;
  }
  const msg = String(record.message ?? "").toLowerCase();
  return (
    msg.includes("429") ||
    msg.includes("resource_exhausted") ||
    msg.includes("rate limit") ||
    msg.includes("too many requests") ||
    msg.includes("quota")
  );
}

const INTERACTION_REQUEST_OPTIONS = {
  timeout_ms: 22_000,
  retries: {
    strategy: "attempt-count-backoff" as const,
    maxRetries: 1,
    backoff: {
      initialInterval: 350,
      maxInterval: 1000,
      exponent: 2,
      maxElapsedTime: 1800,
    },
    retryConnectionErrors: true,
  },
  // Do not let the SDK silently sleep on 429 Retry-After past the serverless
  // timeout; return HTTP 429 immediately so the UI shows the rate-limit toast.
  retry_codes: ["502", "503", "504"],
};

function isTimeoutError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const record = err as Record<string, unknown>;
  const name = String(record.name ?? "").toLowerCase();
  const msg = String(record.message ?? "").toLowerCase();
  return (
    name.includes("abort") ||
    name.includes("timeout") ||
    msg.includes("timed out") ||
    msg.includes("timeout") ||
    msg.includes("aborted")
  );
}

export async function POST(request: Request) {
  const startedAt = Date.now();
  const apiKey = (process.env.GEMINI_API_KEY ?? "").trim();
  if (
    PLACEHOLDER_KEYS.has(apiKey) ||
    apiKey.toUpperCase().includes("PASTE_YOUR")
  ) {
    return NextResponse.json(
      {
        error:
          "GEMINI_API_KEY is missing or still set to the placeholder. Add your free Google AI Studio API key to .env.local and restart the dev server.",
        code: "MISSING_API_KEY",
      },
      { status: 500 },
    );
  }

  let body: Partial<FeynmanApiRequest>;
  try {
    body = (await request.json()) as Partial<FeynmanApiRequest>;
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body.", code: "INVALID_BODY" },
      { status: 400 },
    );
  }

  const mode = body.mode;
  const topic = typeof body.topic === "string" ? body.topic.trim() : "";
  const persona: PersonaId = isValidPersonaId(body.persona)
    ? body.persona
    : "fifth_grader";
  const sessionMode: SessionMode =
    body.sessionMode === "oral_exam" ? "oral_exam" : "standard";
  const customPersona: CustomPersonaConfig | null =
    persona === "custom" &&
    body.customPersona &&
    typeof body.customPersona === "object" &&
    typeof body.customPersona.name === "string"
      ? {
          name: body.customPersona.name.trim().slice(0, 80),
          roleTag:
            typeof body.customPersona.roleTag === "string"
              ? body.customPersona.roleTag.trim().slice(0, 60)
              : undefined,
          instructions:
            typeof body.customPersona.instructions === "string"
              ? body.customPersona.instructions.trim().slice(0, 500)
              : "",
        }
      : null;
  const includeProInsights =
    mode === "grade" && Boolean(body.includeProInsights);
  const history: HistoryTurnPayload[] = Array.isArray(body.history)
    ? body.history
    : [];
  const whiteboardBase64 = sanitizeBase64Image(body.whiteboardImageBase64);

  if (mode !== "probe" && mode !== "grade") {
    return NextResponse.json(
      { error: 'Invalid mode. Expected "probe" or "grade".', code: "INVALID_MODE" },
      { status: 400 },
    );
  }

  if (!topic) {
    return NextResponse.json(
      { error: "Please provide a topic before starting.", code: "MISSING_TOPIC" },
      { status: 400 },
    );
  }

  const ai = new GoogleGenAI({ apiKey });

  try {
    if (mode === "probe") {
      const latestExplanation =
        typeof body.latestExplanation === "string"
          ? body.latestExplanation.trim()
          : "";

      if (!latestExplanation) {
        return NextResponse.json(
          {
            error: "Please speak or type an explanation first.",
            code: "MISSING_EXPLANATION",
          },
          { status: 400 },
        );
      }

      const studentTurnNumber =
        history.filter((turn) => turn.role === "student").length + 1;
      const MAX_GUIDED_TURNS = 4;

      const pacingGuidance =
        studentTurnNumber >= MAX_GUIDED_TURNS
          ? `PACING (FINAL TURN ${studentTurnNumber} of ${MAX_GUIDED_TURNS}): Do NOT ask another follow-up question or extend the chat further. Give a brief, warm 1-2 sentence closing acknowledgement of what clicked and invite the student to click "Finish & Grade Session" for their Clarity Score Report. You MUST set ready_to_grade to true.`
          : studentTurnNumber === MAX_GUIDED_TURNS - 1
            ? `PACING (Turn ${studentTurnNumber} of ${MAX_GUIDED_TURNS}): If the student already explained the core idea clearly with no major remaining gaps, wrap up in 1-2 sentences without asking another question and set ready_to_grade to true. Otherwise, ask ONE final short clarifying question (max 2 sentences) and set ready_to_grade to false.`
            : `PACING (Turn ${studentTurnNumber} of ${MAX_GUIDED_TURNS}): Ask ONE crisp, targeted follow-up question (strictly under 2 sentences) probing the biggest unexplained jargon term, skipped logical link, or whiteboard gap. Set ready_to_grade to false unless the student completely mastered the topic already.`;

      const textPrompt = [
        `Topic being taught: "${topic}"`,
        `Current teaching turn: ${studentTurnNumber} of ${MAX_GUIDED_TURNS}`,
        "",
        "Conversation history so far:",
        formatHistory(history),
        "",
        `Student's latest explanation: "${latestExplanation}"`,
        "",
        whiteboardBase64
          ? "A snapshot of the student's current whiteboard drawing is attached right after this text. Inspect it and check whether it matches what the student just explained."
          : "The student's whiteboard is currently blank (no image attached). Set whiteboard_observation to an empty string.",
        "",
        pacingGuidance,
        "",
        "Return strict JSON matching the schema.",
      ].join("\n");

      const inputParts: Array<
        | { type: "text"; text: string }
        | { type: "image"; data: string; mime_type: "image/jpeg" }
      > = [{ type: "text", text: textPrompt }];

      if (whiteboardBase64) {
        inputParts.push({
          type: "image",
          data: whiteboardBase64,
          mime_type: "image/jpeg",
        });
      }

      const runProbe = async (thinkingLevel: "low" | "minimal") => {
        const interaction = await ai.interactions.create(
          {
            model: MODEL_ID,
            system_instruction: buildProbeSystemInstruction(
              persona,
              topic,
              customPersona,
              sessionMode,
            ),
            input: inputParts,
            generation_config: {
              thinking_level: thinkingLevel,
              // Include generous headroom so thinking tokens never truncate structured JSON
              max_output_tokens: 1400,
            },
            response_format: {
              type: "text",
              mime_type: "application/json",
              schema: PROBE_RESPONSE_SCHEMA,
            },
            store: false,
            automatic_continuation: false,
          },
          INTERACTION_REQUEST_OPTIONS,
        );
        return parseJsonSafely<Partial<ProbeResponse>>(interaction.output_text);
      };

      let parsed: Partial<ProbeResponse>;
      try {
        parsed = await runProbe("low");
      } catch (firstErr) {
        if (isRateLimitError(firstErr) || !isRetryableModelFailure(firstErr)) {
          throw firstErr;
        }
        console.warn("[/api/feynman] probe retry with minimal thinking:", {
          reason: firstErr instanceof Error ? firstErr.message : "parse_or_503",
        });
        parsed = await runProbe("minimal");
      }

      console.info("[/api/feynman]", {
        mode: "probe",
        hasImage: Boolean(whiteboardBase64),
        imageChars: whiteboardBase64?.length ?? 0,
        durationMs: Date.now() - startedAt,
      });

      const normalized: ProbeResponse = {
        reply:
          typeof parsed.reply === "string" && parsed.reply.trim()
            ? parsed.reply.trim()
            : "Wait, can you walk me through how that actually works with a simple everyday example?",
        flagged_jargon: Array.isArray(parsed.flagged_jargon)
          ? parsed.flagged_jargon
              .filter(
                (item): item is { term: string; reason: string } =>
                  Boolean(item) &&
                  typeof item.term === "string" &&
                  item.term.trim().length > 0 &&
                  typeof item.reason === "string" &&
                  item.reason.trim().length > 0,
              )
              .map((item) => ({
                term: item.term.trim(),
                reason: item.reason.trim(),
              }))
          : [],
        whiteboard_observation:
          whiteboardBase64 && typeof parsed.whiteboard_observation === "string"
            ? parsed.whiteboard_observation.trim()
            : "",
        gap_detected: Boolean(parsed.gap_detected),
        ready_to_grade:
          Boolean(parsed.ready_to_grade) || studentTurnNumber >= MAX_GUIDED_TURNS,
      };

      return NextResponse.json(normalized);
    }

    // Mode 2: grade
    if (history.length === 0) {
      return NextResponse.json(
        {
          error: "Complete at least one explanation turn before grading.",
          code: "EMPTY_SESSION",
        },
        { status: 400 },
      );
    }

    const personaLabel =
      persona === "custom" && customPersona?.name
        ? customPersona.name
        : STUDIO_CONFIG.personas[persona].name;

    const gradePrompt = [
      `Topic taught: "${topic}"`,
      `Listener persona used: ${personaLabel}`,
      sessionMode === "oral_exam"
        ? "Session mode: Timed Oral Exam Simulator"
        : "Session mode: Standard Feynman Practice",
      "",
      "Full session transcript:",
      formatHistory(history),
      "",
      whiteboardBase64
        ? "The student's final whiteboard sketch (or uploaded diagram photo + annotations) is attached right after this text. Evaluate how accurately and clearly the visual supports their explanation."
        : "The student did not draw on the whiteboard during this session.",
      "",
      "Keep every bullet and text field crisp and concise (1-2 short sentences max).",
      "Return strict JSON matching the Clarity Score Report schema.",
    ].join("\n");

    const gradeInput: Array<
      | { type: "text"; text: string }
      | { type: "image"; data: string; mime_type: "image/jpeg" }
    > = [{ type: "text", text: gradePrompt }];

    if (whiteboardBase64) {
      gradeInput.push({
        type: "image",
        data: whiteboardBase64,
        mime_type: "image/jpeg",
      });
    }

    const runGrade = async (thinkingLevel: "low" | "minimal") => {
      const interaction = await ai.interactions.create(
        {
          model: MODEL_ID,
          system_instruction: buildGradeSystemInstruction(
            persona,
            topic,
            includeProInsights,
            sessionMode,
          ),
          input: gradeInput,
          generation_config: {
            thinking_level: thinkingLevel,
            // Generous token headroom so Pro insights + flashcards never truncate JSON
            max_output_tokens: includeProInsights ? 3800 : 2400,
          },
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema: includeProInsights
              ? GRADE_PRO_RESPONSE_SCHEMA
              : GRADE_RESPONSE_SCHEMA,
          },
          store: false,
          automatic_continuation: false,
        },
        INTERACTION_REQUEST_OPTIONS,
      );
      return parseJsonSafely<Partial<GradeResponse>>(interaction.output_text);
    };

    let parsed: Partial<GradeResponse>;
    try {
      // Pro grading returns larger structured JSON; minimal thinking stays fast under edge timeouts
      parsed = await runGrade(includeProInsights ? "minimal" : "low");
    } catch (firstErr) {
      if (isRateLimitError(firstErr) || !isRetryableModelFailure(firstErr)) {
        throw firstErr;
      }
      console.warn("[/api/feynman] grade retry with minimal thinking:", {
        reason: firstErr instanceof Error ? firstErr.message : "parse_or_503",
      });
      parsed = await runGrade("minimal");
    }

    console.info("[/api/feynman]", {
      mode: "grade",
      hasImage: Boolean(whiteboardBase64),
      imageChars: whiteboardBase64?.length ?? 0,
      durationMs: Date.now() - startedAt,
    });

    const normalizedGrade: GradeResponse = {
      clarity_score: clampScore(parsed.clarity_score, 65),
      subscores: {
        simplicity: clampScore(parsed.subscores?.simplicity, 65),
        logic: clampScore(parsed.subscores?.logic, 65),
        visual_alignment: clampScore(parsed.subscores?.visual_alignment, 50),
      },
      strengths: Array.isArray(parsed.strengths)
        ? parsed.strengths
            .filter((s): s is string => typeof s === "string" && s.trim().length > 0)
            .map((s) => s.trim())
        : ["You kicked off the explanation and engaged with follow-up questions."],
      flagged_jargon: Array.isArray(parsed.flagged_jargon)
        ? parsed.flagged_jargon
            .filter(
              (item): item is { term: string; simpler_way: string } =>
                Boolean(item) &&
                typeof item.term === "string" &&
                item.term.trim().length > 0 &&
                typeof item.simpler_way === "string" &&
                item.simpler_way.trim().length > 0,
            )
            .map((item) => ({
              term: item.term.trim(),
              simpler_way: item.simpler_way.trim(),
            }))
        : [],
      skipped_steps: Array.isArray(parsed.skipped_steps)
        ? parsed.skipped_steps
            .filter((s): s is string => typeof s === "string" && s.trim().length > 0)
            .map((s) => s.trim())
        : [],
      whiteboard_feedback:
        typeof parsed.whiteboard_feedback === "string" &&
        parsed.whiteboard_feedback.trim()
          ? parsed.whiteboard_feedback.trim()
          : whiteboardBase64
            ? "Your sketch adds helpful visual anchors; labeling key arrows or variables will make it even easier to follow."
            : "Try sketching a simple labeled diagram next round to visually anchor your explanation.",
      next_challenge:
        typeof parsed.next_challenge === "string" && parsed.next_challenge.trim()
          ? parsed.next_challenge.trim()
          : `Re-explain "${topic}" in 60 seconds using one concrete everyday analogy and a labeled sketch with zero textbook jargon.`,
    };

    if (includeProInsights) {
      const deepGaps: DeepGapAnalysisItem[] = Array.isArray(
        parsed.deep_gap_analysis,
      )
        ? parsed.deep_gap_analysis
            .filter(
              (item): item is DeepGapAnalysisItem =>
                Boolean(item) &&
                typeof item.concept === "string" &&
                item.concept.trim().length > 0 &&
                typeof item.why_it_matters === "string" &&
                typeof item.how_to_fix === "string",
            )
            .slice(0, 6)
            .map((item) => ({
              concept: item.concept.trim(),
              why_it_matters: item.why_it_matters.trim(),
              how_to_fix: item.how_to_fix.trim(),
            }))
        : [];
      const cards: FlashcardItem[] = Array.isArray(parsed.flashcards)
        ? parsed.flashcards
            .filter(
              (card): card is FlashcardItem =>
                Boolean(card) &&
                typeof card.front === "string" &&
                card.front.trim().length > 0 &&
                typeof card.back === "string" &&
                card.back.trim().length > 0,
            )
            .slice(0, 8)
            .map((card) => ({
              front: card.front.trim(),
              back: card.back.trim(),
            }))
        : [];

      if (deepGaps.length > 0) normalizedGrade.deep_gap_analysis = deepGaps;
      if (cards.length > 0) normalizedGrade.flashcards = cards;
    }

    return NextResponse.json(normalizedGrade);
  } catch (err) {
    const durationMs = Date.now() - startedAt;
    if (isRateLimitError(err)) {
      console.warn("[/api/feynman] rate limited", { mode, durationMs });
      return NextResponse.json(
        {
          error:
            "Free tier limit reached — wait a few seconds and try again.",
          code: "RATE_LIMIT",
        },
        { status: 429 },
      );
    }

    if (isTimeoutError(err)) {
      console.error("[/api/feynman] Gemini timeout", { mode, durationMs });
      return NextResponse.json(
        {
          error:
            "AI grading took longer than expected — tap Finish & Grade again in a moment.",
          code: "TIMEOUT",
        },
        { status: 504 },
      );
    }

    const message =
      err instanceof Error ? err.message : "Unexpected Gemini API error.";

    console.error("[/api/feynman] Gemini API error:", {
      mode,
      durationMs,
      message,
    });

    return NextResponse.json(
      {
        error: `Could not reach Gemini (${message}). Please try again in a moment.`,
        code: "GEMINI_ERROR",
      },
      { status: 500 },
    );
  }
}
