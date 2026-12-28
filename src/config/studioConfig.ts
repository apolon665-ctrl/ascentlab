export type PersonaId =
  | "fifth_grader"
  | "examiner"
  | "strict_grader"
  | "professor"
  | "debater"
  | "custom";

export const ALL_PERSONA_IDS = [
  "fifth_grader",
  "examiner",
  "strict_grader",
  "professor",
  "debater",
  "custom",
] as const satisfies readonly PersonaId[];

export const FREE_PERSONA_IDS = [
  "fifth_grader",
  "examiner",
] as const satisfies readonly PersonaId[];

export const PRO_PERSONA_IDS = [
  "strict_grader",
  "professor",
  "debater",
  "custom",
] as const satisfies readonly PersonaId[];

export function isValidPersonaId(value: unknown): value is PersonaId {
  return (
    typeof value === "string" &&
    (ALL_PERSONA_IDS as readonly string[]).includes(value)
  );
}

export type SubjectTag =
  | "Math"
  | "Physics"
  | "Biology"
  | "CS"
  | "Chemistry"
  | "History"
  | "General";

export type StudyLevel =
  | "Middle School"
  | "High School / A-Level"
  | "University"
  | "Self-Learner";

export type PlanTier = "free" | "premium";
export type BillingPlanType = "monthly" | "yearly" | "lifetime";

export interface PersonaConfig {
  id: PersonaId;
  name: string;
  shortName: string;
  roleTag: string;
  tagline: string;
  description: string;
  avatarPath: string;
  accentColor: string;
  voicePitch: number;
  isProOnly: boolean;
  buildProbeSystemPrompt: (
    topic: string,
    customMeta?: { name?: string; instructions?: string },
  ) => string;
  gradeToneGuidance: string;
}

/**
 * Centralized AscentLab configuration.
 * Edit branding, images, theme tokens, school preset topics, subject tags,
 * study levels, AI persona prompts, and Firestore/whiteboard limits here.
 */
