import { NextResponse } from "next/server";
import { fulfillPaidDonation } from "@/lib/donationFulfillment";
import { isValidDonationTierId } from "@/lib/donations";
import { isFirebaseAdminConfigured } from "@/lib/firebaseAdmin";
import { fulfillPaidPayment } from "@/lib/paymentFulfillment";

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function computeHmacSha256Hex(
  secret: string,
  payload: string,
): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(payload),
  );
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function computeHmacSha256Base64(
  keyBytes: Uint8Array<ArrayBuffer>,
  payload: string,
): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    keyBytes,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(payload),
  );
  const bytes = new Uint8Array(sig);
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function decodeBase64ToBytes(b64: string): Uint8Array<ArrayBuffer> | null {
  try {
    const normalized = b64.replace(/-/g, "+").replace(/_/g, "/");
    const padded = normalized + "=".repeat((4 - (normalized.length % 4)) % 4);
    const binary = atob(padded);
    const buffer = new ArrayBuffer(binary.length);
    const out = new Uint8Array(buffer);
    for (let i = 0; i < binary.length; i += 1) {
      out[i] = binary.charCodeAt(i);
    }
    return out;
  } catch {
    return null;
  }
}

function encodeUtf8ToBytes(str: string): Uint8Array<ArrayBuffer> {
  const encoded = new TextEncoder().encode(str);
  const buffer = new ArrayBuffer(encoded.byteLength);
  const out = new Uint8Array(buffer);
  out.set(encoded);
  return out;
}

/**
 * Provider Adapter 0 — Polar.sh (Standard Webhooks specification)
 * Headers: `webhook-id`, `webhook-timestamp`, `webhook-signature` (`v1,<base64>`)
 * Signed payload: `${webhookId}.${webhookTimestamp}.${rawBody}`
 * Supports both modern Standard Webhooks secrets (base64 key after `whsec_`/`polar_whs_`)
 * and legacy Polar UTF-8 secrets automatically.
 */
async function verifyPolarSignature(
  rawBody: string,
  webhookId: string,
  webhookTimestamp: string,
  webhookSignature: string,
  secret: string,
): Promise<boolean> {
  if (!webhookId || !webhookTimestamp || !webhookSignature || !secret) {
    return false;
  }
  const tsNum = Number(webhookTimestamp);
  if (!Number.isFinite(tsNum)) return false;
  const nowSec = Math.floor(Date.now() / 1000);
  if (Math.abs(nowSec - tsNum) > 300) {
    return false;
  }

  const signedPayload = `${webhookId}.${webhookTimestamp}.${rawBody}`;
  const candidateKeys: Uint8Array<ArrayBuffer>[] = [];

  const stripped = secret
    .trim()
    .replace(/^whsec_/, "")
    .replace(/^polar_whs_/, "");
  const decoded = decodeBase64ToBytes(stripped);
  if (decoded && decoded.byteLength > 0) {
    candidateKeys.push(decoded);
  }
  candidateKeys.push(encodeUtf8ToBytes(secret.trim()));

  const receivedSigs = webhookSignature
    .split(" ")
    .map((entry) => entry.trim())
    .filter((entry) => entry.startsWith("v1,"))
    .map((entry) => entry.slice(3).trim())
    .filter(Boolean);

  if (receivedSigs.length === 0) return false;

  for (const keyBytes of candidateKeys) {
    const expectedB64 = await computeHmacSha256Base64(keyBytes, signedPayload);
    for (const sig of receivedSigs) {
      if (timingSafeEqual(expectedB64, sig)) {
        return true;
      }
    }
  }
  return false;
}

/**
 * Provider Adapter 1 — Stripe (`Stripe-Signature: t=<ts>,v1=<hex>`)
 * Docs: https://docs.stripe.com/webhooks/signatures
 */
async function verifyStripeSignature(
  rawBody: string,
  header: string,
  secret: string,
): Promise<boolean> {
  const parts = Object.fromEntries(
    header.split(",").map((kv) => {
      const idx = kv.indexOf("=");
      return idx > 0 ? [kv.slice(0, idx).trim(), kv.slice(idx + 1).trim()] : ["", ""];
    }),
  );
  const ts = parts.t;
  const v1 = parts.v1;
  if (!ts || !v1) return false;
  const expected = await computeHmacSha256Hex(secret, `${ts}.${rawBody}`);
  return timingSafeEqual(expected, v1);
}

/**
 * Provider Adapter 2 — Paddle Billing (`Paddle-Signature: ts=<ts>;h1=<hex>`)
 * Docs: https://developer.paddle.com/webhooks/signature-verification
 */
