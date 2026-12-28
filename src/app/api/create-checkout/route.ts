import { NextResponse } from "next/server";
import { STUDIO_CONFIG } from "@/config/studioConfig";
import {
  adminSetDoc,
  isFirebaseAdminConfigured,
  verifyFirebaseIdToken,
} from "@/lib/firebaseAdmin";
import {
  fulfillPaidPayment,
  getCanonicalPlanPrice,
  isValidPaymentProvider,
} from "@/lib/paymentFulfillment";
import type { PaymentCurrency, PaymentProvider, PlanType } from "@/lib/types";

function extractBearerToken(request: Request): string | null {
  const header = request.headers.get("authorization") ?? "";
  if (!header.toLowerCase().startsWith("bearer ")) return null;
  return header.slice(7).trim() || null;
}

function resolveBaseUrl(request: Request): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (configured) return configured.replace(/\/+$/, "");
  const origin = request.headers.get("origin");
  if (origin) return origin.replace(/\/+$/, "");
  return "http://localhost:3000";
}

function toBase64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

async function buildProviderCheckoutUrl(params: {
  provider: PaymentProvider;
  uid: string;
  email: string;
  paymentId: string;
  planType: PlanType;
  amount: number;
  currency: PaymentCurrency;
  returnUrl: string;
}): Promise<string> {
  const {
    provider,
    uid,
    email,
    paymentId,
    planType,
    amount,
    currency,
    returnUrl,
  } = params;

  if (provider === "polar") {
    // Polar.sh (USD — Merchant of Record with online balance & Uzbekistan payouts)
    const accessToken = (process.env.POLAR_ACCESS_TOKEN ?? "").trim();
    const serverMode = (process.env.POLAR_SERVER ?? "production")
      .trim()
      .toLowerCase();
    const productEnvMap: Record<PlanType, string | undefined> = {
      monthly: process.env.POLAR_PRODUCT_MONTHLY,
      yearly: process.env.POLAR_PRODUCT_YEARLY,
      lifetime: process.env.POLAR_PRODUCT_LIFETIME,
    };
    const productId = (productEnvMap[planType] ?? "").trim();
    if (!accessToken || !productId) {
      throw new Error(
        "Polar is not configured yet. Set POLAR_ACCESS_TOKEN, POLAR_WEBHOOK_SECRET, and POLAR_PRODUCT_MONTHLY / YEARLY / LIFETIME in your server secrets.",
      );
    }

    const apiBase =
      serverMode === "sandbox"
        ? "https://sandbox-api.polar.sh"
        : "https://api.polar.sh";

    const polarRes = await fetch(`${apiBase}/v1/checkouts/`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        products: [productId],
        customer_email: email || undefined,
        external_customer_id: uid,
        success_url: `${returnUrl}?checkout=success&provider=polar&checkout_id={CHECKOUT_ID}`,
        metadata: {
          uid,
          paymentId,
          planType,
        },
      }),
    });

    const polarData = (await polarRes.json().catch(() => ({}))) as {
      url?: string;
      detail?: string | Array<{ msg?: string }>;
      error?: string;
    };
    if (!polarRes.ok || !polarData.url) {
      const detailMsg = Array.isArray(polarData.detail)
        ? polarData.detail.map((d) => d.msg).filter(Boolean).join("; ")
        : typeof polarData.detail === "string"
          ? polarData.detail
          : polarData.error;
      throw new Error(
        detailMsg || `Failed to create Polar checkout session (HTTP ${polarRes.status}).`,
      );
    }
    return polarData.url;
  }

  if (provider === "payme") {
    // Payme (Uzbekistan, UZS) — amounts are in tiyin (1 UZS = 100 tiyin)
    const merchantId = (process.env.PAYME_MERCHANT_ID ?? "").trim();
    if (!merchantId) {
      throw new Error(
        "Payme is not configured yet. Set PAYME_MERCHANT_ID and PAYME_MERCHANT_KEY (or enable PAYMENT_TEST_MODE=true for local testing).",
      );
    }
    const amountTiyin = Math.round(amount * 100);
    const payload = `m=${merchantId};ac.uid=${uid};ac.payment_id=${paymentId};a=${amountTiyin};c=${returnUrl}`;
    return `https://checkout.paycom.uz/${toBase64(payload)}`;
  }

  if (provider === "click") {
    // Click (Uzbekistan, UZS)
    const merchantId = (process.env.CLICK_MERCHANT_ID ?? "").trim();
    const serviceId = (process.env.CLICK_SERVICE_ID ?? "").trim();
    if (!merchantId || !serviceId) {
      throw new Error(
        "Click is not configured yet. Set CLICK_MERCHANT_ID, CLICK_SERVICE_ID, and CLICK_SECRET_KEY (or enable PAYMENT_TEST_MODE=true for local testing).",
      );
    }
    const qs = new URLSearchParams({
      service_id: serviceId,
      merchant_id: merchantId,
      amount: String(amount),
      transaction_param: paymentId,
      return_url: returnUrl,
    });
    return `https://my.click.uz/services/pay?${qs.toString()}`;
  }

  if (provider === "paddle") {
    // Paddle Billing (USD — supports Uzbekistan Merchant-of-Record payouts)
    const baseCheckout = (process.env.PADDLE_CHECKOUT_BASE_URL ?? "").trim();
    const priceEnvMap: Record<PlanType, string | undefined> = {
      monthly: process.env.PADDLE_PRICE_MONTHLY,
      yearly: process.env.PADDLE_PRICE_YEARLY,
      lifetime: process.env.PADDLE_PRICE_LIFETIME,
    };
    const priceId = (priceEnvMap[planType] ?? "").trim();
    if (!baseCheckout || !priceId) {
      throw new Error(
        "Paddle is not configured yet. Set PADDLE_CHECKOUT_BASE_URL, PADDLE_PRICE_*, and PADDLE_WEBHOOK_SECRET (or enable PAYMENT_TEST_MODE=true for local testing).",
      );
    }
    const qs = new URLSearchParams({
      price_id: priceId,
      "custom_data[uid]": uid,
      "custom_data[paymentId]": paymentId,
      customer_email: email,
      success_url: returnUrl,
    });
    return `${baseCheckout.replace(/\/+$/, "")}?${qs.toString()}`;
  }

  if (provider === "stripe") {
    // Stripe Checkout Sessions API (USD)
    const stripeKey = (process.env.STRIPE_SECRET_KEY ?? "").trim();
    if (!stripeKey) {
      throw new Error(
        "Stripe is not configured yet. Set STRIPE_SECRET_KEY and STRIPE_WEBHOOK_SECRET (or enable PAYMENT_TEST_MODE=true for local testing).",
      );
    }
    const planCfg = STUDIO_CONFIG.monetization.plans[planType];
    const form = new URLSearchParams({
      mode: "payment",
      success_url: `${returnUrl}?checkout=success&paymentId=${encodeURIComponent(paymentId)}`,
      cancel_url: `${returnUrl}?checkout=cancelled`,
      customer_email: email,
      client_reference_id: uid,
      "metadata[uid]": uid,
      "metadata[paymentId]": paymentId,
      "metadata[planType]": planType,
      "line_items[0][price_data][currency]": currency.toLowerCase(),
      "line_items[0][price_data][unit_amount]": String(Math.round(amount * 100)),
      "line_items[0][price_data][product_data][name]": planCfg.name,
      "line_items[0][quantity]": "1",
    });

    const stripeRes = await fetch("https://api.stripe.com/v1/checkout/sessions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${stripeKey}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: form.toString(),
    });
    const stripeData = (await stripeRes.json().catch(() => ({}))) as {
      url?: string;
      error?: { message?: string };
    };
    if (!stripeRes.ok || !stripeData.url) {
      throw new Error(
        stripeData.error?.message || "Failed to initialize Stripe checkout session.",
      );
    }
    return stripeData.url;
  }

  throw new Error(`Unsupported payment provider "${provider}".`);
}

