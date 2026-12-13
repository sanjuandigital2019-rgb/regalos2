import { MedusaError } from "@medusajs/framework/utils"

/**
 * Variables que el backend necesita para arrancar en produccion. Si falta algo
 * o tiene un valor de ejemplo, el servidor no arranca: es mejor un deploy que
 * falla a una tienda que cobra mal, pierde fotos o firma con claves conocidas.
 */

type Env = Record<string, string | undefined>

const WEAK_SECRETS = new Set([
  "supersecret",
  "secret",
  "cambiar-en-produccion",
  "test-secret",
  "ci-secret",
])

/** Largo minimo de las claves que firman sesiones, cookies y codigos de regalo. */
export const MIN_SECRET_LENGTH = 32

const present = (env: Env, key: string) => Boolean(env[key]?.trim())

function checkSecret(env: Env, key: string, problems: string[]) {
  const value = env[key]?.trim()
  if (!value) {
    problems.push(`Falta ${key}.`)
  } else if (WEAK_SECRETS.has(value.toLowerCase()) || value.length < MIN_SECRET_LENGTH) {
    problems.push(`${key} tiene que ser una clave al azar de al menos ${MIN_SECRET_LENGTH} caracteres.`)
  }
}

function checkUrl(env: Env, key: string, problems: string[]) {
  const value = env[key]?.trim()
  if (!value) {
    problems.push(`Falta ${key}.`)
    return
  }
  try {
    const url = new URL(value)
    if (url.protocol !== "https:") {
      problems.push(`${key} tiene que usar https.`)
    }
  } catch {
    problems.push(`${key} no es una URL valida.`)
  }
}

/** Devuelve la lista de problemas; vacia si el entorno sirve para produccion. */
export function productionEnvProblems(env: Env): string[] {
  const problems: string[] = []

  if (!present(env, "DATABASE_URL")) problems.push("Falta DATABASE_URL.")
  // Sin Redis, eventos, tareas programadas y bloqueos quedan en memoria y se pierden al reiniciar
  if (!present(env, "REDIS_URL")) problems.push("Falta REDIS_URL.")

  checkSecret(env, "JWT_SECRET", problems)
  checkSecret(env, "COOKIE_SECRET", problems)
  checkSecret(env, "GIFT_CODE_SECRET", problems)

  checkUrl(env, "STOREFRONT_URL", problems)
  if (!present(env, "BACKEND_URL") && !present(env, "RENDER_EXTERNAL_URL")) {
    problems.push("Falta BACKEND_URL.")
  }

  // Cobros reales: sin la clave del webhook no se puede verificar quien avisa un pago
  if (!present(env, "MERCADOPAGO_ACCESS_TOKEN")) {
    problems.push("Falta MERCADOPAGO_ACCESS_TOKEN: en produccion se cobra con Mercado Pago.")
  } else if (env.MERCADOPAGO_ACCESS_TOKEN!.trim().startsWith("TEST-")) {
    problems.push("MERCADOPAGO_ACCESS_TOKEN es de prueba (TEST-): en produccion va el de la cuenta real.")
  }
  if (!present(env, "MERCADOPAGO_WEBHOOK_SECRET")) {
    problems.push("Falta MERCADOPAGO_WEBHOOK_SECRET.")
  }

  // Con IA, la tienda tiene que firmar la IP de cada visitante: si no, todos comparten un solo limite
  if (present(env, "DEEPSEEK_API_KEY") || present(env, "ANTHROPIC_API_KEY")) {
    checkSecret(env, "STOREFRONT_SHARED_SECRET", problems)
  }

  // Sin Google Maps no se ubica la direccion y no se puede cotizar ningun envio
  if (!present(env, "GOOGLE_MAPS_API_KEY")) {
    problems.push("Falta GOOGLE_MAPS_API_KEY.")
  }

  // Emails: confirmacion de compra, aviso de entrega y recuperacion de clave
  if (!present(env, "RESEND_API_KEY")) problems.push("Falta RESEND_API_KEY: sin ella no salen los emails a los clientes.")
  if (!present(env, "RESEND_FROM")) problems.push("Falta RESEND_FROM (remitente del dominio verificado en Resend).")

  // El catalogo, los puntos y el stock de muestra no pueden aparecer en la tienda real
  if (env.SEED_SAMPLE_DATA?.trim() !== "false") {
    problems.push("SEED_SAMPLE_DATA tiene que ser false en produccion.")
  }

  // Fotos: el disco del servidor se borra en cada deploy
  for (const key of ["S3_BUCKET", "S3_ACCESS_KEY_ID", "S3_SECRET_ACCESS_KEY"]) {
    if (!present(env, key)) problems.push(`Falta ${key}.`)
  }
  // La tienda va por https: una foto servida por http el navegador no la muestra
  checkUrl(env, "S3_FILE_URL", problems)

  return problems
}

/** true cuando el proceso es el servidor de produccion (no un build, una migracion o un test). */
export function isProductionServer(env: Env, argv: string[]): boolean {
  return env.NODE_ENV === "production" && argv.includes("start")
}

/** Corta el arranque si el entorno de produccion esta incompleto. */
export function assertProductionEnv(env: Env, argv: string[]): void {
  if (!isProductionServer(env, argv)) {
    return
  }
  const problems = productionEnvProblems(env)
  if (problems.length) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      `El backend no arranca: la configuracion de produccion esta incompleta.\n- ${problems.join("\n- ")}`
    )
  }
}