async function verifyPaddleSignature(
  rawBody: string,
  header: string,
  secret: string,
): Promise<boolean> {
  const parts = Object.fromEntries(
    header.split(";").map((kv) => {
      const idx = kv.indexOf("=");
      return idx > 0 ? [kv.slice(0, idx).trim(), kv.slice(idx + 1).trim()] : ["", ""];
    }),
  );
  const ts = parts.ts;
  const h1 = parts.h1;
  if (!ts || !h1) return false;
  const expected = await computeHmacSha256Hex(secret, `${ts}:${rawBody}`);
  return timingSafeEqual(expected, h1);
}

/**
 * Provider Adapter 3 — Payme (Uzbekistan, UZS)
 * Payme authenticates Merchant API JSON-RPC calls with HTTP Basic Auth:
 * `Authorization: Basic base64("Paycom:" + PAYME_MERCHANT_KEY)`
 */
function verifyPaymeBasicAuth(authHeader: string, merchantKey: string): boolean {
  if (!authHeader.startsWith("Basic ") || !merchantKey) return false;
  const expectedToken = btoa(`Paycom:${merchantKey}`);
  return timingSafeEqual(authHeader.slice(6).trim(), expectedToken);
}

/**
 * Provider Adapter 4 — Click (Uzbekistan, UZS)
 * Click posts form/JSON webhooks with `sign_string` and `CLICK_SECRET_KEY`.
 * Note: Click's production `sign_string` uses MD5 over concatenated fields;
 * configure a reverse-proxy or HMAC-SHA256 `x-click-signature` / secret key check here.
 */
async function verifyClickWebhook(
  rawBody: string,
  request: Request,
  secret: string,
): Promise<boolean> {
  const sigHeader = request.headers.get("x-click-signature") ?? "";
  if (sigHeader) {
    const expected = await computeHmacSha256Hex(secret, rawBody);
    return timingSafeEqual(expected, sigHeader);
  }
  const tokenHeader = request.headers.get("x-click-secret") ?? "";
  return Boolean(tokenHeader) && timingSafeEqual(tokenHeader, secret);
}

/**
 * Provider-agnostic automatic payment webhook handler.
 * Supports Stripe, Paddle, Payme (JSON-RPC), Click, and signed Test Mode webhooks.
 * Always verifies cryptographic signatures BEFORE touching Firestore, and enforces
 * strict idempotency inside `fulfillPaidPayment()` so duplicate retries never double-extend Pro.
 */
