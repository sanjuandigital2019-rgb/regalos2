import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { MedusaContainer } from "@medusajs/framework/types"
import { Modules } from "@medusajs/framework/utils"
import {
  createApiKeysWorkflow,
  createRegionsWorkflow,
  createSalesChannelsWorkflow,
  linkSalesChannelsToApiKeyWorkflow,
} from "@medusajs/medusa/core-flows"

jest.setTimeout(180 * 1000)

const EMAIL = "guardian@regalos.test"
const PASSWORD = "regalos-test"

async function adminHeaders(api: any, container: MedusaContainer) {
  const user = await container.resolve(Modules.USER).createUsers({ email: EMAIL })
  await api.post("/auth/user/emailpass/register", { email: EMAIL, password: PASSWORD })
  const auth = container.resolve(Modules.AUTH)
  const [identity] = await auth.listProviderIdentities({ entity_id: EMAIL, provider: "emailpass" })
  await auth.updateAuthIdentities({ id: identity.auth_identity_id!, app_metadata: { user_id: user.id } })
  const { data } = await api.post("/auth/user/emailpass", { email: EMAIL, password: PASSWORD })
  return { headers: { authorization: `Bearer ${data.token}` } }
}

async function errorOf(promise: Promise<unknown>) {
  try {
    await promise
  } catch (e: any) {
    return { status: e.response?.status, message: e.response?.data?.message as string }
  }
  throw new Error("Se esperaba un error")
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

medusaIntegrationTestRunner({
  inApp: true,
  env: {},
  testSuite: ({ api, getContainer }) => {
    it("un pedido genera su ficha y el Guardian la lleva hasta entregado", async () => {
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

      // Para pagar hace falta una cuenta (REQUIRE_ACCOUNT_TO_BUY): compra un cliente registrado
      const { data: registered } = await api.post("/auth/customer/emailpass/register", { email: "ana@mail.com", password: PASSWORD })
      await api.post(
        "/store/customers",
        { email: "ana@mail.com", first_name: "Ana" },
        { headers: { ...shop.headers, authorization: `Bearer ${registered.token}` } }
      )
      const { data: logged } = await api.post("/auth/customer/emailpass", { email: "ana@mail.com", password: PASSWORD })
      const buyer = { headers: { ...shop.headers, authorization: `Bearer ${logged.token}` } }
      await container.resolve(Modules.FULFILLMENT).createShippingProfiles({ name: "Default", type: "default" })
      const profileId = (await api.get("/admin/shipping-profiles", admin)).data.shipping_profiles[0].id

      await api.post(
        "/admin/partner-points",
        {
          name: "Punto Centro",
          address: { address_1: "Av. Corrientes 1200", city: "CABA" },
          latitude: -34.6037,
          longitude: -58.3816,
          opening_hours: [1, 2, 3, 4, 5, 6].map((weekday) => ({ weekday, opens_at: "09:00", closes_at: "20:00" })),
        },
        admin
      )
      const { data: created } = await api.post(
        "/admin/products",
        {
          title: "Vela",
          shipping_profile_id: profileId,
          status: "published",
          sales_channels: [{ id: channel.id }],
          options: [{ title: "Presentación", values: ["Única"] }],
          variants: [
            { title: "Vela", sku: "VELA", manage_inventory: true, options: { "Presentación": "Única" }, prices: [{ currency_code: "ars", amount: 12000 }] },
          ],
        },
        admin
      )
      await api.post("/admin/stock/import", { csv: "sku;punto;cantidad\nVELA;Punto Centro;5\n" }, admin)

      // Compra de un invitado, con instrucciones para el Guardian
      const { data: cartData } = await api.post("/store/carts", { region_id: region.id, email: "ana@mail.com" }, buyer)
      const cartId = cartData.cart.id
      await api.post(`/store/carts/${cartId}/line-items`, { variant_id: created.product.variants[0].id, quantity: 1 }, buyer)
      await api.post(
        `/store/carts/${cartId}`,
        {
          shipping_address: { first_name: "Ana", last_name: "Pérez", address_1: "Av. Santa Fe 3200", city: "Buenos Aires", country_code: "ar", postal_code: "1425", phone: "1155555555" },
          metadata: { delivery_instructions: "Portero eléctrico 4B" },
        },
        buyer
      )
      // El servidor no acepta fechas pasadas ni franjas que no existen
      const past = await errorOf(api.post(`/store/carts/${cartId}`, { metadata: { delivery_date: "2020-01-01" } }, buyer))
      expect(past).toEqual({ status: 400, message: "La fecha de entrega ya pasó. Elegí otro día." })
      const invented = await errorOf(
        api.post(`/store/carts/${cartId}`, { metadata: { delivery_window: { starts_at: "03:00", ends_at: "04:00" } } }, buyer)
      )
      expect(invented.status).toBe(400)
      const { data: options } = await api.get(`/store/shipping-options?cart_id=${cartId}`, buyer)
      await api.post(`/store/carts/${cartId}/shipping-methods`, { option_id: options.shipping_options[0].id }, buyer)
      const { data: collection } = await api.post("/store/payment-collections", { cart_id: cartId }, buyer)
      // En produccion el pago de prueba no existe: no se puede elegir
      const nodeEnv = process.env.NODE_ENV
      process.env.NODE_ENV = "production"
      try {
        const blocked = await errorOf(
          api.post(`/store/payment-collections/${collection.payment_collection.id}/payment-sessions`, { provider_id: "pp_system_default" }, buyer)
        )
        expect(blocked.status).toBe(400)
      } finally {
        process.env.NODE_ENV = nodeEnv
      }
      await api.post(`/store/payment-collections/${collection.payment_collection.id}/payment-sessions`, { provider_id: "pp_system_default" }, buyer)
      // Y si la sesion ya existia, tampoco se completa la compra
      process.env.NODE_ENV = "production"
      try {
        expect((await errorOf(api.post(`/store/carts/${cartId}/complete`, {}, buyer))).status).toBe(400)
      } finally {
        process.env.NODE_ENV = nodeEnv
      }
      const completed = await api.post(`/store/carts/${cartId}/complete`, {}, buyer)
      expect(completed.data.type).toBe("order")

      // El pedido genera la ficha por su cuenta
      let delivery: any
      for (let i = 0; i < 20 && !delivery; i++) {
        await wait(500)
        delivery = (await api.get("/admin/deliveries", admin)).data.deliveries[0]
      }
      expect(delivery).toMatchObject({
        status: "received",
        status_label: "Pedido recibido",
        pickup_name: "Punto Centro",
        pickup_address: "Av. Corrientes 1200, CABA",
        recipient_name: "Ana Pérez",
        special_instructions: "Portero eléctrico 4B",
        items: { lines: [expect.objectContaining({ title: "Vela", quantity: 1 })] },
      })
      expect((await api.get("/admin/notifications?channel=feed", admin)).data.notifications.map((n: any) => n.data.title)).toContain(
        `Pedido nuevo #${delivery.order_display_id} para preparar`
      )

      // Busqueda en la base (por nombre o numero de pedido) y conteos por estado
      const byName = (await api.get("/admin/deliveries?q=p%C3%A9rez", admin)).data
      expect(byName.deliveries).toHaveLength(1)
      expect(byName.counts).toMatchObject({ received: 1, delivered: 0 })
      expect((await api.get(`/admin/deliveries?q=%23${delivery.order_display_id}`, admin)).data.deliveries).toHaveLength(1)
      expect((await api.get("/admin/deliveries?q=nadie", admin)).data.deliveries).toHaveLength(0)
      expect((await api.get("/admin/deliveries?q=100%25", admin)).data.deliveries).toHaveLength(0)

      const id = delivery.id
      const move = (status: string, extra: object = {}) => api.post(`/admin/deliveries/${id}/status`, { status, ...extra }, admin)

      // Reglas: no se saltea ningun paso
      expect((await errorOf(move("delivered"))).message).toBe('No se puede pasar de "Pedido recibido" a "Entregado".')
      expect((await move("preparing")).data.delivery.status).toBe("preparing")

      // Un problema pide motivo, avisa y vuelve al paso en que estaba
      expect((await errorOf(move("problem"))).status).toBe(400)
      const problem = (await move("problem", { problem_reason: "Se rompió la vela" })).data.delivery
      expect(problem).toMatchObject({ status: "problem", problem_reason: "Se rompió la vela", previous_status: "preparing" })
      expect((await api.get("/admin/notifications?channel=feed", admin)).data.notifications.map((n: any) => n.data.title)).toContain(
        `Problema en el pedido #${delivery.order_display_id}`
      )
      expect((await errorOf(move("shipped", { carrier_name: "Andreani" }))).status).toBe(400)
      expect((await move("preparing")).data.delivery).toMatchObject({ status: "preparing", problem_reason: null })

      await move("ready_for_pickup")
      expect((await errorOf(move("shipped"))).message).toMatch(/mensajería/)
      const shipped = (
        await move("shipped", { carrier_name: "Andreani", tracking_url: "https://andreani.com/seguimiento/123", actual_cost: 4200 })
      ).data.delivery
      expect(shipped).toMatchObject({ status: "shipped", carrier_name: "Andreani", tracking_url: "https://andreani.com/seguimiento/123" })
      expect(Number(shipped.actual_cost)).toBe(4200)
      expect(shipped.guardian_user_id).toBeTruthy()

      const done = (await move("delivered")).data.delivery
      expect(done.status).toBe("delivered")
      expect(done.events.map((e: any) => e.to_status).sort()).toEqual(
        ["delivered", "preparing", "preparing", "problem", "ready_for_pickup", "received", "shipped"].sort()
      )

      // Las activas ya no la muestran; las cerradas si
      expect((await api.get("/admin/deliveries", admin)).data.deliveries).toHaveLength(0)
      expect((await api.get("/admin/deliveries?status=closed", admin)).data.deliveries).toHaveLength(1)
    })
  },
})
