import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { MedusaContainer } from "@medusajs/framework/types"
import { Modules } from "@medusajs/framework/utils"
import {
  createApiKeysWorkflow,
  createRegionsWorkflow,
  createSalesChannelsWorkflow,
  linkSalesChannelsToApiKeyWorkflow,
} from "@medusajs/medusa/core-flows"

import { setGeocoderForTests } from "../../src/lib/geocode"
import { DELIVERY_MODULE } from "../../src/modules/delivery"

jest.setTimeout(180 * 1000)

const PASSWORD = "regalos-test"

async function adminHeaders(api: any, container: MedusaContainer) {
  const email = "admin@regalos.test"
  const user = await container.resolve(Modules.USER).createUsers({ email })
  await api.post("/auth/user/emailpass/register", { email, password: PASSWORD })
  const auth = container.resolve(Modules.AUTH)
  const [identity] = await auth.listProviderIdentities({ entity_id: email, provider: "emailpass" })
  await auth.updateAuthIdentities({ id: identity.auth_identity_id!, app_metadata: { user_id: user.id } })
  const { data } = await api.post("/auth/user/emailpass", { email, password: PASSWORD })
  return { headers: { authorization: `Bearer ${data.token}` } }
}

async function errorOf(promise: Promise<unknown>) {
  try {
    await promise
  } catch (e: any) {
    return { status: e.response?.status, message: e.response?.data?.message as string, data: e.response?.data }
  }
  throw new Error("Se esperaba un error")
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

// Palermo: Norte queda a ~2 km, Centro a ~5 km
setGeocoderForTests(async (address) =>
  address.address_1?.includes("Esquina")
    ? { latitude: -34.58, longitude: -58.42, formatted_address: "CABA", precise: false }
    : { latitude: -34.5889, longitude: -58.4306, formatted_address: `${address.address_1}, CABA`, precise: true }
)

const always = [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({ weekday, opens_at: "00:00", closes_at: "23:59" }))

medusaIntegrationTestRunner({
  inApp: true,
  env: {},
  testSuite: ({ api, getContainer }) => {
    it("el motor elige el punto, la reserva queda ahi y el precio se recotiza antes de pagar", async () => {
      const container = getContainer()
      const admin = await adminHeaders(api, container)

      const storeModule = container.resolve(Modules.STORE)
      const [store] = await storeModule.listStores()
      const {
        result: [channel],
      } = await createSalesChannelsWorkflow(container).run({ input: { salesChannelsData: [{ name: "Web" }] } })
      await storeModule.updateStores(store.id, {
        supported_currencies: [{ currency_code: "ars", is_default: true }],
        default_sales_channel_id: channel.id,
      })
      const {
        result: [region],
      } = await createRegionsWorkflow(container).run({
        input: { regions: [{ name: "Argentina", currency_code: "ars", countries: ["ar"], payment_providers: ["pp_system_default"] }] },
      })
      const {
        result: [key],
      } = await createApiKeysWorkflow(container).run({ input: { api_keys: [{ title: "Web", type: "publishable", created_by: "t" }] } })
      await linkSalesChannelsToApiKeyWorkflow(container).run({ input: { id: key.id, add: [channel.id] } })
      const shop = { headers: { "x-publishable-api-key": key.token } }

      const { data: registered } = await api.post("/auth/customer/emailpass/register", { email: "leo@mail.com", password: PASSWORD })
      await api.post("/store/customers", { email: "leo@mail.com", first_name: "Leo" }, { headers: { ...shop.headers, authorization: `Bearer ${registered.token}` } })
      const { data: logged } = await api.post("/auth/customer/emailpass", { email: "leo@mail.com", password: PASSWORD })
      const buyer = { headers: { ...shop.headers, authorization: `Bearer ${logged.token}` } }

      await container.resolve(Modules.FULFILLMENT).createShippingProfiles({ name: "Default", type: "default" })
      const profileId = (await api.get("/admin/shipping-profiles", admin)).data.shipping_profiles[0].id

      // Centro se crea primero: es donde Medusa reservaria por su cuenta
      const centro = (
        await api.post(
          "/admin/partner-points",
          { name: "Punto Centro", address: { address_1: "Av. Corrientes 1200", city: "CABA" }, latitude: -34.6037, longitude: -58.3816, opening_hours: always },
          admin
        )
      ).data.partner_point
      const norte = (
        await api.post(
          "/admin/partner-points",
          { name: "Punto Norte", address: { address_1: "Av. Cabildo 1500", city: "CABA" }, latitude: -34.5705, longitude: -58.4462, opening_hours: always },
          admin
        )
      ).data.partner_point

      const delivery: any = container.resolve(DELIVERY_MODULE)
      const rate = await delivery.createDeliveryRates({ name: "CABA", currency_code: "ars", base_amount: 1500, per_km_amount: 400, is_active: true })
      await delivery.createDeliveryWindows([{ label: "Todo el día", starts_at: "00:00", ends_at: "23:59" }])

      const { data: created } = await api.post(
        "/admin/products",
        {
          title: "Vino",
          shipping_profile_id: profileId,
          status: "published",
          sales_channels: [{ id: channel.id }],
          options: [{ title: "Presentación", values: ["Única"] }],
          variants: [{ title: "Vino", sku: "VINO", manage_inventory: true, options: { "Presentación": "Única" }, prices: [{ currency_code: "ars", amount: 15000 }] }],
        },
        admin
      )
      await api.post("/admin/stock/import", { csv: "sku;punto;cantidad\nVINO;Punto Centro;5\nVINO;Punto Norte;5\n" }, admin)

      const { data: cartData } = await api.post("/store/carts", { region_id: region.id, email: "leo@mail.com" }, buyer)
      const cartId = cartData.cart.id
      await api.post(`/store/carts/${cartId}/line-items`, { variant_id: created.product.variants[0].id, quantity: 2 }, buyer)

      // Sin direccion no hay envio; con una direccion aproximada, tampoco
      expect((await errorOf(api.post(`/store/carts/${cartId}/delivery`, {}, buyer))).message).toBe(
        "Cargá la dirección de entrega para calcular el envío."
      )
      const address = (street: string) => ({ first_name: "Leo", last_name: "Gómez", address_1: street, city: "Buenos Aires", country_code: "ar", postal_code: "1425" })
      await api.post(`/store/carts/${cartId}`, { shipping_address: address("Esquina sin número") }, buyer)
      expect((await errorOf(api.post(`/store/carts/${cartId}/delivery`, {}, buyer))).data.code).toBe("address_imprecise")

      await api.post(`/store/carts/${cartId}`, { shipping_address: address("Thames 1800") }, buyer)
      const first = (await api.post(`/store/carts/${cartId}/delivery`, {}, buyer)).data.delivery
      expect(first.distance_km).toBeLessThan(4)

      // Sube la tarifa: al iniciar el pago se recotiza y se avisa el precio nuevo
      await delivery.updateDeliveryRates({ id: rate.id, base_amount: 2500 })
      const { data: collection } = await api.post("/store/payment-collections", { cart_id: cartId }, buyer)
      const sessions = `/store/payment-collections/${collection.payment_collection.id}/payment-sessions`
      const changed = await errorOf(api.post(sessions, { provider_id: "pp_system_default" }, buyer))
      expect(changed.status).toBe(409)
      expect(changed.message).toMatch(/^El costo del envío cambió a \$\s?\d/)
      const { data: repriced } = await api.get(`/store/carts/${cartId}?fields=*shipping_methods`, buyer)
      expect(repriced.cart.shipping_methods[0].amount).toBe(first.amount + 1000)

      // Con el precio ya visto, el pago sigue
      await api.post(sessions, { provider_id: "pp_system_default" }, buyer)
      const completed = await api.post(`/store/carts/${cartId}/complete`, {}, buyer)
      expect(completed.data.type).toBe("order")

      // La ficha sale de Norte y el stock queda reservado en Norte
      let ficha: any
      for (let i = 0; i < 20 && !ficha; i++) {
        await wait(500)
        ficha = (await api.get("/admin/deliveries", admin)).data.deliveries[0]
      }
      expect(ficha.pickup_name).toBe("Punto Norte")
      const inventory = container.resolve(Modules.INVENTORY)
      let reservations: any[] = []
      for (let i = 0; i < 20; i++) {
        reservations = await inventory.listReservationItems({ line_item_id: completed.data.order.items.map((i: any) => i.id) })
        if (reservations.length && reservations.every((r) => r.location_id === norte.stock_location.id)) break
        await wait(300)
      }
      expect(reservations.map((r) => [r.location_id, Number(r.quantity)])).toEqual([[norte.stock_location.id, 2]])
      const levels = await inventory.listInventoryLevels({ location_id: [norte.stock_location.id, centro.stock_location.id] })
      const reserved = Object.fromEntries(levels.map((l) => [l.location_id, Number(l.reserved_quantity)]))
      expect(reserved).toEqual({ [norte.stock_location.id]: 2, [centro.stock_location.id]: 0 })
    })
  },
})
