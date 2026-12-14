/**
 * Roles del panel. Un administrador ve y hace todo; un Guardian solo trabaja con
 * las entregas. El rol se guarda en user.metadata.role; sin rol es administrador,
 * asi el primer usuario (creado por consola) y los existentes no pierden acceso.
 *
 * Para el Guardian rige "todo prohibido salvo lo permitido": una ruta nueva del
 * panel queda cerrada para el hasta que se agregue aca a proposito.
 */

export const ADMIN_ROLES = ["admin", "guardian"] as const
export type AdminRole = (typeof ADMIN_ROLES)[number]

export const ROLE_LABELS: Record<AdminRole, string> = {
  admin: "Administrador",
  guardian: "Guardián",
}

export function roleOf(metadata: Record<string, unknown> | null | undefined): AdminRole {
  return metadata?.role === "guardian" ? "guardian" : "admin"
}

type Rule = { methods: string[]; pattern: RegExp }

const id = "[^/]+"

/** Lo que el Guardian puede usar: sus entregas y lo minimo para que cargue el panel. */
const GUARDIAN_RULES: Rule[] = [
  // Entregas: lista, ficha, QR del regalo, tomar/soltar, datos de mensajeria y estados
  { methods: ["GET"], pattern: new RegExp(`^/admin/deliveries(/${id}(/gift-qr)?)?$`) },
  { methods: ["POST"], pattern: new RegExp(`^/admin/deliveries/${id}(/status)?$`) },
  // Arranque del panel: quien soy, la tienda, opciones, idiomas y vistas
  { methods: ["GET"], pattern: /^\/admin\/users\/me$/ },
  { methods: ["GET"], pattern: new RegExp(`^/admin/stores(/${id})?$`) },
  { methods: ["GET"], pattern: /^\/admin\/feature-flags$/ },
  { methods: ["GET"], pattern: /^\/admin\/locales$/ },
  { methods: ["GET"], pattern: new RegExp(`^/admin/(views|layouts)(/.*)?$`) },
  // Campana de avisos (pedidos nuevos, problemas)
  { methods: ["GET"], pattern: new RegExp(`^/admin/notifications(/${id})?$`) },
]

/** true si un Guardian puede usar ese metodo y esa ruta (sin query string). */
export function guardianMayAccess(method: string, path: string): boolean {
  const clean = path.split("?")[0].replace(/\/+$/, "") || "/"
  const verb = method.toUpperCase() === "HEAD" ? "GET" : method.toUpperCase()
  return GUARDIAN_RULES.some((rule) => rule.methods.includes(verb) && rule.pattern.test(clean))
}

export const GUARDIAN_DENIED_MESSAGE = "Tu usuario de Guardián solo puede usar Entregas."
