import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { Modules } from "@medusajs/framework/utils"
import { createApiKeysWorkflow } from "@medusajs/medusa/core-flows"

import { dueReminders } from "../../src/jobs/gift-reminders"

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

      // El recordatorio busca solo las fechas cercanas y llega al email de Ana
      const collect = async (today: string) => {
        const out: any[] = []
        for await (const batch of dueReminders(getContainer(), today)) out.push(...batch)
        return out
      }
      expect(await collect("2026-10-13")).toMatchObject([
        { email: "ana@mail.com", recipient_name: "Mamá", days_until: 7, date_text: "20 de octubre" },
      ])
      expect(await collect("2026-10-01")).toEqual([])

      // Otro cliente no ve ni borra lo de Ana
      const { data: other } = await register("beto@mail.com")
      await api.post("/store/customers", { email: "beto@mail.com" }, { headers: { ...shop.headers, authorization: `Bearer ${other.token}` } })
      const beto = { headers: { ...shop.headers, authorization: `Bearer ${await login("beto@mail.com")}` } }
      expect((await api.get("/store/customers/me/recipients", beto)).data.recipients).toHaveLength(0)
      const denied = await api.delete(`/store/customers/me/recipients/${list[0].id}`, beto).catch((e: any) => e.response)
      expect(denied.status).toBe(404)

      // Otro cliente tampoco la edita
      const notMine = await api
        .post(`/store/customers/me/recipients/${list[0].id}`, { name: "Robada" }, beto)
        .catch((e: any) => e.response)
      expect(notMine.status).toBe(404)

      // Ana la edita: cambia la fecha que tenia y agrega otra
      const firstDate = list[0].important_dates[0]
      const edited = await api.post(
        `/store/customers/me/recipients/${list[0].id}`,
        {
          name: "Mamá Rosa",
          dates: [
            { id: firstDate.id, kind: "birthday", label: "Cumpleaños", month: 10, day: 21, remind_days_before: 14 },
            { kind: "anniversary", label: "Aniversario", month: 3, day: 5 },
          ],
        },
        ana
      )
      expect(edited.data.recipient.name).toBe("Mamá Rosa")
      const dates = edited.data.recipient.important_dates
        .map((d: any) => [d.id === firstDate.id, d.month, d.day, d.remind_days_before])
        .sort((a: any[], b: any[]) => a[1] - b[1])
      expect(dates).toEqual([
        [false, 3, 5, 7],
        [true, 10, 21, 14],
      ])

      // Quitar una fecha: queda solo la que se manda
      const kept = await api.post(
        `/store/customers/me/recipients/${list[0].id}`,
        { dates: [{ id: firstDate.id, kind: "birthday", label: "Cumpleaños", month: 10, day: 21 }] },
        ana
      )
      expect(kept.data.recipient.important_dates.map((d: any) => d.id)).toEqual([firstDate.id])

      // Dias que no existen
      const impossible = await api
        .post(`/store/customers/me/recipients/${list[0].id}`, { dates: [{ kind: "other", label: "X", month: 2, day: 30 }] }, ana)
        .catch((e: any) => e.response)
      expect(impossible.status).toBe(400)

      await api.delete(`/store/customers/me/recipients/${list[0].id}`, ana)
      expect((await api.get("/store/customers/me/recipients", ana)).data.recipients).toHaveLength(0)

      const invalid = await api.post("/store/customers/me/recipients", { name: "" }, ana).catch((e: any) => e.response)
      expect(invalid.status).toBe(400)
      expect(container.resolve(Modules.CUSTOMER)).toBeDefined()
    })
  },
})
