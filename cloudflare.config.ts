import { bindings, defineConfig, defineWorker } from "cf/config";

export default defineConfig({
  accountId: "19752167f55cc1212cfed6c8a958a4a5",
  worker: defineWorker({
    name: "ai",
    entrypoint: "vinext/server/fetch-handler",
    compatibilityDate: "2026-12-18",
    compatibilityFlags: ["nodejs_compat"],
    observability: {
      enabled: true,
      traces: {
        enabled: true,
      },
    },
    assets: {
      htmlHandling: "none",
      notFoundHandling: "none",
      runWorkerFirst: ["/*", "!/_next/static/*", "!/*/_next/static/*"],
    },
    env: {
      ASSETS: bindings.assets(),
      GEMINI_API_KEY: bindings.secret(),
      FIREBASE_SERVICE_ACCOUNT_JSON: bindings.secret(),
      POLAR_ACCESS_TOKEN: bindings.secret(),
      POLAR_WEBHOOK_SECRET: bindings.secret(),
      POLAR_SERVER: bindings.text("production"),
      POLAR_PRODUCT_MONTHLY: bindings.text(
        "86e523b6-1220-49be-9554-62a2a0bf9dbf",
      ),
      POLAR_PRODUCT_YEARLY: bindings.text(
        "ab9734db-7ea9-4532-96d9-e4781735b82c",
      ),
      POLAR_PRODUCT_LIFETIME: bindings.text(
        "543b5b4a-63cf-492d-a3e1-4b6618459946",
      ),
      POLAR_DONATION_PRODUCT: bindings.text(
        "98c2faba-254c-4755-88d4-954f59080841",
      ),
      NEXT_PUBLIC_SITE_URL: bindings.text(
        "https://ai.ascentlab.workers.dev",
      ),
    },
  }),
});
