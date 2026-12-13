import { addressHash, addressLine, googleGeocoder } from "../geocode"

const address = { address_1: "Av. Santa Fe 3200", city: "Buenos Aires", postal_code: "1425", country_code: "ar" }

const reply = (body: object, ok = true) =>
  (async () => ({ ok, status: ok ? 200 : 500, json: async () => body })) as unknown as typeof fetch

describe("addressHash", () => {
  it("no cambia por mayusculas ni espacios, si por la calle", () => {
    expect(addressHash(address)).toBe(addressHash({ ...address, address_1: "  av. santa fe   3200 " }))
    expect(addressHash(address)).not.toBe(addressHash({ ...address, address_1: "Av. Santa Fe 3300" }))
  })
})

describe("googleGeocoder", () => {
  it("arma el pedido solo para Argentina y lee la ubicacion", async () => {
    let called = ""
    const fetchImpl = (async (url: URL) => {
      called = url.toString()
      return {
        ok: true,
        json: async () => ({
          status: "OK",
          results: [
            {
              formatted_address: "Av. Santa Fe 3200, C1425 CABA",
              geometry: { location: { lat: -34.588, lng: -58.41 }, location_type: "ROOFTOP" },
              types: ["street_address"],
            },
          ],
        }),
      }
    }) as unknown as typeof fetch
    const result = await googleGeocoder("clave", fetchImpl)(address)
    expect(result).toEqual({
      latitude: -34.588,
      longitude: -58.41,
      formatted_address: "Av. Santa Fe 3200, C1425 CABA",
      precise: true,
    })
    expect(called).toContain("components=country%3AAR")
    expect(addressLine(address)).toBe("Av. Santa Fe 3200, Buenos Aires, 1425, Argentina")
  })

  it("marca como imprecisa una ubicacion aproximada", async () => {
    const result = await googleGeocoder(
      "clave",
      reply({
        status: "OK",
        results: [
          {
            formatted_address: "CABA",
            geometry: { location: { lat: 1, lng: 2 }, location_type: "APPROXIMATE" },
            types: [],
          },
        ],
      })
    )(address)
    expect(result?.precise).toBe(false)
  })

  it("sin resultados devuelve null; una clave mala es un error", async () => {
    expect(await googleGeocoder("clave", reply({ status: "ZERO_RESULTS", results: [] }))(address)).toBeNull()
    await expect(googleGeocoder("mala", reply({ status: "REQUEST_DENIED", results: [] }))(address)).rejects.toThrow(
      "REQUEST_DENIED"
    )
  })
})