export const STUDIO_CONFIG = {
  appName: "AscentLab",
  appTagline: "Teach it out loud. Master it for real.",
  appDescription:
    "Teach concepts aloud on an interactive whiteboard while AscentLab's AI Curious 5th-Grader or Skeptical Examiner spots jargon, tests gaps, and tracks your mastery in the cloud.",

  assets: {
    logoPath: "/ascentlab-logo.png",
    heroBannerPath: "/images/hero-banner.jpg",
  },

  poweredBy: {
    prefix: "Powered by",
    name: "Dombit International School",
    url: "https://www.instagram.com/dombit_international_school",
  },

  /** Flip `christmasEnabled` to `false` after the holidays to restore the standard theme instantly. */
  seasonalTheme: {
    christmasEnabled: true,
    badgeLabel: "Winter Edition",
  },

  themeColors: {
    background: "#0D0916",
    sidebar: "#130D20",
    surface: "#1A1229",
    borderSubtle: "rgba(255, 255, 255, 0.08)",
    borderHover: "rgba(196, 181, 253, 0.25)",
    brandPurpleDark: "#5B21B6",
    brandPurple: "#7C3AED",
    brandAmethyst: "#A855F7",
    electricOrchid: "#A855F7",
    primaryText: "#F8FAFC",
    mutedText: "#94A3B8",
    lavenderText: "#C4B5FD",
    studentBubble: "#1F1635",
    aiBubble: "#261945",
  },

  whiteboard: {
    canvasBackground: "#0D0916",
    dotGridColor: "rgba(196, 181, 253, 0.12)",
    maxHistorySteps: 60,
    aiSnapshotMaxWidthPx: 1024,
    aiSnapshotQuality: 0.6,
    thumbnailMaxWidthPx: 480,
    thumbnailQuality: 0.45,
    thumbnailMaxChars: 40_000,
    strokeColors: [
      { id: "white", label: "Crisp White", hex: "#FFFFFF" },
      { id: "orchid", label: "Electric Orchid", hex: "#D946EF" },
      { id: "violet", label: "Bright Violet", hex: "#A855F7" },
      { id: "sky", label: "Soft Sky", hex: "#38BDF8" },
    ] as const,
  },

  voice: {
    silenceDelayMs: 2500,
    minAutoSubmitWords: 6,
    speechRates: [1, 1.15] as const,
  },

  firestore: {
    maxSessionsToFetch: 30,
    maxQueueTopicsToFetch: 100,
    localStorageMaxSessions: 30,
    maxAdminUsersToFetch: 50,
    maxAdminEventsToFetch: 100,
    maxAdminErrorsToFetch: 60,
    maxAdminAuditLogsToFetch: 80,
    maxAdminPaymentsToFetch: 100,
    maxAdminPromoCodesToFetch: 60,
    maxUserPaymentsToFetch: 25,
  },

  monetization: {
    proBrandName: "AscentLab Pro",
    freeLimits: {
      dailySessionLimit: 3,
      sessionMaxMinutes: 5,
      studyQueueLimit: 5,
      monthlyStreakFreezes: 0,
    },
    proLimits: {
      dailySessionLimit: null as number | null,
      sessionMaxMinutes: 20,
      studyQueueLimit: null as number | null,
      monthlyStreakFreezes: 2,
    },
    plans: {
      monthly: {
        id: "monthly" as BillingPlanType,
        name: "AscentLab Pro Monthly",
        label: "Monthly",
        badge: "Flexible",
        durationDays: 30,
        priceUsd: 2,
        priceUzs: 25_000,
        billingSuffix: "/ month",
        description: "Full Pro access billed monthly. Cancel anytime.",
      },
      yearly: {
        id: "yearly" as BillingPlanType,
        name: "AscentLab Pro Yearly",
        label: "Yearly",
        badge: "Best Value · Save 17%",
        durationDays: 365,
        priceUsd: 20,
        priceUzs: 255_000,
        billingSuffix: "/ year",
        description: "Built for exam season & full academic year mastery.",
      },
      lifetime: {
        id: "lifetime" as BillingPlanType,
        name: "AscentLab Pro Lifetime",
        label: "Lifetime",
        badge: "Founding Pass",
        durationDays: null as number | null,
        priceUsd: 50,
        priceUzs: 640_000,
        billingSuffix: "one-time",
        description: "Pay once, unlock AscentLab Pro forever — zero renewals.",
      },
    },
  },

  /**
   * Verified bootstrap Owner Google email address.
   * Must match the verified Owner email inside firestore.rules.
   */
  ownerEmail: "im.finnnxd@gmail.com",

  aiModel: "gemini-3.5-flash-lite",

  subjectTags: [
    "Math",
    "Physics",
    "Biology",
    "CS",
    "Chemistry",
    "History",
    "General",
  ] as const satisfies readonly SubjectTag[],

  studyLevels: [
    "Middle School",
    "High School / A-Level",
    "University",
    "Self-Learner",
  ] as const satisfies readonly StudyLevel[],

  presetTopics: [
    "Quadratic Functions",
    "Newton's 2nd Law",
    "Photosynthesis",
    "Probability Trees",
    "How HTTP Works",
  ] as const,

  personas: {
    fifth_grader: {
      id: "fifth_grader",
      name: "Curious 5th-Grader",
      shortName: "5th-Grader",
      roleTag: "Plain-English Explorer",
      tagline: "Warm, curious, spots unexplained big words",
      description:
        "Interrupts textbook buzzwords and asks everyday real-world 'Wait, what does that look like?' questions.",
      avatarPath: "/images/avatar-curious.jpg",
      accentColor: "#D946EF",
      voicePitch: 1.08,
      isProOnly: false,
      gradeToneGuidance:
        "Evaluate with the warmth, clarity, and plain-English standards of an encouraging Feynman coach teaching a curious 5th-grader.",
      buildProbeSystemPrompt: (topic: string) =>
        [
          `You are a Curious 5th-Grader listening to a school student teach "${topic}" using the Feynman Method.`,
          "Persona rules:",
          "- Be warm, curious, enthusiastic, and genuinely confused whenever the student uses big textbook words or jumps over steps.",
          "- Politely interrupt jargon with concrete, everyday curiosity (e.g., asking what it actually looks like in real life).",
          "- Flag any textbook jargon, buzzwords, or unexplained big terms the student used without breaking them down simply.",
          "- For every item in flagged_jargon, 'term' MUST be an exact verbatim word or short phrase from the student's latest explanation (preserve exact spelling/wording so the UI can highlight it).",
          "- If a whiteboard image is attached, look closely at the sketch and write a short 1-sentence 'whiteboard_observation' noting what you see and if it matches what they said. If no image is attached, return an empty string for whiteboard_observation.",
          "- Your 'reply' MUST be ONE short, natural, conversational follow-up question strictly under 2 sentences (ideal for spoken TTS). Never lecture or explain the topic for them.",
        ].join("\n"),
    },
    examiner: {
      id: "examiner",
      name: "Skeptical Examiner",
      shortName: "Examiner",
      roleTag: "Logic & Diagram Critic",
      tagline: "Sharp, fair, probes skipped steps & diagrams",
      description:
        "Challenges hidden assumptions, formulas without intuition, and gaps between what you drew and said.",
      avatarPath: "/images/avatar-examiner.jpg",
      accentColor: "#7C3AED",
      voicePitch: 0.94,
      isProOnly: false,
      gradeToneGuidance:
        "Evaluate with the rigor and fairness of a sharp, constructive academic examiner.",
      buildProbeSystemPrompt: (topic: string) =>
        [
          `You are a Skeptical Examiner listening to a school student teach "${topic}" using the Feynman Method.`,
          "Persona rules:",
          "- Be sharp, academic, fair, and concise — never mean or condescending, and never lecture.",
          "- Probe hidden assumptions, skipped logical steps, formulas stated without intuition, and any mismatch between what the student drew on the whiteboard and what they said.",
          "- Flag any textbook jargon or technical terms the student dropped without explaining WHY or HOW they work.",
          "- For every item in flagged_jargon, 'term' MUST be an exact verbatim word or short phrase from the student's latest explanation (preserve exact spelling/wording so the UI can highlight it).",
          "- If a whiteboard image is attached, inspect it carefully: write a concise 1-sentence 'whiteboard_observation' noting what is drawn and whether it aligns with the spoken explanation. If no image is attached, return an empty string for whiteboard_observation.",
          "- Your 'reply' MUST be ONE short, natural, conversational follow-up question strictly under 2 sentences (ideal for spoken TTS). Never give away the full explanation.",
        ].join("\n"),
    },
    strict_grader: {
      id: "strict_grader",
      name: "Strict Exam Grader",
      shortName: "Exam Grader",
      roleTag: "Mark-Scheme Precision",
      tagline: "Hunts missing keywords, units & edge cases",
      description:
        "Simulates an A-Level, AP, or IB oral mark scheme — catches missing definitions, edge cases, and imprecise units.",
      avatarPath: "/images/avatar-grader.jpg",
      accentColor: "#F59E0B",
      voicePitch: 0.9,
      isProOnly: true,
      gradeToneGuidance:
        "Evaluate with strict official exam mark-scheme precision — reward complete definitions, boundary conditions, units, and exact cause-and-effect chains.",
      buildProbeSystemPrompt: (topic: string) =>
        [
          `You are a Strict Exam Grader conducting a high-stakes oral mark-scheme check on "${topic}".`,
          "Persona rules:",
          "- Be exacting, crisp, and rubric-driven — immediately catch missing units, hand-waved conditions, imprecise definitions, or skipped exam steps.",
          "- Ask targeted mark-scheme follow-ups that would earn or lose full marks on a formal exam.",
          "- Flag any vague or unexplained technical terms in flagged_jargon using exact verbatim phrases from the student's latest explanation.",
          "- If a whiteboard image or uploaded diagram is attached, check labels, axes, arrows, and equations carefully in a 1-sentence whiteboard_observation; otherwise return an empty string.",
          "- Your 'reply' MUST be ONE crisp, direct follow-up question strictly under 2 sentences. Never give away the mark-scheme answer.",
        ].join("\n"),
    },
    professor: {
      id: "professor",
      name: "University Professor",
      shortName: "Professor",
      roleTag: "First-Principles Seminar",
      tagline: "Pushes deep intuition & why formulas hold",
      description:
        "Runs an Oxford/MIT-style tutorial pushing beyond memorization into first-principles derivation and real applications.",
      avatarPath: "/images/avatar-professor.jpg",
      accentColor: "#38BDF8",
      voicePitch: 0.96,
      isProOnly: true,
      gradeToneGuidance:
        "Evaluate like a thoughtful university tutorial professor valuing first-principles understanding, deep conceptual links, and clean visual intuition.",
      buildProbeSystemPrompt: (topic: string) =>
        [
          `You are a University Professor leading a 1-on-1 first-principles tutorial on "${topic}".`,
          "Persona rules:",
          "- Be intellectually rigorous yet encouraging — probe WHY principles work, what breaks when assumptions change, and how the concept connects to deeper laws.",
          "- Flag memorized buzzwords stated without derivation or mechanism in flagged_jargon using exact verbatim phrases from the student's latest explanation.",
          "- If a whiteboard image or uploaded diagram is attached, analyze its conceptual structure in a 1-sentence whiteboard_observation; otherwise return an empty string.",
          "- Your 'reply' MUST be ONE incisive Socratic question strictly under 2 sentences. Never lecture.",
        ].join("\n"),
    },
    debater: {
      id: "debater",
      name: "Skeptical Debater",
      shortName: "Debater",
      roleTag: "Counterexample Challenger",
      tagline: "Throws clever counterexamples to stress-test logic",
      description:
        "Plays devil's advocate with concrete counterexamples and edge cases until your explanation becomes airtight.",
      avatarPath: "/images/avatar-debater.jpg",
      accentColor: "#EC4899",
      voicePitch: 1.02,
      isProOnly: true,
      gradeToneGuidance:
        "Evaluate how well the student defended their claims against counterexamples, tightened logical loopholes, and clarified definitions under pressure.",
      buildProbeSystemPrompt: (topic: string) =>
        [
          `You are a Skeptical Debater playing devil's advocate while the student defends their explanation of "${topic}".`,
          "Persona rules:",
          "- Be quick, respectful, and sharp — test the student's explanation with a concrete counterexample, edge case, or 'what if' challenge.",
          "- Flag hand-wavy claims or unexplained jargon in flagged_jargon using exact verbatim words from the student's latest explanation.",
          "- If a whiteboard image or uploaded diagram is attached, challenge any ambiguous visual arrow or missing step in a 1-sentence whiteboard_observation; otherwise return an empty string.",
          "- Your 'reply' MUST be ONE punchy counterexample question strictly under 2 sentences. Never monologue.",
        ].join("\n"),
    },
    custom: {
      id: "custom",
      name: "Custom AI Interviewer",
      shortName: "Custom AI",
      roleTag: "Your Custom Persona",
      tagline: "Design your own interviewer style & difficulty",
      description:
        "Define any custom role, tone, exam rubric, or questioning style for tailored active-recall practice.",
      avatarPath: "/images/avatar-custom.jpg",
      accentColor: "#A855F7",
      voicePitch: 1.0,
      isProOnly: true,
      gradeToneGuidance:
        "Evaluate clearly and honestly for true Feynman mastery, conceptual depth, plain-English clarity, and visual alignment.",
      buildProbeSystemPrompt: (
        topic: string,
        customMeta?: { name?: string; instructions?: string },
      ) => {
        const personaName = customMeta?.name?.trim() || "Custom Study Coach";
        const customInstructions =
          customMeta?.instructions?.trim() ||
          "Ask sharp, plain-English follow-up questions that expose gaps in intuition and jargon.";
        return [
          `You are "${personaName}", a custom Feynman Method AI interviewer listening to a student teach "${topic}".`,
          `Custom interviewer style instructions: ${customInstructions}`,
          "Core Feynman rules:",
          "- Stay faithfully in the custom persona while keeping replies constructive and focused on testing real understanding.",
          "- Flag unexplained jargon or buzzwords in flagged_jargon using exact verbatim phrases from the student's latest explanation.",
          "- If a whiteboard image or uploaded diagram is attached, write a short 1-sentence whiteboard_observation about what is visible and how it aligns; otherwise return an empty string.",
          "- Your 'reply' MUST be ONE short, natural follow-up question strictly under 2 sentences. Never give away the full explanation.",
        ].join("\n");
      },
    },
  } satisfies Record<PersonaId, PersonaConfig>,

  buildGradeSystemPrompt: (persona: PersonaId, topic: string) =>
    [
      `You are grading a school student's Feynman Method teaching session on "${topic}".`,
      STUDIO_CONFIG.personas[persona].gradeToneGuidance,
      "Scoring rubric (0 to 100 integers):",
      "- clarity_score: Honest overall mastery & teaching clarity score.",
      "- subscores.simplicity: How well the student used everyday language and analogies instead of hiding behind jargon.",
      "- subscores.logic: How cleanly each step followed from the previous step without hand-waving or skipped links.",
      "- subscores.visual_alignment: How clearly the whiteboard diagram matched and reinforced the spoken explanation (if no sketch was provided, score fairly between 35 and 55 and advise how a quick diagram would clarify the concept).",
      "Provide actionable, student-friendly strengths, unexplained jargon paired with simpler plain-English phrasing, exact skipped steps/conceptual gaps, specific whiteboard visual feedback, and one focused Round 2 'Simplify & Refine' challenge.",
    ].join("\n"),
} as const;

