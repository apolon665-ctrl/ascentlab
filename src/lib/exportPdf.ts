import type { GradeResponse, TranscriptTurn } from "./types";

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export interface ExportStudyNotesPdfInput {
  topic: string;
  subjectTag: string;
  personaName: string;
  roundNumber: number;
  whiteboardImageDataUrl: string | null;
  report: GradeResponse | null;
  turns: TranscriptTurn[];
}

/**
 * Generates a clean, self-contained printable study sheet and triggers the browser's
 * Save as PDF dialog without shipping any bloated client PDF binary dependencies.
 */
export function exportStudyNotesAsPdf(input: ExportStudyNotesPdfInput): boolean {
  if (typeof window === "undefined") return false;
  const popup = window.open("", "_blank", "noopener,noreferrer,width=960,height=800");
  if (!popup) return false;

  const dateStr = new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date());

  const reportHtml = input.report
    ? `
      <section class="card">
        <div class="score-row">
          <div>
            <div class="eyebrow">Clarity Score Report • Round ${input.roundNumber}</div>
            <h2>${escapeHtml(input.topic)}</h2>
          </div>
          <div class="score-pill">${input.report.clarity_score}<span>/100</span></div>
        </div>
        <div class="subscores">
          <div><span>Simplicity</span><strong>${input.report.subscores.simplicity}%</strong></div>
          <div><span>Logical Flow</span><strong>${input.report.subscores.logic}%</strong></div>
          <div><span>Visual Alignment</span><strong>${input.report.subscores.visual_alignment}%</strong></div>
        </div>
        <div class="grid2">
          <div>
            <h3>Strengths</h3>
            <ul>${input.report.strengths.map((s) => `<li>${escapeHtml(s)}</li>`).join("")}</ul>
          </div>
          <div>
            <h3>Skipped Steps &amp; Gaps</h3>
            ${
              input.report.skipped_steps.length > 0
                ? `<ul>${input.report.skipped_steps.map((s) => `<li>${escapeHtml(s)}</li>`).join("")}</ul>`
                : `<p class="muted">No major logical gaps detected.</p>`
            }
          </div>
        </div>
        ${
          input.report.flagged_jargon.length > 0
            ? `
              <h3>Jargon to Simplify</h3>
              <ul>
                ${input.report.flagged_jargon
                  .map(
                    (j) =>
                      `<li><strong>${escapeHtml(j.term)}</strong> &rarr; ${escapeHtml(j.simpler_way)}</li>`,
                  )
                  .join("")}
              </ul>
            `
            : ""
        }
        ${
          input.report.deep_gap_analysis && input.report.deep_gap_analysis.length > 0
            ? `
              <h3>AscentLab Pro Deep Gap-Analysis</h3>
              <div class="stack">
                ${input.report.deep_gap_analysis
                  .map(
                    (g) => `
                      <div class="mini-card">
                        <strong>${escapeHtml(g.concept)}</strong>
                        <p><em>Why it matters:</em> ${escapeHtml(g.why_it_matters)}</p>
                        <p><em>How to fix:</em> ${escapeHtml(g.how_to_fix)}</p>
                      </div>
                    `,
                  )
                  .join("")}
              </div>
            `
            : ""
        }
        ${
          input.report.flashcards && input.report.flashcards.length > 0
            ? `
              <h3>Auto-Generated Flashcards</h3>
              <div class="grid2">
                ${input.report.flashcards
                  .map(
                    (card, idx) => `
                      <div class="mini-card">
                        <div class="eyebrow">Card ${idx + 1}</div>
                        <p><strong>Q:</strong> ${escapeHtml(card.front)}</p>
                        <p><strong>A:</strong> ${escapeHtml(card.back)}</p>
                      </div>
                    `,
                  )
                  .join("")}
              </div>
            `
            : ""
        }
        <h3>Whiteboard Feedback</h3>
        <p>${escapeHtml(input.report.whiteboard_feedback)}</p>
        <h3>Round ${input.roundNumber + 1} Challenge</h3>
        <p>${escapeHtml(input.report.next_challenge)}</p>
      </section>
    `
    : "";

  const whiteboardHtml = input.whiteboardImageDataUrl
    ? `
      <section class="card">
        <h3>Whiteboard &amp; Diagram Snapshot</h3>
        <img src="${input.whiteboardImageDataUrl}" alt="Whiteboard snapshot" class="board-img" />
      </section>
    `
    : "";

  const transcriptHtml =
    input.turns.length > 0
      ? `
      <section class="card">
        <h3>Teaching Transcript (${input.turns.length} turns)</h3>
        <div class="stack">
          ${input.turns
            .map(
              (t) => `
                <div class="turn ${t.role}">
                  <div class="eyebrow">${t.role === "student" ? "You" : escapeHtml(input.personaName)}</div>
                  <p>${escapeHtml(t.text)}</p>
                </div>
              `,
            )
            .join("")}
        </div>
      </section>
    `
      : "";

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>AscentLab Study Notes — ${escapeHtml(input.topic || "Session")}</title>
  <style>
    * { box-sizing: border-box; }
    body { font-family: "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #0f172a; background: #ffffff; margin: 0; padding: 28px; line-height: 1.5; }
    header { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 2px solid #7c3aed; padding-bottom: 12px; margin-bottom: 20px; }
    .brand-row { display: flex; align-items: center; gap: 10px; }
    .brand { font-size: 20px; font-weight: 800; color: #5b21b6; letter-spacing: -0.02em; }
    .meta { font-size: 12px; color: #475569; text-align: right; }
    .card { border: 1px solid #e2e8f0; border-radius: 12px; padding: 18px; margin-bottom: 16px; page-break-inside: avoid; }
    .eyebrow { font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: #7c3aed; margin-bottom: 4px; }
    h2 { margin: 0; font-size: 18px; }
    h3 { margin: 16px 0 8px; font-size: 13px; text-transform: uppercase; letter-spacing: 0.06em; color: #334155; }
    p { margin: 4px 0; font-size: 13px; }
    ul { margin: 4px 0; padding-left: 18px; font-size: 13px; }
    li { margin-bottom: 4px; }
    .score-row { display: flex; justify-content: space-between; align-items: center; gap: 16px; }
    .score-pill { font-size: 28px; font-weight: 800; color: #5b21b6; border: 2px solid #a855f7; border-radius: 12px; padding: 6px 14px; }
    .score-pill span { font-size: 13px; color: #64748b; }
    .subscores { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin-top: 12px; }
    .subscores > div { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 8px 12px; display: flex; justify-content: space-between; font-size: 12px; }
    .grid2 { display: grid; grid-template-columns: repeat(2, 1fr); gap: 14px; margin-top: 8px; }
    .stack { display: flex; flex-direction: column; gap: 8px; }
    .mini-card { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 10px 12px; }
    .board-img { width: 100%; max-height: 420px; object-fit: contain; border-radius: 8px; border: 1px solid #cbd5e1; background: #0d0916; }
    .turn { border-left: 3px solid #cbd5e1; padding: 6px 10px; background: #f8fafc; border-radius: 0 8px 8px 0; }
    .turn.ai { border-left-color: #7c3aed; }
    .muted { color: #64748b; font-size: 12px; }
    @media print { body { padding: 12px; } }
  </style>
</head>
<body>
  <header>
    <div>
      <div class="brand-row">
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="26" height="26" fill="none">
          <polygon points="32,7.8 39.7,21.1 34.1,30.8 32,27.2 15.3,56.2 4,56.2" fill="#7C3AED" />
          <polygon points="41.6,24.5 60,56.2 48.8,56.2 37.6,36.9 32,46.5 35.2,46.5 40.8,56.2 23.2,56.2" fill="#A855F7" />
        </svg>
        <div class="brand">AscentLab · AscentLab Pro Study Notes</div>
      </div>
      <div style="font-size:13px;color:#334155;margin-top:2px;">${escapeHtml(input.topic || "Untitled Session")} · ${escapeHtml(input.subjectTag)}</div>
    </div>
    <div class="meta">
      <div>Listener: ${escapeHtml(input.personaName)}</div>
      <div>Exported ${escapeHtml(dateStr)}</div>
    </div>
  </header>
  ${whiteboardHtml}
  ${reportHtml}
  ${transcriptHtml}
  <script>
    window.addEventListener("load", function () {
      setTimeout(function () { window.print(); }, 250);
    });
  </script>
</body>
</html>`;

  popup.document.open();
  popup.document.write(html);
  popup.document.close();
  return true;
}
