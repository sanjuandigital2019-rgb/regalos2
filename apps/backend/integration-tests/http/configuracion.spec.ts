import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { MedusaContainer } from "@medusajs/framework/types"
import { Modules } from "@medusajs/framework/utils"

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
    return { status: e.response?.status as number, message: e.response?.data?.message as string }
  }
  throw new Error("Se esperaba un error")
}

medusaIntegrationTestRunner({
  inApp: true,
  env: {},
  testSuite: ({ api, getContainer }) => {
    it("tarifas, recargos, franjas y feriados se manejan desde el admin", async () => {
      const admin = await adminHeaders(api, getContainer())

      // La primera tarifa nace activa; la segunda no
      const first = (
        await api.post("/admin/delivery-settings/rates", { name: "CABA", base_amount: 1500, per_km_amount: 400 }, admin)
      ).data.rate
      const second = (
        await api.post("/admin/delivery-settings/rates", { name: "CABA 2027", base_amount: 1800, per_km_amount: 450 }, admin)
      ).data.rate
      expect([first.is_active, second.is_active]).toEqual([true, false])

      // La activa no se borra; al activar otra, la anterior se apaga
      expect((await errorOf(api.delete(`/admin/delivery-settings/rates/${first.id}`, admin))).status).toBe(400)
      await api.post(`/admin/delivery-settings/rates/${second.id}/activate`, {}, admin)
      await api.post(`/admin/delivery-settings/rates/${second.id}`, { base_amount: 2000 }, admin)
      await api.delete(`/admin/delivery-settings/rates/${first.id}`, admin)

      // Recargos de la tarifa
      const surcharge = (
        await api.post(`/admin/delivery-settings/rates/${second.id}/surcharges`, { label: "Domingo", weekday: 0, factor: 1.3 }, admin)
      ).data.surcharge
      await api.post(`/admin/delivery-settings/surcharges/${surcharge.id}`, { factor: 1.5 }, admin)
      expect(
        (await errorOf(api.post(`/admin/delivery-settings/rates/${second.id}/surcharges`, { label: "x", factor: 0.5 }, admin)))
          .status
      ).toBe(400)

      // Franjas: sin repetidas ni al reves
      const morning = (
        await api.post("/admin/delivery-settings/windows", { label: "Mañana", starts_at: "10:00", ends_at: "13:00" }, admin)
      ).data.window
      expect(
        (await errorOf(api.post("/admin/delivery-settings/windows", { label: "Otra", starts_at: "10:00", ends_at: "13:00" }, admin)))
          .status
      ).toBe(422)
      expect(
        (await errorOf(api.post(`/admin/delivery-settings/windows/${morning.id}`, { ends_at: "09:00" }, admin))).message
      ).toContain("terminar después")

      // Feriados: sin repetir el dia; se pueden borrar y volver a cargar
      const xmas = (
        await api.post("/admin/delivery-settings/holidays", { date: "2027-12-25", label: "Navidad" }, admin)
      ).data.holiday
      expect(
        (await errorOf(api.post("/admin/delivery-settings/holidays", { date: "2027-12-25", label: "Otra" }, admin))).status
      ).toBe(422)
      expect(
        (await errorOf(api.post("/admin/delivery-settings/holidays", { date: "2027-02-30", label: "No existe" }, admin))).status
      ).toBe(400)
      await api.delete(`/admin/delivery-settings/holidays/${xmas.id}`, admin)
      await api.post("/admin/delivery-settings/holidays", { date: "2027-12-25", label: "Navidad" }, admin)

      const { data } = await api.get("/admin/delivery-settings", admin)
      expect(data.rates.map((r: any) => [r.name, r.is_active, r.base_amount])).toEqual([["CABA 2027", true, 2000]])
      expect(data.rates[0].surcharges.map((s: any) => [s.label, s.factor])).toEqual([["Domingo", 1.5]])
      expect(data.windows.map((w: any) => w.label)).toEqual(["Mañana"])
      expect(data.holidays.map((h: any) => h.date)).toEqual(["2027-12-25"])
    })

    it("los tamaños de caja se unen a un producto de tipo caja", async () => {
      const admin = await adminHeaders(api, getContainer())
      const product = async (title: string, kind: string) =>
        (
          await api.post(
            "/admin/products",
            {
              title,
              metadata: { gift_kind: kind },
              options: [{ title: "Tamaño", values: ["Único"] }],
              variants: [{ title, options: { "Tamaño": "Único" }, prices: [{ currency_code: "ars", amount: 2000 }] }],
            },
            admin
          )
        ).data.product.variants[0].id
      const boxVariant = await product("Caja mediana", "box")
      const otherBox = await product("Caja mediana kraft", "box")
      const mug = await product("Taza", "product")

      expect(
        (await errorOf(api.post("/admin/box-sizes", { code: "M", name: "Mediana", max_items: 4, variant_id: mug }, admin)))
          .message
      ).toContain("tipo caja")

      const created = (
        await api.post("/admin/box-sizes", { code: "M", name: "Mediana", max_items: 4, variant_id: boxVariant }, admin)
      ).data.box_size
      expect(
        (await errorOf(api.post("/admin/box-sizes", { code: "M", name: "Otra", max_items: 2, variant_id: boxVariant }, admin)))
          .status
      ).toBe(422)

      await api.post(`/admin/box-sizes/${created.id}`, { max_items: 5, variant_id: otherBox }, admin)
      const { data } = await api.get("/admin/box-sizes", admin)
      expect(data.box_sizes.map((b: any) => [b.code, b.max_items, b.product_variant.id])).toEqual([["M", 5, otherBox]])

      await api.delete(`/admin/box-sizes/${created.id}`, admin)
      expect((await api.get("/admin/box-sizes", admin)).data.box_sizes).toEqual([])
    })
  },
})
