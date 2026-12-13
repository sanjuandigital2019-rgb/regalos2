import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { MedusaContainer } from "@medusajs/framework/types"
import { Modules } from "@medusajs/framework/utils"

jest.setTimeout(180 * 1000)

const PASSWORD = "regalos-test"

/** Crea un usuario del panel con ese rol y devuelve sus encabezados con sesion. */
async function panelUser(api: any, container: MedusaContainer, email: string, role?: "guardian") {
  const user = await container
    .resolve(Modules.USER)
    .createUsers({ email, ...(role ? { metadata: { role } } : {}) })
  await api.post("/auth/user/emailpass/register", { email, password: PASSWORD })
  const auth = container.resolve(Modules.AUTH)
  const [identity] = await auth.listProviderIdentities({ entity_id: email, provider: "emailpass" })
  await auth.updateAuthIdentities({ id: identity.auth_identity_id!, app_metadata: { user_id: user.id } })
  const { data } = await api.post("/auth/user/emailpass", { email, password: PASSWORD })
  return { id: user.id, headers: { headers: { authorization: `Bearer ${data.token}` } } }
}

async function statusOf(promise: Promise<{ status: number }>) {
  try {
    return (await promise).status
  } catch (e: any) {
    return e.response?.status as number
  }
}

medusaIntegrationTestRunner({
  inApp: true,
  env: {},
  testSuite: ({ api, getContainer }) => {
    it("el Guardian solo usa Entregas y el administrador maneja los roles", async () => {
      const container = getContainer()
      const admin = await panelUser(api, container, "admin@regalos.test")
      const guardian = await panelUser(api, container, "guardian@regalos.test", "guardian")

      // El Guardian carga el panel y trabaja con las entregas
      expect(await statusOf(api.get("/admin/users/me", guardian.headers))).toBe(200)
      expect(await statusOf(api.get("/admin/deliveries", guardian.headers))).toBe(200)
      expect(await statusOf(api.get("/admin/notifications", guardian.headers))).toBe(200)

      // No ve clientes, pedidos, productos, stock ni el equipo
      for (const path of ["/admin/customers", "/admin/orders", "/admin/products", "/admin/stock", "/admin/team"]) {
        expect([path, await statusOf(api.get(path, guardian.headers))]).toEqual([path, 403])
      }
      // No se puede dar permisos a si mismo
      expect(
        await statusOf(api.post(`/admin/users/${guardian.id}`, { metadata: { role: "admin" } }, guardian.headers))
      ).toBe(403)
      expect(await statusOf(api.post(`/admin/team/${guardian.id}`, { role: "admin" }, guardian.headers))).toBe(403)

      // El administrador ve todo y ve el equipo con sus roles
      expect(await statusOf(api.get("/admin/orders", admin.headers))).toBe(200)
      const team = (await api.get("/admin/team", admin.headers)).data.users
      expect(team.map((u: any) => [u.email, u.role])).toEqual([
        ["admin@regalos.test", "admin"],
        ["guardian@regalos.test", "guardian"],
      ])

      // No puede quitarse el rol a si mismo
      expect(await statusOf(api.post(`/admin/team/${admin.id}`, { role: "guardian" }, admin.headers))).toBe(400)

      // Promueve al Guardian y desde ahi el nuevo administrador ve todo
      const promoted = await api.post(`/admin/team/${guardian.id}`, { role: "admin" }, admin.headers)
      expect(promoted.data.user).toMatchObject({ role: "admin", role_label: "Administrador" })
      expect(await statusOf(api.get("/admin/orders", guardian.headers))).toBe(200)

      // Y lo vuelve a Guardian: pierde el acceso al instante, sin cerrar sesion
      await api.post(`/admin/team/${guardian.id}`, { role: "guardian" }, admin.headers)
      expect(await statusOf(api.get("/admin/orders", guardian.headers))).toBe(403)
    })
  },
})
