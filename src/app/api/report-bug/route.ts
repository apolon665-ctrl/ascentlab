import { NextResponse } from "next/server";
import { STUDIO_CONFIG } from "@/config/studioConfig";
import {
  adminSetDoc,
  isFirebaseAdminConfigured,
  verifyFirebaseIdToken,
} from "@/lib/firebaseAdmin";

interface BugReportRequest {
  category?: string;
  summary?: string;
  details?: string;
  contactEmail?: string;
  pageUrl?: string;
  userAgent?: string;
  plan?: string;
}

const VALID_BUG_CATEGORIES = new Set([
  "Voice / Mic",
  "Whiteboard",
  "AI Coach",
  "Account / Pro",
  "UI / Layout",
  "Other",
]);

function extractBearerToken(request: Request): string | null {
  const header = request.headers.get("authorization") ?? "";
  if (!header.toLowerCase().startsWith("bearer ")) return null;
  return header.slice(7).trim() || null;
}

function generateReportId(): string {
  const rand =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID().replace(/-/g, "").slice(0, 12)
      : Math.random().toString(36).slice(2, 12);
  return `bug_${Date.now().toString(36)}_${rand}`;
}

async function sendBugEmail(params: {
  reportId: string;
  ownerEmail: string;
  category: string;
  summary: string;
  details: string;
  reporterEmail: string;
  reporterUid: string;
  plan: string;
  pageUrl: string;
  userAgent: string;
  siteUrl: string;
}): Promise<{ delivered: boolean; channel: string; note?: string }> {
  const subject = `[AscentLab Bug] [${params.category}] ${params.summary}`;
  const plainBody = [
    `New Bug Report — AscentLab`,
    `Report ID: ${params.reportId}`,
    `Category: ${params.category}`,
    `Summary: ${params.summary}`,
    ``,
    `Details:`,
    params.details,
    ``,
    `--- Reporter & Context ---`,
    `Reporter Email: ${params.reporterEmail || "Guest (no email provided)"}`,
    `User UID: ${params.reporterUid || "guest"}`,
    `Plan: ${params.plan}`,
    `Page URL: ${params.pageUrl || "Unknown"}`,
    `Browser: ${params.userAgent || "Unknown"}`,
    `Timestamp: ${new Date().toISOString()}`,
  ].join("\n");

  // 1. Resend (if RESEND_API_KEY is configured — instant verified delivery)
  const resendKey = (process.env.RESEND_API_KEY ?? "").trim();
  if (resendKey) {
    try {
      const fromAddress =
        (process.env.BUG_REPORT_FROM_EMAIL ?? "").trim() ||
        "AscentLab Bugs <onboarding@resend.dev>";
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${resendKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: fromAddress,
          to: [params.ownerEmail],
          reply_to: params.reporterEmail || undefined,
          subject,
          text: plainBody,
        }),
      });
      if (res.ok) {
        return { delivered: true, channel: "resend" };
      }
    } catch {
      // Fall through to next email relay
    }
  }

  // 2. Web3Forms (if WEB3FORMS_ACCESS_KEY is configured — free unlimited)
  const web3FormsKey = (process.env.WEB3FORMS_ACCESS_KEY ?? "").trim();
  if (web3FormsKey) {
    try {
      const res = await fetch("https://api.web3forms.com/submit", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          access_key: web3FormsKey,
          subject,
          from_name: "AscentLab Bug Reporter",
          replyto: params.reporterEmail || undefined,
          message: plainBody,
        }),
      });
      if (res.ok) {
        return { delivered: true, channel: "web3forms" };
      }
    } catch {
      // Fall through to FormSubmit
    }
  }

  // 3. Zero-config free Gmail relay via FormSubmit.co (delivers directly to ownerEmail)
  try {
    const res = await fetch(
      `https://formsubmit.co/ajax/${encodeURIComponent(params.ownerEmail)}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          Origin: params.siteUrl,
          Referer: `${params.siteUrl}/`,
        },
        body: JSON.stringify({
          _subject: subject,
          _template: "table",
          _captcha: "false",
          _replyto: params.reporterEmail || params.ownerEmail,
          Report_ID: params.reportId,
          Category: params.category,
          Summary: params.summary,
          Details: params.details,
          Reporter_Email: params.reporterEmail || "Guest",
          User_UID: params.reporterUid || "guest",
          Plan: params.plan,
          Page_URL: params.pageUrl || "Unknown",
          Browser: params.userAgent.slice(0, 200),
        }),
      },
    );
    const data = (await res.json().catch(() => ({}))) as {
      success?: string | boolean;
      message?: string;
    };
    if (res.ok && (data.success === "true" || data.success === true)) {
      return { delivered: true, channel: "formsubmit", note: data.message };
    }
    return {
      delivered: false,
      channel: "formsubmit",
      note: data.message || `HTTP ${res.status}`,
    };
  } catch (err) {
    return {
      delivered: false,
      channel: "none",
      note: err instanceof Error ? err.message : "Email relay unreachable",
    };
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as BugReportRequest;
    const category =
      typeof body.category === "string" && VALID_BUG_CATEGORIES.has(body.category)
        ? body.category
        : "Other";
    const summary = (body.summary ?? "").trim().slice(0, 140);
    const details = (body.details ?? "").trim().slice(0, 2000);
    const pageUrl = (body.pageUrl ?? "").trim().slice(0, 300);
    const userAgent = (body.userAgent ?? "").trim().slice(0, 250);
    const plan = (body.plan ?? "free").trim().slice(0, 30);

    if (summary.length < 3) {
      return NextResponse.json(
        { error: "Please enter a short summary of the bug (at least 3 characters)." },
        { status: 400 },
      );
    }
    if (details.length < 8) {
      return NextResponse.json(
        { error: "Please describe what happened so we can reproduce and fix it." },
        { status: 400 },
      );
    }

    // Verify signed-in student identity when a Firebase ID token is provided
    let reporterUid = "guest";
    let reporterEmail = (body.contactEmail ?? "").trim().slice(0, 200);
    const idToken = extractBearerToken(request);
    if (idToken) {
      const verified = await verifyFirebaseIdToken(idToken).catch(() => null);
      if (verified) {
        reporterUid = verified.uid;
        if (!reporterEmail && verified.email) {
          reporterEmail = verified.email.trim().slice(0, 200);
        }
      }
    }

    const reportId = generateReportId();
    const ownerEmail = (
      process.env.NEXT_PUBLIC_OWNER_EMAIL?.trim() || STUDIO_CONFIG.ownerEmail
    ).trim();
    const siteUrl = (
      process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
      request.headers.get("origin") ||
      "https://ai.ascentlab.workers.dev"
    ).replace(/\/+$/, "");

    // 1. Always log in Firestore `error_logs` so it shows up immediately inside `/admin -> Health, Audit & Exports`
    let savedToFirestore = false;
    if (isFirebaseAdminConfigured()) {
      try {
        const messageText = `[Bug: ${category}] ${summary} — ${details}`.slice(0, 500);
        const contextText = `bug_report|id:${reportId}|page:${pageUrl}|plan:${plan}`.slice(
          0,
          500,
        );
        await adminSetDoc(`error_logs/${reportId}`, {
          uid: reporterUid,
          userEmail: reporterEmail,
          category: "other",
          message: messageText,
          context: contextText,
          createdAt: new Date(),
        });
        savedToFirestore = true;
      } catch (err) {
        console.error("[/api/report-bug] Firestore save failed:", err);
      }
    }

    // 2. Deliver directly to Owner's Gmail (`im.finnnxd@gmail.com`)
    const emailResult = await sendBugEmail({
      reportId,
      ownerEmail,
      category,
      summary,
      details,
      reporterEmail,
      reporterUid,
      plan,
      pageUrl,
      userAgent,
      siteUrl,
    });

    if (!savedToFirestore && !emailResult.delivered) {
      return NextResponse.json(
        { error: "Could not submit your bug report right now. Please try again in a moment." },
        { status: 502 },
      );
    }

    return NextResponse.json({
      ok: true,
      reportId,
      savedToFirestore,
      emailDelivered: emailResult.delivered,
      emailChannel: emailResult.channel,
      message: "Bug report sent! Thank you for helping improve AscentLab.",
    });
  } catch (err) {
    console.error("[/api/report-bug] Unexpected error:", err);
    return NextResponse.json(
      { error: "Could not submit your bug report right now. Please try again." },
      { status: 500 },
    );
  }
}
