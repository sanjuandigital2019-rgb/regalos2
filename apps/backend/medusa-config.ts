import { loadEnv, defineConfig } from "@medusajs/framework/utils"

loadEnv(process.env.NODE_ENV || "development", process.cwd())

const redisUrl = process.env.REDIS_URL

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
                backendUrl: process.env.BACKEND_URL,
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
      storeCors: process.env.STORE_CORS!,
      adminCors: process.env.ADMIN_CORS!,
      authCors: process.env.AUTH_CORS!,
      jwtSecret: process.env.JWT_SECRET,
      cookieSecret: process.env.COOKIE_SECRET,
    },
  },
  modules: [
    ...redisModules,
    ...mercadoPagoModules,
    ...fileModules,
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