export async function POST(request: Request) {
  if (!isFirebaseAdminConfigured()) {
    return NextResponse.json(
      { error: "Firebase Admin credentials missing on server." },
      { status: 500 },
    );
  }

  const rawBody = await request.text();
  const url = new URL(request.url);
  const providerHint = (
    url.searchParams.get("provider") ||
    request.headers.get("x-payment-provider") ||
    ""
  )
    .trim()
    .toLowerCase();

  try {
    // ------------------------------------------------------------------------
    // 1. Test Mode Webhook (only accepted when PAYMENT_TEST_MODE=true)
    // ------------------------------------------------------------------------
    const testSig = request.headers.get("x-ascentlab-test-signature");
    if (providerHint === "test" || testSig) {
      const isTestMode =
        (process.env.PAYMENT_TEST_MODE ?? "").trim().toLowerCase() === "true";
      const secret = (process.env.PAYMENT_WEBHOOK_SECRET ?? "dev-test-secret").trim();
      if (!isTestMode || !testSig) {
        return NextResponse.json({ error: "Test webhook disabled." }, { status: 403 });
      }
      const expected = await computeHmacSha256Hex(secret, rawBody);
      if (!timingSafeEqual(expected, testSig)) {
        return NextResponse.json({ error: "Invalid test signature." }, { status: 401 });
      }
      const payload = JSON.parse(rawBody) as {
        paymentId?: string;
        transactionId?: string;
      };
      if (!payload.paymentId) {
        return NextResponse.json({ error: "Missing paymentId." }, { status: 400 });
      }
      const result = await fulfillPaidPayment({
        paymentId: payload.paymentId,
        providerTransactionId: payload.transactionId ?? `test_${Date.now()}`,
        expectedProvider: "test",
      });
      return NextResponse.json({
        ok: true,
        idempotent: result.alreadyPaid,
        uid: result.uid,
        planType: result.planType,
      });
    }

    // ------------------------------------------------------------------------
    // 1.5. Polar.sh Webhook Adapter (`order.paid` & `checkout.updated`)
    // ------------------------------------------------------------------------
    const polarWebhookSig = request.headers.get("webhook-signature");
    const polarWebhookId = request.headers.get("webhook-id") ?? "";
    const polarWebhookTs = request.headers.get("webhook-timestamp") ?? "";
    if (providerHint === "polar" || polarWebhookSig) {
      const secret = (process.env.POLAR_WEBHOOK_SECRET ?? "").trim();
      if (!secret || !polarWebhookSig) {
        return NextResponse.json(
          { error: "Missing Polar webhook secret or signature headers." },
          { status: 401 },
        );
      }
      const valid = await verifyPolarSignature(
        rawBody,
        polarWebhookId,
        polarWebhookTs,
        polarWebhookSig,
        secret,
      );
      if (!valid) {
        return NextResponse.json(
          { error: "Invalid Polar webhook signature." },
          { status: 403 },
        );
      }
      const event = JSON.parse(rawBody) as {
        type?: string;
        data?: {
          id?: string;
          status?: string;
          paid?: boolean;
          metadata?: {
            paymentId?: string;
            kind?: string;
            donationId?: string;
            uid?: string;
            tierId?: string;
            quantity?: string | number;
            note?: string;
          };
          checkout?: {
            metadata?: {
              paymentId?: string;
              kind?: string;
              donationId?: string;
              uid?: string;
              tierId?: string;
              quantity?: string | number;
              note?: string;
            };
          };
        };
      };

      const isPaidEvent =
        event.type === "order.paid" ||
        (event.type === "order.created" && event.data?.paid === true) ||
        (event.type === "checkout.updated" && event.data?.status === "succeeded");

      if (isPaidEvent) {
        const meta = event.data?.metadata ?? event.data?.checkout?.metadata;

        // Branch A: Buy Me a Coffee Donation fulfillment
        if (
          meta?.kind === "donation" &&
          meta.donationId &&
          meta.uid &&
          isValidDonationTierId(meta.tierId)
        ) {
          const qty = Number(meta.quantity ?? 1);
          const result = await fulfillPaidDonation({
            donationId: meta.donationId,
            uid: meta.uid,
            tierId: meta.tierId,
            quantity: Number.isFinite(qty) && qty > 0 ? Math.round(qty) : 1,
            note: typeof meta.note === "string" ? meta.note : null,
            providerTransactionId: event.data?.id ?? null,
          });
          return NextResponse.json({
            received: true,
            kind: "donation",
            idempotent: result.alreadyPaid,
          });
        }

        // Branch B: AscentLab Pro subscription/lifetime fulfillment
        const paymentId = meta?.paymentId;
        if (paymentId) {
          const result = await fulfillPaidPayment({
            paymentId,
            providerTransactionId: event.data?.id ?? null,
            expectedProvider: "polar",
          });
          return NextResponse.json({
            received: true,
            idempotent: result.alreadyPaid,
          });
        }
      }
      return NextResponse.json({ received: true, ignored: true });
    }

    // ------------------------------------------------------------------------
    // 2. Stripe Webhook Adapter (`checkout.session.completed`)
    // ------------------------------------------------------------------------
    const stripeSig = request.headers.get("stripe-signature");
    if (providerHint === "stripe" || stripeSig) {
      const secret = (process.env.STRIPE_WEBHOOK_SECRET ?? "").trim();
      if (!secret || !stripeSig) {
        return NextResponse.json(
          { error: "Missing Stripe webhook secret or signature." },
          { status: 401 },
        );
      }
      const valid = await verifyStripeSignature(rawBody, stripeSig, secret);
      if (!valid) {
        return NextResponse.json({ error: "Invalid Stripe signature." }, { status: 401 });
      }
      const event = JSON.parse(rawBody) as {
        type?: string;
        data?: {
          object?: {
            id?: string;
            payment_status?: string;
            metadata?: { paymentId?: string };
          };
        };
      };
      if (
        event.type === "checkout.session.completed" &&
        event.data?.object?.payment_status === "paid"
      ) {
        const paymentId = event.data.object.metadata?.paymentId;
        if (paymentId) {
          const result = await fulfillPaidPayment({
            paymentId,
            providerTransactionId: event.data.object.id ?? null,
            expectedProvider: "stripe",
          });
          return NextResponse.json({
            received: true,
            idempotent: result.alreadyPaid,
          });
        }
      }
      return NextResponse.json({ received: true, ignored: true });
    }

    // ------------------------------------------------------------------------
    // 3. Paddle Billing Webhook Adapter (`transaction.completed`)
    // ------------------------------------------------------------------------
    const paddleSig = request.headers.get("paddle-signature");
    if (providerHint === "paddle" || paddleSig) {
      const secret = (process.env.PADDLE_WEBHOOK_SECRET ?? "").trim();
      if (!secret || !paddleSig) {
        return NextResponse.json(
          { error: "Missing Paddle webhook secret or signature." },
          { status: 401 },
        );
      }
      const valid = await verifyPaddleSignature(rawBody, paddleSig, secret);
      if (!valid) {
        return NextResponse.json({ error: "Invalid Paddle signature." }, { status: 401 });
      }
      const event = JSON.parse(rawBody) as {
        event_type?: string;
        data?: {
          id?: string;
          custom_data?: { paymentId?: string };
        };
      };
      if (event.event_type === "transaction.completed") {
        const paymentId = event.data?.custom_data?.paymentId;
        if (paymentId) {
          const result = await fulfillPaidPayment({
            paymentId,
            providerTransactionId: event.data?.id ?? null,
            expectedProvider: "paddle",
          });
          return NextResponse.json({
            received: true,
            idempotent: result.alreadyPaid,
          });
        }
      }
      return NextResponse.json({ received: true, ignored: true });
    }

    // ------------------------------------------------------------------------
    // 4. Payme (Uzbekistan, UZS) JSON-RPC Merchant Webhook Adapter
    // ------------------------------------------------------------------------
    if (providerHint === "payme") {
      const merchantKey = (process.env.PAYME_MERCHANT_KEY ?? "").trim();
      const authHeader = request.headers.get("authorization") ?? "";
      if (!verifyPaymeBasicAuth(authHeader, merchantKey)) {
        return NextResponse.json(
          {
            error: {
              code: -32504,
              message: { en: "Insufficient privilege to perform this method." },
            },
          },
          { status: 200 },
        );
      }
      const rpc = JSON.parse(rawBody) as {
        id?: number | string;
        method?: string;
        params?: {
          id?: string;
          account?: { payment_id?: string };
        };
      };
      const paymentId = rpc.params?.account?.payment_id ?? rpc.params?.id;

      if (rpc.method === "CheckPerformTransaction") {
        return NextResponse.json({ id: rpc.id, result: { allow: true } });
      }
      if (rpc.method === "CreateTransaction") {
        return NextResponse.json({
          id: rpc.id,
          result: {
            create_time: Date.now(),
            transaction: paymentId ?? `payme_${Date.now()}`,
            state: 1,
          },
        });
      }
      if (rpc.method === "PerformTransaction" && paymentId) {
        await fulfillPaidPayment({
          paymentId,
          providerTransactionId: rpc.params?.id ?? paymentId,
          expectedProvider: "payme",
        });
        return NextResponse.json({
          id: rpc.id,
          result: {
            transaction: paymentId,
            perform_time: Date.now(),
            state: 2,
          },
        });
      }
      return NextResponse.json({ id: rpc.id, result: { ok: true } });
    }

    // ------------------------------------------------------------------------
    // 5. Click (Uzbekistan, UZS) Prepare / Complete Webhook Adapter
    // ------------------------------------------------------------------------
    if (providerHint === "click") {
      const secret = (process.env.CLICK_SECRET_KEY ?? "").trim();
      if (!secret) {
        return NextResponse.json(
          { error: -1, error_note: "Click webhook secret not configured." },
          { status: 401 },
        );
      }
      const valid = await verifyClickWebhook(rawBody, request, secret);
      if (!valid) {
        return NextResponse.json(
          { error: -1, error_note: "SIGN CHECK FAILED!" },
          { status: 401 },
        );
      }
      const payload = JSON.parse(rawBody) as {
        click_trans_id?: string | number;
        merchant_trans_id?: string;
        action?: number;
        error?: number;
      };
      // action === 1 && error === 0 means Click payment completed
      if (
        Number(payload.action) === 1 &&
        Number(payload.error ?? 0) === 0 &&
        payload.merchant_trans_id
      ) {
        await fulfillPaidPayment({
          paymentId: payload.merchant_trans_id,
          providerTransactionId: payload.click_trans_id
            ? String(payload.click_trans_id)
            : null,
          expectedProvider: "click",
        });
      }
      return NextResponse.json({
        click_trans_id: payload.click_trans_id ?? "",
        merchant_trans_id: payload.merchant_trans_id ?? "",
        error: 0,
        error_note: "Success",
      });
    }

    return NextResponse.json(
      {
        error:
          "Unrecognized webhook provider. Pass ?provider=polar|payme|click|paddle|stripe|test or include a valid provider signature header.",
      },
      { status: 400 },
    );
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Webhook processing error.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
