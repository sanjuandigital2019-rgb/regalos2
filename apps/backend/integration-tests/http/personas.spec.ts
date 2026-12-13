import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { Modules } from "@medusajs/framework/utils"
import { createApiKeysWorkflow } from "@medusajs/medusa/core-flows"

jest.setTimeout(180 * 1000)

medusaIntegrationTestRunner({
  inApp: true,
  env: {},
  testSuite: ({ api, getContainer }) => {
    it("un cliente guarda personas con fechas, las lista y las borra", async () => {
      const container = getContainer()
      const {
        result: [key],
      } = await createApiKeysWorkflow(container).run({
        input: { api_keys: [{ title: "Tienda", type: "publishable", created_by: "" }] },
      })
      const shop = { headers: { "x-publishable-api-key": key.token } }

      const register = (email: string) => api.post("/auth/customer/emailpass/register", { email, password: "regalos-test" })
      const login = async (email: string) => {
        const { data } = await api.post("/auth/customer/emailpass", { email, password: "regalos-test" })
        return data.token as string
      }
      const { data: registered } = await register("ana@mail.com")
      await api.post(
        "/store/customers",
        { email: "ana@mail.com", first_name: "Ana" },
        { headers: { ...shop.headers, authorization: `Bearer ${registered.token}` } }
      )
      const ana = { headers: { ...shop.headers, authorization: `Bearer ${await login("ana@mail.com")}` } }

      const sin = await api.get("/store/customers/me/recipients", shop).catch((e: any) => e.response)
      expect(sin.status).toBe(401)

      const created = await api.post(
        "/store/customers/me/recipients",
        {
          name: "Mamá",
          relationship: "madre",
          age_range: "41-59",
          interests: ["cafe", "plantas"],
          dates: [{ kind: "birthday", label: "Cumpleaños", month: 10, day: 20, remind_days_before: 7 }],
        },
        ana
      )
      expect(created.status).toBe(201)

      const list = (await api.get("/store/customers/me/recipients", ana)).data.recipients
      expect(list).toHaveLength(1)
      expect(list[0]).toMatchObject({ name: "Mamá", interests: ["cafe", "plantas"] })
      expect(list[0].important_dates[0]).toMatchObject({ label: "Cumpleaños", month: 10, day: 20, remind_days_before: 7 })

      // Otro cliente no ve ni borra lo de Ana
      const { data: other } = await register("beto@mail.com")
      await api.post("/store/customers", { email: "beto@mail.com" }, { headers: { ...shop.headers, authorization: `Bearer ${other.token}` } })
      const beto = { headers: { ...shop.headers, authorization: `Bearer ${await login("beto@mail.com")}` } }
      expect((await api.get("/store/customers/me/recipients", beto)).data.recipients).toHaveLength(0)
      const denied = await api.delete(`/store/customers/me/recipients/${list[0].id}`, beto).catch((e: any) => e.response)
      expect(denied.status).toBe(404)

      await api.delete(`/store/customers/me/recipients/${list[0].id}`, ana)
      expect((await api.get("/store/customers/me/recipients", ana)).data.recipients).toHaveLength(0)

      const invalid = await api.post("/store/customers/me/recipients", { name: "" }, ana).catch((e: any) => e.response)
      expect(invalid.status).toBe(400)
      expect(container.resolve(Modules.CUSTOMER)).toBeDefined()
    })
  },
})
