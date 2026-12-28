/**
 * Edge & Node.js compatible Firebase Admin SDK client for Cloud Firestore + Auth verification.
 * Uses standard Web Crypto RS256 Service Account JWT signing + Firestore REST API so it runs
 * cleanly on Cloudflare Workers (vinext), Vercel Functions, Netlify Functions, and local Next.js
 * without native gRPC dependencies, while exercising full Admin privileges (bypassing client rules).
 */

interface ServiceAccountCredentials {
  projectId: string;
  clientEmail: string;
  privateKey: string;
}

export interface VerifiedFirebaseUser {
  uid: string;
  email: string;
  emailVerified: boolean;
}

interface CachedAccessToken {
  token: string;
  expiresAtMs: number;
}

let cachedToken: CachedAccessToken | null = null;

function base64UrlEncodeBytes(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function base64UrlEncodeJson(obj: Record<string, unknown>): string {
  return base64UrlEncodeBytes(new TextEncoder().encode(JSON.stringify(obj)));
}

function pemToArrayBuffer(pem: string): ArrayBuffer {
  const cleaned = pem
    .replace(/\\n/g, "\n")
    .replace(/-----BEGIN PRIVATE KEY-----/g, "")
    .replace(/-----END PRIVATE KEY-----/g, "")
    .replace(/\s+/g, "");
  const binary = atob(cleaned);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

export function getServiceAccountCredentials(): ServiceAccountCredentials | null {
  const rawJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim();
  if (rawJson) {
    try {
      const parsed = JSON.parse(rawJson) as {
        project_id?: string;
        client_email?: string;
        private_key?: string;
      };
      if (parsed.project_id && parsed.client_email && parsed.private_key) {
        return {
          projectId: parsed.project_id.trim(),
          clientEmail: parsed.client_email.trim(),
          privateKey: parsed.private_key,
        };
      }
    } catch {
      // Fall through to individual env vars
    }
  }

  const projectId = (
    process.env.FIREBASE_PROJECT_ID ||
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ||
    ""
  ).trim();
  const clientEmail = (process.env.FIREBASE_CLIENT_EMAIL || "").trim();
  const privateKey = (process.env.FIREBASE_PRIVATE_KEY || "").trim();

  if (
    projectId &&
    clientEmail &&
    privateKey &&
    !privateKey.includes("PASTE_YOUR")
  ) {
    return { projectId, clientEmail, privateKey };
  }

  return null;
}

export function isFirebaseAdminConfigured(): boolean {
  return getServiceAccountCredentials() !== null;
}

async function getAdminAccessToken(): Promise<{
  token: string;
  projectId: string;
}> {
  const creds = getServiceAccountCredentials();
  if (!creds) {
    throw new Error(
      "Firebase Admin credentials are not configured. Set FIREBASE_SERVICE_ACCOUNT_JSON (or FIREBASE_CLIENT_EMAIL + FIREBASE_PRIVATE_KEY) in your server environment.",
    );
  }

  if (cachedToken && Date.now() < cachedToken.expiresAtMs - 60_000) {
    return { token: cachedToken.token, projectId: creds.projectId };
  }

  const nowSec = Math.floor(Date.now() / 1000);
  const header = base64UrlEncodeJson({ alg: "RS256", typ: "JWT" });
  const claimSet = base64UrlEncodeJson({
    iss: creds.clientEmail,
    scope: "https://www.googleapis.com/auth/datastore",
    aud: "https://oauth2.googleapis.com/token",
    iat: nowSec,
    exp: nowSec + 3600,
  });

  const signingInput = `${header}.${claimSet}`;
  const cryptoKey = await crypto.subtle.importKey(
    "pkcs8",
    pemToArrayBuffer(creds.privateKey),
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sigBuf = await crypto.subtle.sign(
    "RSASSA-PKCS1-v1_5",
    cryptoKey,
    new TextEncoder().encode(signingInput),
  );
  const jwt = `${signingInput}.${base64UrlEncodeBytes(new Uint8Array(sigBuf))}`;

  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: jwt,
    }),
  });

  if (!tokenRes.ok) {
    const errText = await tokenRes.text().catch(() => "");
    throw new Error(`Google OAuth2 token exchange failed (${tokenRes.status}): ${errText}`);
  }

  const tokenData = (await tokenRes.json()) as {
    access_token?: string;
    expires_in?: number;
  };
  if (!tokenData.access_token) {
    throw new Error("Google OAuth2 response did not include an access_token.");
  }

  cachedToken = {
    token: tokenData.access_token,
    expiresAtMs: Date.now() + (tokenData.expires_in ?? 3600) * 1000,
  };

  return { token: cachedToken.token, projectId: creds.projectId };
}

