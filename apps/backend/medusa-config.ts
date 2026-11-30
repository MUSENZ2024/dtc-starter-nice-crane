import { loadEnv, defineConfig } from '@medusajs/framework/utils'

loadEnv(process.env.NODE_ENV || 'development', process.cwd())

const isProduction = process.env.NODE_ENV === "production"

const required = (name: string, developmentFallback?: string) => {
  const value = process.env[name] || developmentFallback

  if (!value && isProduction) {
    throw new Error(`Missing required production environment variable: ${name}`)
  }

  return value
}

module.exports = defineConfig({
  // Cloud supplies the managed Redis caching provider. Local development stays
  // off by default; standalone production can opt out until a provider is set.
  featureFlags: {
    caching: process.env.MEDUSA_ENABLE_CACHE
      ? process.env.MEDUSA_ENABLE_CACHE === "true"
      : isProduction,
  },
  projectConfig: {
    databaseUrl: process.env.DATABASE_URL,
    http: {
      storeCors: required("STORE_CORS", "http://localhost:8000")!,
      adminCors: required("ADMIN_CORS", "http://localhost:9000")!,
      authCors: required(
        "AUTH_CORS",
        "http://localhost:8000,http://localhost:9000"
      )!,
      jwtSecret: required("JWT_SECRET", "development-jwt-secret")!,
      cookieSecret: required("COOKIE_SECRET", "development-cookie-secret")!,
    }
  },
  admin: {
    disable: process.env.DISABLE_MEDUSA_ADMIN === "true",
    backendUrl: process.env.MEDUSA_BACKEND_URL,
  },
  plugins: [
    {
      resolve: "@agilo/medusa-analytics-plugin",
      options: {},
    },
  ],
  modules: [
    {
      resolve: "./src/modules/item-request",
    },
    {
      resolve: "./src/modules/marketing",
    },
    {
      resolve: "./src/modules/abandoned-cart",
    },
    {
      resolve: "./src/modules/product-review",
    },
    {
      resolve: "./src/modules/tracking-intelligence",
    },
    {
      resolve: "./src/modules/buckydrop",
    },
    {
      resolve: "@medusajs/medusa/payment",
      options: {
        providers: [
          {
            resolve: "@medusajs/medusa/payment-stripe",
            id: "stripe",
            options: {
              apiKey: process.env.STRIPE_API_KEY,
              webhookSecret: process.env.STRIPE_WEBHOOK_SECRET,
              capture: process.env.STRIPE_CAPTURE === "true",
              automatic_payment_methods:
                process.env.STRIPE_AUTOMATIC_PAYMENT_METHODS !== "false",
            },
          },
        ],
      },
    },
    // Only registers the "telegram" channel — the "email" channel stays
    // unconfigured here so Medusa Cloud's managed Medusa Emails keeps
    // handling customer order-confirmation emails as before.
    {
      resolve: "@medusajs/medusa/notification",
      options: {
        providers: [
          {
            resolve: "./src/modules/telegram-notification",
            id: "telegram-notification",
            options: {
              channels: ["telegram"],
              botToken: process.env.TELEGRAM_BOT_TOKEN,
            },
          },
        ],
      },
    },
  ],
})
