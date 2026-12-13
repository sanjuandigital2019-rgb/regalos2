const c = require("ansi-colors")

/**
 * La tienda no arranca ni se construye sin su backend: no hay catalogo de
 * muestra ni modo demo. Mejor un build que falla que una tienda que no vende.
 */
const requiredEnvs = [
  {
    key: "NEXT_PUBLIC_MEDUSA_BACKEND_URL",
    description: "URL del backend de Medusa, por ejemplo https://api.regalaria.com.ar",
  },
  {
    key: "NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY",
    description: "Clave publicable (pk_...) del canal de venta, desde el panel: Configuracion > Claves publicables",
  },
  {
    key: "NEXT_PUBLIC_BASE_URL",
    description: "URL publica de la tienda, por ejemplo https://regalaria.com.ar",
  },
]

const isLocal = (url) => {
  try {
    const { hostname } = new URL(url)
    return hostname === "localhost" || hostname === "127.0.0.1" || hostname.endsWith(".localhost")
  } catch {
    return false
  }
}

function problems() {
  const list = requiredEnvs
    .filter((env) => !process.env[env.key])
    .map((env) => `${c.bold(env.key)}: ${env.description}`)

  // En produccion las URLs publicas van con https (salvo un build local o de CI contra localhost)
  if (process.env.NODE_ENV === "production") {
    for (const key of ["NEXT_PUBLIC_MEDUSA_BACKEND_URL", "NEXT_PUBLIC_BASE_URL"]) {
      const value = process.env[key]
      if (!value || isLocal(value)) continue
      try {
        if (new URL(value).protocol !== "https:") list.push(`${c.bold(key)} tiene que usar https.`)
      } catch {
        list.push(`${c.bold(key)} no es una URL valida.`)
      }
    }
  }
  return list
}

function checkEnvVariables() {
  const list = problems()
  if (!list.length) return

  console.error(c.red.bold("\nFalta configurar la tienda:\n"))
  list.forEach((p) => console.error(`  - ${p}`))
  console.error(c.yellow("\nCargalas en .env.local (desarrollo) o en las variables del hosting.\n"))
  process.exit(1)
}

module.exports = checkEnvVariables
