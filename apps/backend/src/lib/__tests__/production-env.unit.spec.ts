import { assertProductionEnv, isProductionServer, productionEnvProblems } from "../production-env"

const strong = "k".repeat(40)

const complete = {
  NODE_ENV: "production",
  DATABASE_URL: "postgres://u:p@db/regalos",
  REDIS_URL: "redis://cache:6379",
  JWT_SECRET: strong,
  COOKIE_SECRET: strong,
  GIFT_CODE_SECRET: strong,
  STOREFRONT_URL: "https://tienda.regalaria.com.ar",
  BACKEND_URL: "https://api.regalaria.com.ar",
  MERCADOPAGO_ACCESS_TOKEN: "APP_USR-123",
  MERCADOPAGO_WEBHOOK_SECRET: "whsec",
  S3_BUCKET: "fotos",
  S3_FILE_URL: "https://fotos.regalaria.com.ar",
  S3_ACCESS_KEY_ID: "id",
  S3_SECRET_ACCESS_KEY: "key",
  GOOGLE_MAPS_API_KEY: "AIza",
  RESEND_API_KEY: "re_123",
  RESEND_FROM: "RegalarIA <hola@regalaria.com.ar>",
  SEED_SAMPLE_DATA: "false",
}

describe("productionEnvProblems", () => {
  it("acepta un entorno completo", () => {
    expect(productionEnvProblems(complete)).toEqual([])
  })

  it("rechaza claves de ejemplo o cortas", () => {
    const problems = productionEnvProblems({ ...complete, JWT_SECRET: "supersecret", COOKIE_SECRET: "corta" })
    expect(problems).toHaveLength(2)
    expect(problems[0]).toContain("JWT_SECRET")
    expect(problems[1]).toContain("COOKIE_SECRET")
  })

  it("exige los emails y que no se carguen datos de muestra", () => {
    const { RESEND_API_KEY: _key, SEED_SAMPLE_DATA: _seed, ...env } = complete
    const problems = productionEnvProblems(env)
    expect(problems).toHaveLength(2)
    expect(problems[0]).toContain("RESEND_API_KEY")
    expect(problems[1]).toContain("SEED_SAMPLE_DATA")
  })

  it("exige que las fotos se sirvan por https", () => {
    expect(productionEnvProblems({ ...complete, S3_FILE_URL: "http://fotos.regalaria.com.ar" })).toEqual([
      "S3_FILE_URL tiene que usar https.",
    ])
  })

  it("exige la clave propia de los codigos de regalo", () => {
    const { GIFT_CODE_SECRET: _omit, ...env } = complete
    expect(productionEnvProblems(env)).toEqual(["Falta GIFT_CODE_SECRET."])
  })

  it("exige Mercado Pago real con la clave del webhook", () => {
    expect(productionEnvProblems({ ...complete, MERCADOPAGO_ACCESS_TOKEN: "TEST-123" })[0]).toContain("de prueba")
    const { MERCADOPAGO_WEBHOOK_SECRET: _omit, ...env } = complete
    expect(productionEnvProblems(env)).toEqual(["Falta MERCADOPAGO_WEBHOOK_SECRET."])
  })

  it("exige la tienda con https, Redis y el bucket de fotos", () => {
    const problems = productionEnvProblems({
      ...complete,
      STOREFRONT_URL: "http://tienda.com",
      REDIS_URL: "",
      S3_BUCKET: undefined,
      GOOGLE_MAPS_API_KEY: "",
    })
    expect(problems).toEqual([
      "Falta REDIS_URL.",
      "STOREFRONT_URL tiene que usar https.",
      "Falta GOOGLE_MAPS_API_KEY.",
      "Falta S3_BUCKET.",
    ])
  })

  it("con IA exige la clave compartida con la tienda", () => {
    expect(productionEnvProblems({ ...complete, DEEPSEEK_API_KEY: "sk" })).toEqual(["Falta STOREFRONT_SHARED_SECRET."])
    expect(productionEnvProblems({ ...complete, DEEPSEEK_API_KEY: "sk", STOREFRONT_SHARED_SECRET: strong })).toEqual([])
  })

  it("acepta la URL publica de Render como BACKEND_URL", () => {
    const { BACKEND_URL: _omit, ...env } = complete
    expect(productionEnvProblems({ ...env, RENDER_EXTERNAL_URL: "https://api.onrender.com" })).toEqual([])
  })
})

describe("assertProductionEnv", () => {
  it("solo controla el servidor de produccion, no el build ni las migraciones", () => {
    expect(isProductionServer({ NODE_ENV: "production" }, ["node", "medusa", "start"])).toBe(true)
    expect(isProductionServer({ NODE_ENV: "production" }, ["node", "medusa", "build"])).toBe(false)
    expect(isProductionServer({ NODE_ENV: "development" }, ["node", "medusa", "start"])).toBe(false)
    expect(() => assertProductionEnv({ NODE_ENV: "production" }, ["node", "medusa", "db:migrate"])).not.toThrow()
  })

  it("corta el arranque con la lista de lo que falta", () => {
    expect(() => assertProductionEnv({ NODE_ENV: "production" }, ["node", "medusa", "start"])).toThrow(
      /Falta DATABASE_URL/
    )
    expect(() => assertProductionEnv(complete, ["node", "medusa", "start"])).not.toThrow()
  })
})
