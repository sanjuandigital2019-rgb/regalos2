import { afterEach, describe, expect, it, vi } from "vitest"

import { getGeocoder } from "../geocode"
import { georefGeocoder } from "../georef"

type Row = { street: string; number: number | null; lat: number | null; lon: number | null }

const row = ({ street, number, lat, lon }: Row) => ({
  nomenclatura: `${street} ${number ?? ""}, Comuna 1`,
  altura: { valor: number },
  calle: { nombre: street },
  ubicacion: { lat, lon },
})

/** Georef de mentira: anota los pedidos y contesta segun los parametros. */
function georef(answer: (params: URLSearchParams) => Row[], status = 200) {
  const calls: URLSearchParams[] = []
  const fetchImpl = (async (url: URL) => {
    calls.push(url.searchParams)
    return { ok: status === 200, status, json: async () => ({ direcciones: answer(url.searchParams).map(row) }) }
  }) as unknown as typeof fetch
  return { calls, geocode: georefGeocoder(fetchImpl) }
}

const corrientes: Row = { street: "AV CORRIENTES", number: 1000, lat: -34.6036, lon: -58.3809 }

describe("georefGeocoder", () => {
  it("ubica una direccion de CABA sin importar como la escriban", async () => {
    for (const place of [
      { city: "CABA" },
      { city: "Buenos Aires" },
      { city: "Capital Federal", province: "Buenos Aires" },
      { city: "Palermo", province: "C.A.B.A." },
      { city: "San Nicolás", postal_code: "C1043AAZ" },
    ]) {
      const { calls, geocode } = georef(() => [corrientes])
      const result = await geocode({ address_1: "Av. Corrientes 1000 piso 3, depto B", ...place })
      expect(result).toMatchObject({ latitude: -34.6036, longitude: -58.3809, precise: true })
      expect(calls).toHaveLength(1)
      expect(calls[0].get("provincia")).toBe("02")
      expect(calls[0].get("direccion")).toBe("Av. Corrientes 1000")
    }
  })

  it("en la provincia de Buenos Aires busca por partido y despues por localidad", async () => {
    const { calls, geocode } = georef((p) => (p.get("localidad") ? [corrientes] : []))
    expect(await geocode({ address_1: "Maipú 1200", city: "Olivos", province: "Buenos Aires" })).not.toBeNull()
    expect(calls.map((c) => [c.get("provincia"), c.get("departamento"), c.get("localidad")])).toEqual([
      ["06", "Olivos", null],
      ["06", null, "Olivos"],
    ])
  })

  it("prefiere la calle que se llama igual y no adivina entre lugares alejados", async () => {
    const alvear: Row = { street: "AV ALVEAR", number: 1891, lat: -34.5877, lon: -58.3891 }
    const marcelo: Row = { street: "MARCELO T DE ALVEAR", number: 1891, lat: -34.5972, lon: -58.3946 }
    const both = georef(() => [marcelo, alvear]).geocode
    expect(await both({ address_1: "Alvear 1891", city: "CABA" })).toMatchObject({ latitude: -34.5877, precise: true })
    expect((await both({ address_1: "T. de Alvear 1891", city: "CABA" }))?.precise).toBe(false)
  })

  it("sin altura es imprecisa; sin ubicacion o sin resultados no existe", async () => {
    const at = (rows: Row[]) => georef(() => rows).geocode({ address_1: "Corrientes", city: "CABA" })
    expect((await at([{ ...corrientes, number: null }]))?.precise).toBe(false)
    expect(await at([{ ...corrientes, lat: null, lon: null }])).toBeNull()
    expect(await at([])).toBeNull()
  })

  it("si el servicio falla avisa que se pruebe de nuevo", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {})
    await expect(georef(() => [], 503).geocode({ address_1: "Corrientes 1000", city: "CABA" })).rejects.toThrow(
      "Probá de nuevo"
    )
  })
})

describe("getGeocoder", () => {
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it("si Google rechaza la clave, sigue con Georef", async () => {
    vi.stubEnv("GOOGLE_MAPS_API_KEY", "clave")
    vi.spyOn(console, "warn").mockImplementation(() => {})
    vi.stubGlobal("fetch", async (url: URL) => ({
      ok: true,
      status: 200,
      json: async () =>
        url.hostname === "maps.googleapis.com"
          ? { status: "REQUEST_DENIED", results: [] }
          : { direcciones: [row(corrientes)] },
    }))
    expect(await getGeocoder()({ address_1: "Av. Corrientes 1000", city: "CABA" })).toMatchObject({ precise: true })
  })
})
