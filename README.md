# AscentLab

*Teach it out loud. Master it for real.*

**AscentLab** is an interactive, dark-violet **Voice & Whiteboard Learning Studio** built for school students using the **Feynman Method** — powered by **Gemini 3.5 Flash-Lite** and **Firebase Spark (\$0 Free Tier)**.

Start from the panoramic launch screen, pick a concept and an AI listener (**Curious 5th-Grader**, **Skeptical Examiner**, or **AscentLab Pro** exam personas), sketch diagrams on a high-precision retina whiteboard, and teach it aloud while AscentLab inspects your drawing, highlights unexplained textbook jargon inline, probes conceptual gaps, scores your clarity from `0–100`, and syncs replays & whiteboard thumbnails across devices via Cloud Firestore.

---

## Features

- **Panoramic Hero Launch & Seamless Workspace Transition:** Google Travel–inspired dark-mode entry banner with frosted-glass launch bar, quick-start topic pills, and AI persona preview cards that smoothly collapse into a compact top navbar once you begin teaching.
- **4-Step Feynman Progress Flow:** `1. Choose Topic` -> `2. Teach Simply` -> `3. Spot Gaps` -> `4. Simplify & Refine`
- **Retina HTML5 Whiteboard Canvas:** Floating frosted-glass pill toolbar, `#0D0916` canvas with toggleable violet dot grid, Pointer Events (mouse, trackpad, touch, stylus), `devicePixelRatio` scaling, Pen/Eraser, 4 AscentLab colors (`#FFFFFF`, `#D946EF`, `#A855F7`, `#38BDF8`), 60-step Undo/Redo, AI vision snapshots (max `1024px` JPEG), and compact Firestore replay thumbnails (max `480px`, `< 40 KB`).
- **Voice-Reactive AI Personas:**
  - **Curious 5th-Grader:** Warm, curious plain-English explorer who interrupts unexplained textbook buzzwords.
  - **Skeptical Examiner:** Sharp, fair critic who probes hidden assumptions, skipped logical steps, and speech-vs-whiteboard mismatches.
  - Dynamic avatar rings respond live to *Thinking* (rotating purple-orchid conic gradient) and *AI Speaking* (rhythmic pulse wave).
- **Free Browser Voice Loop + Anti-Echo Lock:** Built on the Web Speech API (`SpeechRecognition` + `speechSynthesis`) with live interim transcripts, 2.5-second silence auto-submit (6+ words), strict microphone stop before AI speech playback, `1x` / `1.15x` speed toggle, mute control, and an always-ready fallback text input.
- **Guest Mode + Firebase Spark Cloud Sync (\$0):** Use Guest Mode immediately (local storage) or sign in with **Google** or **Email + Password** to sync your latest 20 sessions under `users/{uid}/sessions/{sessionId}` in Cloud Firestore, complete with score progression badges and a read-only **Session Replay Modal**.
- **Single-File Studio Config:** Customize brand name, tagline, images, theme colors, preset school topics, and AI persona prompts inside `src/config/studioConfig.ts`.

---

## Tech Stack

- **Next.js (App Router)** + **TypeScript** + **Tailwind CSS** (`Plus Jakarta Sans` & `JetBrains Mono`)
- **`lucide-react`** icons
- **`@google/genai`** (v3+) using the **Interactions API** (`ai.interactions.create`) with **`gemini-3.5-flash-lite`**, `thinking_level: "low"`, multimodal text + JPEG whiteboard input, and strict JSON Schema structured outputs.
- **`firebase`** client SDK (**Spark Plan only** — Authentication + Cloud Firestore; no Cloud Storage or Cloud Functions required).

---

## 1. Get Your Free Keys (\$0 — No Billing Card)

### A. Google AI Studio (Gemini API Key)
1. Open [Google AI Studio](https://aistudio.google.com/apikey) and sign in.
2. Click **Create API key** (Free Tier is \$0).

### B. Firebase Spark (Authentication + Cloud Firestore)
1. Open [Firebase Console](https://console.firebase.google.com/) and create a free **Spark Plan** project (do **not** enable Cloud Storage or Cloud Functions).
2. In **Project Settings -> Your apps -> Add Web App (`</>`)**, copy the 6 config values into `.env.local`:
   - `NEXT_PUBLIC_FIREBASE_API_KEY`
   - `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`
   - `NEXT_PUBLIC_FIREBASE_PROJECT_ID`
   - `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`
   - `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`
   - `NEXT_PUBLIC_FIREBASE_APP_ID`
3. In **Build -> Authentication -> Sign-in method**, enable **Google** and **Email/Password**.
4. In **Build -> Firestore Database**, click **Create database** (Production mode).
5. Open the **Rules** tab in Firestore Database and paste the contents of `firestore.rules` from this project root, then click **Publish**.

---

## 2. Run Locally

```bash
# 1. Install dependencies
npm install

# 2. Configure .env.local (copy .env.local.example -> .env.local and fill in your keys)

# 3. Start the local dev server
npm run dev
```

Open **[http://localhost:3000](http://localhost:3000)** in Chrome or Edge.

---

## 3. Deploy for \$0 on Vercel Hobby

1. Push this project to GitHub (`.env.local` is ignored by `.gitignore`).
2. Import your GitHub repository on [Vercel](https://vercel.com/) (free **Hobby** tier).
3. Under **Project Settings -> Environment Variables**, add `GEMINI_API_KEY` plus all 6 `NEXT_PUBLIC_FIREBASE_*` variables.
4. Click **Deploy**, then add your Vercel domain (`your-app.vercel.app`) to **Firebase Console -> Authentication -> Settings -> Authorized domains**.
