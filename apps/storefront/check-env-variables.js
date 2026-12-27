const c = require("ansi-colors")

/**
 * La tienda no arranca ni se construye sin lo minimo. En el deploy de
 * produccion de Vercel ademas exige lo que hace falta para cobrar y entregar:
 * mejor un build que falla que una tienda que no vende.
 */
const always = [
  { key: "DATABASE_URL", description: "Conexion a Postgres (Supabase: Connect > Transaction pooler)" },
  { key: "SESSION_SECRET", description: "Clave larga al azar para firmar sesiones y cotizaciones" },
  { key: "NEXT_PUBLIC_BASE_URL", description: "URL publica de la tienda, por ejemplo https://regalaria.com.ar" },
]

const production = [
  { key: "GIFT_CODE_SECRET", description: "Clave larga al azar para el QR del regalo" },
  { key: "CRON_SECRET", description: "Clave larga al azar para las tareas programadas de Vercel" },
  { key: "RESEND_API_KEY", description: "Clave de Resend para mandar mails" },
  { key: "RESEND_FROM", description: "Remitente de los mails, por ejemplo RegalarIA <hola@regalaria.com.ar>" },
  { key: "GOOGLE_MAPS_API_KEY", description: "Clave de Google Maps (Geocoding API) para ubicar direcciones" },
  { key: "SUPABASE_URL", description: "URL del proyecto de Supabase, para las fotos" },
  { key: "SUPABASE_SERVICE_ROLE_KEY", description: "Clave service_role de Supabase, para subir fotos" },
]

const isLocal = (url) => {
  try {
    const { hostname } = new URL(url)
    return hostname === "localhost" || hostname === "127.0.0.1" || hostname.endsWith(".localhost")
  } catch {
    return false
  }
}

// MODO_DEMO=true: la tienda y el panel andan para mostrarlos (fotos incluidas),
// pero todavia sin cobrar, mandar mails ni ubicar direcciones. Para vender, se borra.
const demoProduction = ["GIFT_CODE_SECRET", "CRON_SECRET", "SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"]

function problems() {
  const isProduction = process.env.VERCEL_ENV === "production"
  const demo = process.env.MODO_DEMO === "true"
  if (isProduction && demo) console.warn(c.yellow("MODO_DEMO activo: no se exigen Mercado Pago, Resend ni Google Maps."))
  const extra = demo ? production.filter((env) => demoProduction.includes(env.key)) : production
  const required = isProduction ? [...always, ...extra] : always
  const list = required.filter((env) => !process.env[env.key]).map((env) => `${c.bold(env.key)}: ${env.description}`)

  for (const key of ["SESSION_SECRET", "GIFT_CODE_SECRET", "CRON_SECRET"]) {
    const value = process.env[key]
    if (value && value.length < 32) list.push(`${c.bold(key)} tiene que tener 32 caracteres o mas.`)
  }
  // Se cobra con la cuenta que se vincula desde el panel o con un token fijo
  const linkable = process.env.MERCADOPAGO_CLIENT_ID && process.env.MERCADOPAGO_CLIENT_SECRET
  if (isProduction && !demo && !linkable && !process.env.MERCADOPAGO_ACCESS_TOKEN) {
    list.push(
      `${c.bold("MERCADOPAGO_CLIENT_ID")} y ${c.bold("MERCADOPAGO_CLIENT_SECRET")}: aplicacion de Mercado Pago (o MERCADOPAGO_ACCESS_TOKEN).`
    )
  }
  if (isProduction) {
    const base = process.env.NEXT_PUBLIC_BASE_URL
    if (base && !isLocal(base) && !base.startsWith("https://"))
      list.push(`${c.bold("NEXT_PUBLIC_BASE_URL")} tiene que usar https.`)
    if ((process.env.MERCADOPAGO_ACCESS_TOKEN ?? "").startsWith("TEST-")) {
      list.push(`${c.bold("MERCADOPAGO_ACCESS_TOKEN")} es de prueba: en produccion va el de produccion (APP_USR-...).`)
    }
  }
  return list
}

function checkEnvVariables() {
  const list = problems()
  if (!list.length) return

  console.error(c.red.bold("\nFalta configurar la tienda:\n"))
  list.forEach((p) => console.error(`  - ${p}`))
  console.error(c.yellow("\nCargalas en .env.local (desarrollo) o en Vercel > Settings > Environment Variables.\n"))
  process.exit(1)
}

module.exports = checkEnvVariables
