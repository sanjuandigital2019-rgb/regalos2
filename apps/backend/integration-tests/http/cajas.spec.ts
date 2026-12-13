import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { MedusaContainer } from "@medusajs/framework/types"
import { Modules } from "@medusajs/framework/utils"
import {
  createApiKeysWorkflow,
  createRegionsWorkflow,
  createSalesChannelsWorkflow,
  linkSalesChannelsToApiKeyWorkflow,
} from "@medusajs/medusa/core-flows"
import { GIFTING_MODULE } from "../../src/modules/gifting"
import GiftingModuleService from "../../src/modules/gifting/service"

jest.setTimeout(180 * 1000)

const EMAIL = "admin@regalos.test"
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

const days = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => ({ weekday: from + i, opens_at: "09:00", closes_at: "20:00" }))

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
    it("valida, precia y agrega al carrito una caja armada", async () => {
      const container = getContainer()
      const admin = await adminHeaders(api, container)

      // Tienda argentina con su canal de venta y clave publica
      const {
        result: [channel],
      } = await createSalesChannelsWorkflow(container).run({ input: { salesChannelsData: [{ name: "Web" }] } })
      // Medusa ya crea una tienda al iniciar: se la configura para Argentina
      const storeModule = container.resolve(Modules.STORE)
      const [existingStore] = await storeModule.listStores()
      await storeModule.updateStores(existingStore.id, {
        supported_currencies: [{ currency_code: "ars", is_default: true }],
        default_sales_channel_id: channel.id,
      })
      await createRegionsWorkflow(container).run({
        input: { regions: [{ name: "Argentina", currency_code: "ars", countries: ["ar"], payment_providers: ["pp_system_default"] }] },
      })
      const {
        result: [key],
      } = await createApiKeysWorkflow(container).run({
        input: { api_keys: [{ title: "Web", type: "publishable", created_by: "test" }] },
      })
      await linkSalesChannelsToApiKeyWorkflow(container).run({ input: { id: key.id, add: [channel.id] } })
      const store = { headers: { "x-publishable-api-key": key.token } }
      await container.resolve(Modules.FULFILLMENT).createShippingProfiles({ name: "Default", type: "default" })
      const { data: profiles } = await api.get("/admin/shipping-profiles", admin)
      const profileId = profiles.shipping_profiles[0].id

      await api.post(
        "/admin/partner-points",
        {
          name: "Punto Centro",
          address: { address_1: "Av. Corrientes 1200", city: "CABA" },
          latitude: -34.6037,
          longitude: -58.3816,
          opening_hours: days(1, 6),
        },
        admin
      )
      await api.post(
        "/admin/partner-points",
        {
          name: "Punto Norte",
          address: { address_1: "Av. Cabildo 1500", city: "CABA" },
          latitude: -34.5705,
          longitude: -58.4462,
          opening_hours: days(1, 6),
        },
        admin
      )

      const makeProduct = async (title: string, sku: string, price: number, gift_kind: string) => {
        const { data } = await api.post(
          "/admin/products",
          {
            title,
            shipping_profile_id: profileId,
            status: "published",
            sales_channels: [{ id: channel.id }],
            metadata: { gift_kind },
            options: [{ title: "Presentación", values: ["Única"] }],
            variants: [
              {
                title,
                sku,
                manage_inventory: true,
                options: { "Presentación": "Única" },
                prices: [{ currency_code: "ars", amount: price }],
              },
            ],
          },
          admin
        )
        return data.product.variants[0].id as string
      }
      const box = await makeProduct("Caja mediana", "CAJA-M", 2500, "box")
      const choco = await makeProduct("Chocolate Premium", "CHOCO", 4500, "product")
      const vela = await makeProduct("Vela", "VELA", 6000, "product")
      const globo = await makeProduct("Globo", "GLOBO", 1200, "extra")
      const tarjeta = await makeProduct("Tarjeta", "TARJETA", 800, "card")
      const remera = await api
        .post(
          "/admin/products",
          {
            title: "Sin tipo",
            shipping_profile_id: profileId,
            options: [{ title: "Presentación", values: ["Única"] }],
            variants: [{ title: "x", sku: "X", manage_inventory: false, options: { "Presentación": "Única" }, prices: [{ currency_code: "ars", amount: 1 }] }],
          },
          admin
        )
        .then((r: any) => r.data.product.variants[0].id as string)

      const gifting: GiftingModuleService = container.resolve(GIFTING_MODULE)
      const size = await gifting.createGiftBoxSizes({ code: "M", name: "Mediana", max_items: 3, max_extras: 2, max_message_length: 40 })
      await container.resolve("link").create({
        [GIFTING_MODULE]: { gift_box_size_id: size.id },
        [Modules.PRODUCT]: { product_variant_id: box },
      })
      await api.post(
        "/admin/stock/import",
        { csv: "sku;punto;cantidad\nCAJA-M;Punto Centro;5\nCHOCO;Punto Centro;5\nVELA;Punto Centro;1\nGLOBO;Punto Centro;5\nTARJETA;Punto Centro;5\nVELA;Punto Norte;1\nCAJA-M;Punto Norte;5\n" },
        admin
      )

      // Tamanos con precio de la caja
      const sizes = (await api.get("/store/gifting/box-sizes", store)).data.box_sizes
      expect(sizes).toEqual([expect.objectContaining({ code: "M", max_items: 3, box_price: 2500 })])

      // Precio: caja 2500 + 2 chocolates 9000 + vela 6000 + tarjeta 800 = 18300
      const lines = [
        { variant_id: choco, quantity: 2 },
        { variant_id: vela, quantity: 1 },
        { variant_id: tarjeta, quantity: 1 },
      ]
      const quote = (await api.post("/store/gifting/box/quote", { size_code: "M", lines, message: "Feliz cumple" }, store)).data.quote
      expect(quote).toMatchObject({ valid: true, totals: { total: 18300, items_count: 3 } })

      // Reglas: limite de productos, stock y mensaje
      const tooMany = (
        await api.post("/store/gifting/box/quote", { size_code: "M", lines: [{ variant_id: choco, quantity: 4 }] }, store)
      ).data.quote
      expect(tooMany.issues.map((i: any) => i.code)).toEqual(["too_many_items"])
      const noStock = (
        await api.post("/store/gifting/box/quote", { size_code: "M", lines: [{ variant_id: vela, quantity: 3 }] }, store)
      ).data.quote
      expect(noStock.issues.map((i: any) => i.code)).toEqual(["out_of_stock"])
      // Hay 2 velas sumando los puntos, pero una caja sale de un solo punto
      const split = (
        await api.post("/store/gifting/box/quote", { size_code: "M", lines: [{ variant_id: vela, quantity: 2 }] }, store)
      ).data.quote
      expect(split).toMatchObject({ valid: false, issues: [{ code: "split_stock" }] })
      const longMessage = (
        await api.post("/store/gifting/box/quote", { size_code: "M", lines: [...lines], message: "x".repeat(41) }, store)
      ).data.quote
      expect(longMessage.issues.map((i: any) => i.code)).toEqual(["message_too_long"])
      expect((await errorOf(api.post("/store/gifting/box/quote", { size_code: "M", lines: [{ variant_id: remera, quantity: 1 }] }, store))).message).toBe(
        '"Sin tipo" no se puede poner en una caja.'
      )

      // Al carrito: la caja y su contenido agrupados, con el mensaje en la tarjeta
      const { data: created } = await api.post("/store/carts", { region_id: (await api.get("/store/regions", store)).data.regions[0].id }, store)
      const added = await api.post(`/store/carts/${created.cart.id}/gift-box`, { size_code: "M", lines, message: "Feliz cumple", finish: "marfil" }, store)
      expect(added.status).toBe(201)
      const items = added.data.cart.items
      expect(new Set(items.map((i: any) => i.metadata.gift_box_id)).size).toBe(1)
      expect(items.map((i: any) => i.metadata.gift_box_role).sort()).toEqual(["box", "card", "product", "product"])
      expect(items.find((i: any) => i.metadata.gift_box_role === "card").metadata.gift_message).toBe("Feliz cumple")
      expect(added.data.cart.subtotal).toBe(18300)
      expect(items.find((i: any) => i.metadata.gift_box_role === "box").metadata.gift_box_finish).toBe("marfil")

      // No se puede agregar una caja que ya no cumple las reglas
      const rejected = await errorOf(
        api.post(`/store/carts/${created.cart.id}/gift-box`, { size_code: "M", lines: [{ variant_id: vela, quantity: 2 }] }, store)
      )
      expect(rejected).toEqual({
        status: 400,
        message: "Ningún local tiene todo lo de esta caja junto. Cambiá algún producto o bajá una cantidad.",
      })
      void globo

      // Experiencia: datos 3D en los productos y combos cargados desde el admin
      const { data: listed } = await api.get("/admin/products?fields=id,handle,metadata&limit=50", admin)
      const byHandle = (h: string) => listed.products.find((p: any) => p.handle === h)
      const xp = (shape: string, audience: string[]) => ({ short: "Corto", shape, color: "#4e023f", detail: "#fec203", size: 1, audience })
      await api.post(`/admin/products/${byHandle("chocolate-premium").id}`, { metadata: { gift_kind: "product", xp: xp("bar", ["mujer"]) } }, admin)
      await api.post(`/admin/products/${byHandle("vela").id}`, { metadata: { gift_kind: "product", xp: xp("candle", ["mujer"]) } }, admin)

      const combo = { code: "mujer-dulce", name: "Dulce", audience: "mujer", box_size_code: "M", items: ["chocolate-premium", "vela"] }
      const createdCombo = await api.post("/admin/combos", combo, admin).catch((e: any) => {
        throw new Error(JSON.stringify(e.response?.data))
      })
      expect(createdCombo.status).toBe(201)
      expect((await errorOf(api.post("/admin/combos", combo, admin))).status).toBe(422)
      expect((await errorOf(api.post("/admin/combos", { ...combo, code: "x", audience: "gatos" }, admin))).status).toBe(400)
      expect((await errorOf(api.post("/admin/combos", { ...combo, code: "y", items: ["globo"] }, admin))).status).toBe(400)
      expect((await errorOf(api.post("/admin/combos", { ...combo, code: "z", box_size_code: "XL" }, admin))).status).toBe(400)

      const experience = (await api.get("/store/gifting/experience", store)).data
      expect(experience.gifts.map((g: any) => g.handle).sort()).toEqual(["chocolate-premium", "vela"])
      expect(experience.gifts.find((g: any) => g.handle === "vela")).toMatchObject({ variant_id: vela, price: 6000, shape: "candle" })
      expect(experience.combos).toEqual([expect.objectContaining({ code: "mujer-dulce", items: ["chocolate-premium", "vela"] })])
      expect(experience.box_sizes).toEqual([expect.objectContaining({ code: "M", box_price: 2500, box_variant_id: box })])
      expect(experience.card).toMatchObject({ variant_id: tarjeta, price: 800 })

      // Un combo pausado no se ofrece
      const { data: combos } = await api.get("/admin/combos", admin)
      await api.post(`/admin/combos/${combos.combos[0].id}`, { is_active: false }, admin)
      expect((await api.get("/store/gifting/experience", store)).data.combos).toEqual([])

      // Ventas: sin pedidos completos todavia
      const { data: sales } = await api.get("/admin/sales?days=7", admin)
      expect(sales.report).toMatchObject({ days: 7, orders: 0, revenue: 0 })
      expect(sales.report.by_day).toHaveLength(7)
    })
  },
})
