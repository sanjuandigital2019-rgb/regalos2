import { ContainerRegistrationKeys, loadEnv, defineConfig, Modules } from "@medusajs/framework/utils"

import { assertProductionEnv } from "./src/lib/production-env"

loadEnv(process.env.NODE_ENV || "development", process.cwd())

// En produccion el servidor no arranca con la configuracion incompleta
assertProductionEnv(process.env, process.argv)

const redisUrl = process.env.REDIS_URL

// URL publica del backend. En Render se toma sola de RENDER_EXTERNAL_URL,
// asi el admin, los CORS y las notificaciones de pago andan sin cargarla.
const backendUrl = process.env.BACKEND_URL || process.env.RENDER_EXTERNAL_URL
const storeCors = process.env.STORE_CORS || process.env.STOREFRONT_URL || ""
const adminCors = process.env.ADMIN_CORS || backendUrl || ""
const authCors =
  process.env.AUTH_CORS || [storeCors, adminCors].filter(Boolean).join(",")

// En produccion Redis maneja eventos, workflows y bloqueos; en desarrollo,
// si no hay REDIS_URL, Medusa usa sus versiones en memoria.
const redisModules = redisUrl
  ? [
      {
        resolve: "@medusajs/medusa/event-bus-redis",
        options: { redisUrl },
      },
      {
        resolve: "@medusajs/medusa/workflow-engine-redis",
        options: { redis: { redisUrl } },
      },
      {
        resolve: "@medusajs/medusa/locking",
        options: {
          providers: [
            {
              resolve: "@medusajs/medusa/locking-redis",
              id: "locking-redis",
              is_default: true,
              options: { redisUrl },
            },
          ],
        },
      },
    ]
  : []

// Ingreso con Google: se activa con las credenciales de la app de Google. Google vuelve a la
// tienda (no al backend), por eso callbackUrl es una direccion de la tienda.
const googleEnabled = Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET)
const authModules = googleEnabled
  ? [
      {
        resolve: "@medusajs/medusa/auth",
        dependencies: [Modules.CACHE, ContainerRegistrationKeys.LOGGER],
        options: {
          providers: [
            { resolve: "@medusajs/medusa/auth-emailpass", id: "emailpass" },
            {
              resolve: "@medusajs/medusa/auth-google",
              id: "google",
              options: {
                clientId: process.env.GOOGLE_CLIENT_ID,
                clientSecret: process.env.GOOGLE_CLIENT_SECRET,
                callbackUrl:
                  process.env.GOOGLE_CALLBACK_URL ||
                  `${(process.env.STOREFRONT_URL || "http://localhost:8000").replace(/\/$/, "")}/ar/auth/google/callback`,
              },
            },
          ],
        },
      },
    ]
  : []

// Mercado Pago se activa cuando estan las credenciales; sin ellas la tienda
// usa el pago de prueba de Medusa (pp_system_default).
const mercadoPagoModules = process.env.MERCADOPAGO_ACCESS_TOKEN
  ? [
      {
        resolve: "@medusajs/medusa/payment",
        options: {
          providers: [
            {
              resolve: "./src/modules/mercadopago",
              id: "mercadopago",
              options: {
                accessToken: process.env.MERCADOPAGO_ACCESS_TOKEN,
                webhookSecret: process.env.MERCADOPAGO_WEBHOOK_SECRET,
                backendUrl,
                storefrontUrl: process.env.STOREFRONT_URL,
                maxInstallments: process.env.MERCADOPAGO_MAX_INSTALLMENTS
                  ? Number(process.env.MERCADOPAGO_MAX_INSTALLMENTS)
                  : undefined,
              },
            },
          ],
        },
      },
    ]
  : []

// Fotos y archivos: en produccion tienen que ir a un bucket compatible con S3
// (AWS S3, Cloudflare R2, etc.). El disco del servidor se borra en cada deploy.
const fileModules = process.env.S3_BUCKET
  ? [
      {
        resolve: "@medusajs/medusa/file",
        options: {
          providers: [
            {
              resolve: "@medusajs/medusa/file-s3",
              id: "s3",
              options: {
                file_url: process.env.S3_FILE_URL,
                access_key_id: process.env.S3_ACCESS_KEY_ID,
                secret_access_key: process.env.S3_SECRET_ACCESS_KEY,
                region: process.env.S3_REGION ?? "auto",
                bucket: process.env.S3_BUCKET,
                endpoint: process.env.S3_ENDPOINT,
                // Cloudflare R2 y los buckets con "owner enforced" no aceptan ACL
                acl: process.env.S3_ACL === "false" ? false : undefined,
                // Supabase Storage y MinIO piden rutas del tipo endpoint/bucket/archivo
                additional_client_config:
                  process.env.S3_FORCE_PATH_STYLE === "true"
                    ? { forcePathStyle: true }
                    : undefined,
              },
            },
          ],
        },
      },
    ]
  : []

module.exports = defineConfig({
  projectConfig: {
    databaseUrl: process.env.DATABASE_URL,
    // Supabase, Neon y otras bases administradas exigen SSL (DATABASE_SSL=true)
    databaseDriverOptions:
      process.env.DATABASE_SSL === "true"
        ? { connection: { ssl: { rejectUnauthorized: false } } }
        : {},
    redisUrl,
    http: {
      storeCors,
      adminCors,
      authCors,
      jwtSecret: process.env.JWT_SECRET,
      cookieSecret: process.env.COOKIE_SECRET,
    },
  },
  modules: [
    ...redisModules,
    ...authModules,
    ...mercadoPagoModules,
    ...fileModules,
    {
      // Envio propio: el precio sale del motor logistico (src/modules/envio)
      resolve: "@medusajs/medusa/fulfillment",
      options: {
        providers: [
          { resolve: "@medusajs/medusa/fulfillment-manual", id: "manual" },
          { resolve: "./src/modules/envio", id: "regalaria" },
        ],
      },
    },
    {
      // Avisos en la campana del admin (stock bajo, pedidos nuevos)
      resolve: "@medusajs/medusa/notification",
      options: {
        providers: [
          {
            resolve: "@medusajs/medusa/notification-local",
            id: "local",
            options: { channels: ["feed"] },
          },
          // Emails de pedidos: se activan con RESEND_API_KEY
          ...(process.env.RESEND_API_KEY
            ? [
                {
                  resolve: "./src/modules/resend",
                  id: "resend",
                  options: {
                    channels: ["email"],
                    apiKey: process.env.RESEND_API_KEY,
                    from: process.env.RESEND_FROM,
                  },
                },
              ]
            : []),
        ],
      },
    },
    { resolve: "./src/modules/partner" },
    { resolve: "./src/modules/delivery" },
    { resolve: "./src/modules/gifting" },
  ],
})
