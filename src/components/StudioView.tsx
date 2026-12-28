"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { STUDIO_CONFIG, isValidPersonaId } from "@/config/studioConfig";
import type {
  CustomPersonaConfig,
  PersonaId,
  SessionMode,
  SubjectTag,
} from "@/lib/types";
import { FeynmanStudio } from "@/components/FeynmanStudio";
import { AppShell } from "@/components/AppShell";
import { Skeleton } from "@/components/Skeleton";

function StudioRouteInner() {
  const searchParams = useSearchParams();
  const topic = searchParams.get("topic")?.trim() ?? "";
  const personaParam = searchParams.get("persona");
  const subjectParam = searchParams.get("subject");
  const modeParam = searchParams.get("mode");
  const customName = searchParams.get("customName")?.trim() ?? "";
  const customInstructions =
    searchParams.get("customInstructions")?.trim() ?? "";

  const initialPersona: PersonaId | undefined = isValidPersonaId(personaParam)
    ? personaParam
    : undefined;

  const initialSubject: SubjectTag | undefined =
    subjectParam &&
    (STUDIO_CONFIG.subjectTags as readonly string[]).includes(subjectParam)
      ? (subjectParam as SubjectTag)
      : undefined;

  const initialSessionMode: SessionMode =
    modeParam === "oral_exam" ? "oral_exam" : "standard";

  const initialCustomPersona: CustomPersonaConfig | undefined =
    customName || customInstructions
      ? {
          name: customName || "Custom AI Coach",
          instructions: customInstructions,
        }
      : undefined;

  return (
    <FeynmanStudio
      key={`${topic}-${initialPersona ?? ""}-${initialSubject ?? ""}-${initialSessionMode}`}
      initialTopic={topic}
      initialPersona={initialPersona}
      initialSubject={initialSubject}
      initialSessionMode={initialSessionMode}
      initialCustomPersona={initialCustomPersona}
    />
  );
}

export default function StudioPage() {
  return (
    <Suspense
      fallback={
        <AppShell fullBleed>
          <div className="grid flex-1 grid-cols-1 gap-4 p-4 lg:grid-cols-[minmax(0,58%)_minmax(0,42%)]">
            <Skeleton className="min-h-[480px] rounded-2xl" />
            <Skeleton className="min-h-[480px] rounded-2xl" />
          </div>
        </AppShell>
      }
    >
      <StudioRouteInner />
    </Suspense>
  );
}
