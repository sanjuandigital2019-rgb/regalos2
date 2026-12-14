const checkEnvVariables = require("./check-env-variables")

checkEnvVariables()

const isProduction = process.env.NODE_ENV === "production"

/**
 * Politica de contenido: la tienda solo carga codigo propio y habla con su propio servidor.
 * Los scripts admiten 'unsafe-inline' porque Next los inyecta en paginas que se
 * generan sin nonce; el resto (frames, objetos, formularios, base) va cerrado.
 */
const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isProduction ? "" : " 'unsafe-eval'"}`,
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' data: https://fonts.gstatic.com",
  "img-src 'self' data: blob: https:" + (isProduction ? "" : " http:"),
  "media-src 'self' data: blob: https:",
  "connect-src 'self'",
  "frame-src 'self'",
  "frame-ancestors 'none'",
  "object-src 'none'",
  "base-uri 'self'",
  // Pagar y entrar con Google son redirecciones que salen de un formulario
  "form-action 'self' https://*.mercadopago.com https://*.mercadopago.com.ar https://accounts.google.com",
  "worker-src 'self' blob:",
  ...(isProduction ? ["upgrade-insecure-requests"] : []),
].join("; ")

const securityHeaders = [
  { key: "Content-Security-Policy", value: contentSecurityPolicy },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // La tienda no usa camara, microfono, ubicacion ni pagos del navegador
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
  ...(isProduction ? [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" }] : []),
]

/**
 * @type {import('next').NextConfig}
 */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  async redirects() {
    // El navegador pide /favicon.ico por su cuenta: sin esto caeria en la tienda como si fuera un pais
    return [{ source: "/favicon.ico", destination: "/icon.svg", permanent: true }]
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }]
  },
  experimental: {
    // Fotos del panel: hasta 4 MB cada una (upload-guard las vuelve a controlar)
    serverActions: { bodySizeLimit: "4.5mb" },
  },
  logging: {
    fetches: {
      fullUrl: true,
    },
  },
  images: {
    unoptimized: true,
    remotePatterns: [
      {
        protocol: "http",
        hostname: "localhost",
      },
      {
        protocol: "https",
        hostname: "*.supabase.co",
      },
    ],
  },
}

module.exports = nextConfig