/**
 * Verifies a Firebase Auth ID token sent in `Authorization: Bearer <idToken>`
 * via Firebase Identity Toolkit `accounts:lookup`.
 */
export async function verifyFirebaseIdToken(
  idToken: string,
): Promise<VerifiedFirebaseUser | null> {
  const apiKey = (process.env.NEXT_PUBLIC_FIREBASE_API_KEY ?? "").trim();
  if (!apiKey || !idToken.trim()) return null;

  const res = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken: idToken.trim() }),
    },
  );
  if (!res.ok) return null;

  const data = (await res.json().catch(() => null)) as {
    users?: Array<{
      localId?: string;
      email?: string;
      emailVerified?: boolean;
    }>;
  } | null;
  const user = data?.users?.[0];
  if (!user?.localId) return null;

  return {
    uid: user.localId,
    email: user.email ?? "",
    emailVerified: Boolean(user.emailVerified),
  };
}

// ============================================================================
// Firestore REST Value Encoders & Decoders
// ============================================================================

export type FirestoreRestValue =
  | { nullValue: null }
  | { booleanValue: boolean }
  | { integerValue: string }
  | { doubleValue: number }
  | { timestampValue: string }
  | { stringValue: string }
  | { mapValue: { fields: Record<string, FirestoreRestValue> } }
  | { arrayValue: { values?: FirestoreRestValue[] } };

export function toFirestoreValue(val: unknown): FirestoreRestValue {
  if (val === null || val === undefined) return { nullValue: null };
  if (val instanceof Date) return { timestampValue: val.toISOString() };
  if (typeof val === "boolean") return { booleanValue: val };
  if (typeof val === "number") {
    if (Number.isInteger(val)) return { integerValue: String(val) };
    return { doubleValue: val };
  }
  if (typeof val === "string") return { stringValue: val };
  if (Array.isArray(val)) {
    return { arrayValue: { values: val.map((item) => toFirestoreValue(item)) } };
  }
  if (typeof val === "object") {
    const fields: Record<string, FirestoreRestValue> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      if (v !== undefined) {
        fields[k] = toFirestoreValue(v);
      }
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(val) };
}

export function fromFirestoreValue(val: FirestoreRestValue | undefined): unknown {
  if (!val) return undefined;
  if ("nullValue" in val) return null;
  if ("booleanValue" in val) return val.booleanValue;
  if ("integerValue" in val) return Number(val.integerValue);
  if ("doubleValue" in val) return val.doubleValue;
  if ("stringValue" in val) return val.stringValue;
  if ("timestampValue" in val) return Date.parse(val.timestampValue);
  if ("arrayValue" in val) {
    return (val.arrayValue.values ?? []).map((v) => fromFirestoreValue(v));
  }
  if ("mapValue" in val) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val.mapValue.fields ?? {})) {
      out[k] = fromFirestoreValue(v);
    }
    return out;
  }
  return undefined;
}

function encodeFields(
  obj: Record<string, unknown>,
): Record<string, FirestoreRestValue> {
  const fields: Record<string, FirestoreRestValue> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) {
      fields[k] = toFirestoreValue(v);
    }
  }
  return fields;
}

function decodeDocFields(
  fields?: Record<string, FirestoreRestValue>,
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (!fields) return out;
  for (const [k, v] of Object.entries(fields)) {
    out[k] = fromFirestoreValue(v);
  }
  return out;
}

function firestoreDocBaseUrl(projectId: string): string {
  return `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/(default)/documents`;
}

