import { guardianMayAccess, roleOf } from "../admin-roles"

describe("roleOf", () => {
  it("sin rol es administrador", () => {
    expect(roleOf(null)).toBe("admin")
    expect(roleOf({})).toBe("admin")
    expect(roleOf({ role: "otra-cosa" })).toBe("admin")
  })

  it("reconoce al Guardian", () => {
    expect(roleOf({ role: "guardian" })).toBe("guardian")
  })
})

describe("guardianMayAccess", () => {
  it("deja trabajar con las entregas", () => {
    expect(guardianMayAccess("GET", "/admin/deliveries")).toBe(true)
    expect(guardianMayAccess("GET", "/admin/deliveries?status=active&q=ana")).toBe(true)
    expect(guardianMayAccess("GET", "/admin/deliveries/dlv_1")).toBe(true)
    expect(guardianMayAccess("GET", "/admin/deliveries/dlv_1/gift-qr")).toBe(true)
    expect(guardianMayAccess("POST", "/admin/deliveries/dlv_1")).toBe(true)
    expect(guardianMayAccess("POST", "/admin/deliveries/dlv_1/status")).toBe(true)
  })

  it("deja cargar el panel y la campana", () => {
    expect(guardianMayAccess("GET", "/admin/users/me")).toBe(true)
    expect(guardianMayAccess("GET", "/admin/stores")).toBe(true)
    expect(guardianMayAccess("GET", "/admin/notifications")).toBe(true)
    expect(guardianMayAccess("HEAD", "/admin/users/me")).toBe(true)
  })

  it("no deja ver clientes, pedidos, productos ni stock", () => {
    expect(guardianMayAccess("GET", "/admin/customers")).toBe(false)
    expect(guardianMayAccess("GET", "/admin/orders")).toBe(false)
    expect(guardianMayAccess("GET", "/admin/products")).toBe(false)
    expect(guardianMayAccess("GET", "/admin/stock")).toBe(false)
    expect(guardianMayAccess("POST", "/admin/stock/adjust")).toBe(false)
    expect(guardianMayAccess("GET", "/admin/partner-points")).toBe(false)
  })

  it("no deja cambiar usuarios, roles ni configuracion", () => {
    expect(guardianMayAccess("POST", "/admin/users/user_1")).toBe(false)
    expect(guardianMayAccess("POST", "/admin/users/me")).toBe(false)
    expect(guardianMayAccess("GET", "/admin/team")).toBe(false)
    expect(guardianMayAccess("POST", "/admin/team/user_1")).toBe(false)
    expect(guardianMayAccess("POST", "/admin/stores/store_1")).toBe(false)
    expect(guardianMayAccess("DELETE", "/admin/deliveries/dlv_1")).toBe(false)
    expect(guardianMayAccess("POST", "/admin/invites")).toBe(false)
  })

  it("no se confunde con rutas parecidas", () => {
    expect(guardianMayAccess("GET", "/admin/deliveries-export")).toBe(false)
    expect(guardianMayAccess("GET", "/admin/deliveries/dlv_1/otra")).toBe(false)
    expect(guardianMayAccess("GET", "/admin/users/me/otra")).toBe(false)
  })
})
