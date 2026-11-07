import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { MedusaContainer } from "@medusajs/framework/types"
import { Modules } from "@medusajs/framework/utils"
import { DELIVERY_MODULE } from "../../src/modules/delivery"
import DeliveryModuleService from "../../src/modules/delivery/service"

jest.setTimeout(180 * 1000)

const EMAIL = "admin@regalos.test"
const PASSWORD = "regalos-test"

type Api = {
  get: (url: string, config?: object) => Promise<{ status: number; data: any }>
  post: (url: string, body?: object, config?: object) => Promise<{ status: number; data: any }>
}

/** Usuario admin con sesion, como lo crea el equipo desde la consola. */
async function adminHeaders(api: Api, container: MedusaContainer) {
  const userModule = container.resolve(Modules.USER)
  const authModule = container.resolve(Modules.AUTH)
  const user = await userModule.createUsers({ email: EMAIL })
  await api.post("/auth/user/emailpass/register", { email: EMAIL, password: PASSWORD })
  const [providerIdentity] = await authModule.listProviderIdentities({ entity_id: EMAIL, provider: "emailpass" })
  await authModule.updateAuthIdentities({
    id: providerIdentity.auth_identity_id!,
    app_metadata: { user_id: user.id },
  })
  const { data } = await api.post("/auth/user/emailpass", { email: EMAIL, password: PASSWORD })
  return { headers: { authorization: `Bearer ${data.token}` } }
}

const mondayToSaturday = (opens_at: string, closes_at: string) =>
  [1, 2, 3, 4, 5, 6].map((weekday) => ({ weekday, opens_at, closes_at }))

const pointBody = (name: string, latitude: number, longitude: number) => ({
  name,
  address: { address_1: `Calle ${name} 123`, city: "CABA" },
  latitude,
  longitude,
  prep_capacity_per_window: 10,
  prep_time_minutes: 30,
  opening_hours: mondayToSaturday("09:00", "20:00"),
})

/** Proximo lunes en formato YYYY-MM-DD. */
function nextMonday(): string {
  const d = new Date()
  d.setUTCDate(d.getUTCDate() + ((8 - d.getUTCDay()) % 7 || 7))
  return d.toISOString().slice(0, 10)
}

async function errorOf(promise: Promise<unknown>) {
  try {
    await promise
  } catch (e: any) {
    return { status: e.response?.status, message: e.response?.data?.message as string }
  }
  throw new Error("Se esperaba un error")
}