export async function adminGetDoc(
  docPath: string,
): Promise<Record<string, unknown> | null> {
  const { token, projectId } = await getAdminAccessToken();
  const res = await fetch(`${firestoreDocBaseUrl(projectId)}/${docPath}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (res.status === 404) return null;
  if (!res.ok) {
    const txt = await res.text().catch(() => "");
    throw new Error(`Firestore adminGetDoc(${docPath}) failed (${res.status}): ${txt}`);
  }
  const data = (await res.json()) as {
    fields?: Record<string, FirestoreRestValue>;
  };
  return decodeDocFields(data.fields);
}

export async function adminSetDoc(
  docPath: string,
  data: Record<string, unknown>,
  options?: { mustNotExist?: boolean },
): Promise<void> {
  const { token, projectId } = await getAdminAccessToken();
  const params = new URLSearchParams();
  if (options?.mustNotExist) {
    params.set("currentDocument.exists", "false");
  }
  const qs = params.toString();
  const url = `${firestoreDocBaseUrl(projectId)}/${docPath}${qs ? `?${qs}` : ""}`;

  const res = await fetch(url, {
    method: "PATCH",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ fields: encodeFields(data) }),
  });

  if (!res.ok) {
    const txt = await res.text().catch(() => "");
    const err = new Error(
      `Firestore adminSetDoc(${docPath}) failed (${res.status}): ${txt}`,
    ) as Error & { status?: number };
    err.status = res.status;
    throw err;
  }
}

export async function adminPatchDoc(
  docPath: string,
  data: Record<string, unknown>,
): Promise<void> {
  const { token, projectId } = await getAdminAccessToken();
  const params = new URLSearchParams();
  for (const key of Object.keys(data)) {
    if (data[key] !== undefined) {
      params.append("updateMask.fieldPaths", key);
    }
  }
  const url = `${firestoreDocBaseUrl(projectId)}/${docPath}?${params.toString()}`;

  const res = await fetch(url, {
    method: "PATCH",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ fields: encodeFields(data) }),
  });

  if (!res.ok) {
    const txt = await res.text().catch(() => "");
    throw new Error(
      `Firestore adminPatchDoc(${docPath}) failed (${res.status}): ${txt}`,
    );
  }
}

export async function adminDeleteDoc(docPath: string): Promise<void> {
  const { token, projectId } = await getAdminAccessToken();
  const res = await fetch(`${firestoreDocBaseUrl(projectId)}/${docPath}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok && res.status !== 404) {
    const txt = await res.text().catch(() => "");
    throw new Error(
      `Firestore adminDeleteDoc(${docPath}) failed (${res.status}): ${txt}`,
    );
  }
}

export interface AdminListedDoc {
  id: string;
  data: Record<string, unknown>;
}

/**
 * Lists documents in a Firestore collection path using Admin REST credentials.
 * Supports optional pageSize cap (default 100) for Spark-friendly bounded reads.
 */
export async function adminListCollection(
  collectionPath: string,
  pageSize = 100,
): Promise<AdminListedDoc[]> {
  const { token, projectId } = await getAdminAccessToken();
  const clamped = Math.max(1, Math.min(300, Math.round(pageSize)));
  const url = `${firestoreDocBaseUrl(projectId)}/${collectionPath}?pageSize=${clamped}`;

  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (res.status === 404) return [];
  if (!res.ok) {
    const txt = await res.text().catch(() => "");
    throw new Error(
      `Firestore adminListCollection(${collectionPath}) failed (${res.status}): ${txt}`,
    );
  }

  const payload = (await res.json()) as {
    documents?: Array<{
      name?: string;
      fields?: Record<string, FirestoreRestValue>;
    }>;
  };

  return (payload.documents ?? []).map((doc) => {
    const parts = (doc.name ?? "").split("/");
    const id = parts[parts.length - 1] ?? "";
    return {
      id,
      data: decodeDocFields(doc.fields),
    };
  });
}

/**
 * Executes an atomic Firestore REST `documents:commit` batch write (supports
 * preconditions + atomic field transforms like integer increment).
 */
export async function adminCommitWrites(
  writesBuilder: (docPrefix: string) => Array<Record<string, unknown>>,
): Promise<void> {
  const { token, projectId } = await getAdminAccessToken();
  const docPrefix = `projects/${projectId}/databases/(default)/documents`;
  const writes = writesBuilder(docPrefix);

  const res = await fetch(
    `https://firestore.googleapis.com/v1/${docPrefix}:commit`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ writes }),
    },
  );

  if (!res.ok) {
    const txt = await res.text().catch(() => "");
    const err = new Error(
      `Firestore adminCommitWrites failed (${res.status}): ${txt}`,
    ) as Error & { status?: number };
    err.status = res.status;
    throw err;
  }
}