export async function POST(request: Request) {
  const token = extractBearerToken(request);
  if (!token) {
    return NextResponse.json(
      { error: "Sign in before starting checkout.", code: "UNAUTHORIZED" },
      { status: 401 },
    );
  }

  const verifiedUser = await verifyFirebaseIdToken(token);
  if (!verifiedUser) {
    return NextResponse.json(
      { error: "Your session expired. Please sign in again.", code: "INVALID_TOKEN" },
      { status: 401 },
    );
  }

  if (!isFirebaseAdminConfigured()) {
    return NextResponse.json(
      {
        error:
          "Server-side Firebase Admin credentials are not set yet. Add FIREBASE_SERVICE_ACCOUNT_JSON (or FIREBASE_CLIENT_EMAIL + FIREBASE_PRIVATE_KEY) to .env.local or your host secrets to enable automatic checkout & instant Pro upgrades.",
        code: "MISSING_FIREBASE_ADMIN_CREDENTIALS",
      },
      { status: 500 },
    );
  }

  let body: {
    uid?: string;
    email?: string;
    planType?: string;
    provider?: string;
    currency?: string;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON payload.", code: "INVALID_BODY" },
      { status: 400 },
    );
  }

  // Always bind payment to the cryptographically verified Firebase UID
  const uid = verifiedUser.uid;
  const email = verifiedUser.email || (typeof body.email === "string" ? body.email.trim() : "");

  const planType: PlanType =
    body.planType === "yearly" || body.planType === "lifetime"
      ? body.planType
      : "monthly";

  const requestedProvider: PaymentProvider = isValidPaymentProvider(body.provider)
    ? body.provider
    : "polar";

  const currency: PaymentCurrency =
    body.currency === "UZS" ||
    requestedProvider === "payme" ||
    requestedProvider === "click"
      ? "UZS"
      : "USD";

  const amount = getCanonicalPlanPrice(planType, currency);
  const isTestMode =
    (process.env.PAYMENT_TEST_MODE ?? "").trim().toLowerCase() === "true";

  const paymentId = `pay_${Date.now()}_${crypto.randomUUID().slice(0, 8)}`;
  const provider: PaymentProvider = isTestMode ? "test" : requestedProvider;

  try {
    // Step 1: Create canonical pending payment document via Admin SDK
    await adminSetDoc(`payments/${paymentId}`, {
      uid,
      email: email.slice(0, 200),
      amount,
      currency,
      provider,
      status: "pending",
      planType,
      providerTransactionId: null,
      promoCode: null,
      createdAt: new Date(),
      paidAt: null,
    });

    // Step 2: Test Mode automatically fulfills checkout -> webhook -> instant Pro unlock locally
    if (isTestMode) {
      const fulfilled = await fulfillPaidPayment({
        paymentId,
        providerTransactionId: `test_tx_${paymentId}`,
        expectedProvider: "test",
      });

      return NextResponse.json({
        ok: true,
        testModeCompleted: true,
        paymentId,
        status: "paid",
        planType: fulfilled.planType,
        planExpiresAt: fulfilled.planExpiresAt
          ? fulfilled.planExpiresAt.toISOString()
          : null,
      });
    }

    // Step 3: Build real provider checkout redirect URL
    const returnUrl = `${resolveBaseUrl(request)}/pricing`;
    const checkoutUrl = await buildProviderCheckoutUrl({
      provider,
      uid,
      email,
      paymentId,
      planType,
      amount,
      currency,
      returnUrl,
    });

    return NextResponse.json({
      ok: true,
      testModeCompleted: false,
      paymentId,
      provider,
      amount,
      currency,
      checkoutUrl,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to initialize checkout.";
    return NextResponse.json(
      { error: message, code: "CHECKOUT_FAILED" },
      { status: 500 },
    );
  }
}