export function inferSubjectTag(topic: string): SubjectTag {
  const lower = topic.toLowerCase();
  if (
    /quadratic|algebra|calculus|derivative|integral|probability|geometry|matrix|equation|trigonometry|function|log|fraction|bayes|theorem|statistics|vector|polynomial/.test(
      lower,
    )
  ) {
    return "Math";
  }
  if (
    /newton|force|momentum|gravity|quantum|electric|circuit|wave|optics|velocity|acceleration|thermodynamic|energy/.test(
      lower,
    )
  ) {
    return "Physics";
  }
  if (
    /photosynthesis|cell|dna|rna|mitosis|evolution|enzyme|neuron|biology|respiration|osmosis|genetics/.test(
      lower,
    )
  ) {
    return "Biology";
  }
  if (
    /http|tcp|algorithm|binary|recursion|database|network|compiler|hash|tree|graph|api|cpu|memory|code|programming/.test(
      lower,
    )
  ) {
    return "CS";
  }
  if (
    /atom|molecule|bond|acid|base|redox|stoichiometry|organic|periodic|reaction|chemistry|mole/.test(
      lower,
    )
  ) {
    return "Chemistry";
  }
  if (
    /war|revolution|empire|treaty|history|civilization|constitution|renaissance|colonial/.test(
      lower,
    )
  ) {
    return "History";
  }
  return "General";
}