medusaIntegrationTestRunner({
  inApp: true,
  env: {},
  testSuite: ({ api, getContainer }) => {
    let admin: { headers: Record<string, string> }

    beforeEach(async () => {
      const container = getContainer()
      admin = await adminHeaders(api, container)
      await container
        .resolve(Modules.FULFILLMENT)
        .createShippingProfiles({ name: "Default", type: "default" })
    })

    describe("puntos aliados", () => {
      it("da de alta un punto listo para despachar y lo edita", async () => {
        const created = await api.post("/admin/partner-points", pointBody("Punto Centro", -34.6037, -58.3816), admin)
        expect(created.status).toBe(201)
        const point = created.data.partner_point
        expect(point).toMatchObject({
          name: "Punto Centro",
          is_active: true,
          stock_location: { name: "Punto Centro", address: { address_1: "Calle Punto Centro 123" } },
        })
        expect(point.opening_hours).toHaveLength(6)

        // La stock location quedo con su opcion de envio propia
        const { data: options } = await api.get(
          `/admin/shipping-options?stock_location_id=${point.stock_location.id}`,
          admin
        )
        expect(options.shipping_options.map((o: { name: string }) => o.name)).toEqual([
          "Envío a domicilio (Punto Centro)",
        ])

        const updated = await api.post(
          `/admin/partner-points/${point.id}`,
          { name: "Punto Microcentro", is_active: false, opening_hours: [{ weekday: 0, opens_at: "10:00", closes_at: "14:00" }] },
          admin
        )
        expect(updated.data.partner_point).toMatchObject({
          name: "Punto Microcentro",
          is_active: false,
          stock_location: { name: "Punto Microcentro" },
          opening_hours: [{ weekday: 0, opens_at: "10:00", closes_at: "14:00" }],
        })

        const invalid = await errorOf(
          api.post(
            "/admin/partner-points",
            { ...pointBody("X", 0, 0), opening_hours: [{ weekday: 1, opens_at: "20:00", closes_at: "09:00" }] },
            admin
          )
        )
        expect(invalid.status).toBe(400)
      })
    })

    describe("stock por punto", () => {
      it("ingresa, transfiere, importa, avisa y sugiere reposicion", async () => {
        const centro = (await api.post("/admin/partner-points", pointBody("Punto Centro", -34.6037, -58.3816), admin)).data.partner_point
        const norte = (await api.post("/admin/partner-points", pointBody("Punto Norte", -34.5627, -58.4563), admin)).data.partner_point
        const C = centro.stock_location.id
        const N = norte.stock_location.id

        const { data: profiles } = await api.get("/admin/shipping-profiles", admin)
        await api.post(
          "/admin/products",
          {
            title: "Chocolate Premium",
            shipping_profile_id: profiles.shipping_profiles[0].id,
            options: [{ title: "Presentación", values: ["Única"] }],
            variants: [
              {
                title: "Chocolate Premium",
                sku: "CHOCO-PREMIUM",
                manage_inventory: true,
                options: { "Presentación": "Única" },
                prices: [{ currency_code: "ars", amount: 4500 }],
              },
            ],
          },
          admin
        )
        const overview = (await api.get("/admin/stock", admin)).data
        const choco = overview.items.find((i: { sku: string }) => i.sku === "CHOCO-PREMIUM")
        expect(overview.locations.map((l: { name: string }) => l.name)).toEqual(["Punto Centro", "Punto Norte"])

        await api.post(
          "/admin/stock/adjust",
          { location_id: C, kind: "entry", items: [{ inventory_item_id: choco.id, mode: "add", quantity: 10 }], note: "Remito 1" },
          admin
        )
        await api.post(
          "/admin/stock/thresholds",
          { inventory_item_id: choco.id, location_id: null, min_quantity: 4, target_quantity: 12 },
          admin
        )

        const transfer = await api.post(
          "/admin/stock/transfer",
          { from_location_id: C, to_location_id: N, items: [{ inventory_item_id: choco.id, quantity: 8 }] },
          admin
        )
        expect(transfer.data.movements.map((m: any) => [m.kind, m.quantity_delta, m.quantity_after])).toEqual([
          ["transfer_out", -8, 2],
          ["transfer_in", 8, 8],
        ])

        const tooMuch = await errorOf(
          api.post(
            "/admin/stock/transfer",
            { from_location_id: C, to_location_id: N, items: [{ inventory_item_id: choco.id, quantity: 5 }] },
            admin
          )
        )
        expect(tooMuch).toEqual({
          status: 400,
          message: "Chocolate Premium (CHOCO-PREMIUM): hay 2 disponibles en el origen y se quieren transferir 5.",
        })

        const imported = await api.post(
          "/admin/stock/import",
          { csv: "sku;punto;cantidad;modo\nCHOCO-PREMIUM;punto norte;5;fijar\n" },
          admin
        )
        expect(imported.data.rows).toBe(1)

        const badImport = await errorOf(
          api.post("/admin/stock/import", { csv: "sku;punto;cantidad\nNO-EXISTE;Punto Norte;1\n" }, admin)
        )
        expect(badImport.message).toBe('Línea 2: no existe un producto con sku "NO-EXISTE".')

        const after = (await api.get("/admin/stock", admin)).data.items.find((i: { sku: string }) => i.sku === "CHOCO-PREMIUM")
        expect(after.levels[C]).toMatchObject({ stocked: 2, available: 2, low: true })
        expect(after.levels[N]).toMatchObject({ stocked: 5, available: 5, low: false })

        const { data: replenishment } = await api.get("/admin/stock/replenishment", admin)
        expect(replenishment.lines).toEqual([
          expect.objectContaining({ location_name: "Punto Centro", available: 2, min_quantity: 4, suggested: 10 }),
        ])

        const { data: movements } = await api.get(`/admin/stock/movements?location_id=${N}`, admin)
        expect(movements.movements.map((m: any) => m.kind_label)).toEqual(["Importación", "Transferencia (entrada)"])

        const { data: notifications } = await api.get("/admin/notifications?channel=feed", admin)
        expect(notifications.notifications.map((n: any) => n.data.title)).toContain("Stock bajo en Punto Centro")
      })
    })

    describe("cotizacion de envios", () => {
      it("elige el punto con stock mas cercano y cotiza con la tarifa de la base", async () => {
        const container = getContainer()
        const delivery: DeliveryModuleService = container.resolve(DELIVERY_MODULE)
        await delivery.createDeliveryRates({
          name: "Tarifa test",
          currency_code: "ars",
          base_amount: 1500,
          per_km_amount: 400,
        })
        await delivery.createDeliveryWindows([{ label: "Tarde", starts_at: "14:00", ends_at: "17:00" }])

        const centro = (await api.post("/admin/partner-points", pointBody("Punto Centro", -34.6037, -58.3816), admin)).data.partner_point
        const norte = (await api.post("/admin/partner-points", pointBody("Punto Norte", -34.5627, -58.4563), admin)).data.partner_point
        const { data: profiles } = await api.get("/admin/shipping-profiles", admin)
        const { data: created } = await api.post(
          "/admin/products",
          {
            title: "Chocolate Premium",
            shipping_profile_id: profiles.shipping_profiles[0].id,
            options: [{ title: "Presentación", values: ["Única"] }],
            variants: [
              {
                title: "Chocolate Premium",
                sku: "CHOCO-PREMIUM",
                manage_inventory: true,
                options: { "Presentación": "Única" },
                prices: [{ currency_code: "ars", amount: 4500 }],
              },
            ],
          },
          admin
        )
        const variantId = created.product.variants[0].id
        const choco = (await api.get("/admin/stock", admin)).data.items[0]
        await api.post(
          "/admin/stock/import",
          {
            csv: `sku;punto;cantidad\nCHOCO-PREMIUM;Punto Centro;10\nCHOCO-PREMIUM;Punto Norte;5\n`,
          },
          admin
        )
        expect(choco.sku).toBe("CHOCO-PREMIUM")

        const [key] = await container.resolve(Modules.API_KEY).createApiKeys([
          { title: "Tienda test", type: "publishable", created_by: "test" },
        ])
        const store = { headers: { "x-publishable-api-key": key.token } }
        const request = (quantity: number) => ({
          items: [{ variant_id: variantId, quantity }],
          destination: { latitude: -34.5889, longitude: -58.4306 },
          date: nextMonday(),
          window: { starts_at: "14:00", ends_at: "17:00" },
        })

        // 3 unidades: alcanza Norte, que esta mas cerca de Palermo
        const three = (await api.post("/store/delivery/quote", request(3), store)).data.quote
        expect(three.allocation.assignments.map((a: any) => a.point_id)).toEqual([norte.stock_location.id])
        expect(three.quote.total).toBe(
          Math.ceil((1500 + Math.round(three.allocation.assignments[0].distance_km * 400 * 100) / 100) / 10) * 10
        )

        // 7 unidades: solo Centro tiene suficiente
        const seven = (await api.post("/store/delivery/quote", request(7), store)).data.quote
        expect(seven.allocation.assignments.map((a: any) => a.point_id)).toEqual([centro.stock_location.id])

        // 20 unidades: no hay stock en ningun punto
        const twenty = (await api.post("/store/delivery/quote", request(20), store)).data.quote
        expect(twenty.allocation).toMatchObject({ ok: false, reason: "no_stock" })
        expect(twenty.quote).toBeNull()
      })
    })
  },
})
