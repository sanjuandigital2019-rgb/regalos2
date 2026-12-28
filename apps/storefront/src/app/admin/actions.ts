"use server"

import { revalidatePath, revalidateTag } from "next/cache"
import { redirect } from "next/navigation"

import * as catalog from "@server/admin/catalog"
import { changeDeliveryStatus } from "@server/admin/deliveries"
import * as orders from "@server/admin/orders"
import * as settings from "@server/admin/settings"
import * as stock from "@server/admin/stock"
import { allowAdminAiCall } from "@server/ai/limits"
import { authenticateStaff, requestPasswordReset, resetPassword } from "@server/auth/accounts"
import { requireStaff, signIn, signOut, type StaffRole } from "@server/auth/current"
import { saveMpFlow } from "@server/auth/mp-flow"
import { baseUrl } from "@server/checkout/mercadopago"
import { mpCallbackUrl, mpLinkEnabled, startMpFlow, unlinkAccount } from "@server/checkout/mp-account"
import { db } from "@server/db"
import type { DeliveryStatus } from "@server/domain/delivery-status"
import { AppError } from "@server/errors"
import { clientIp } from "@server/http/client-ip"
import { errorMessage } from "@server/http/errors"
import { salesSummary, SALES_PERIODS } from "@server/lib/sales-report"
import { uploadProblem, UPLOAD_TYPES_LABEL } from "@server/lib/upload-guard"
import { storeProductImage } from "@server/storage"

export type ActionState = { ok?: string; error?: string; text?: string } | null

const ADMIN: StaffRole[] = ["admin"]
const EVERYONE: StaffRole[] = ["admin", "guardian"]

const str = (f: FormData, name: string) => String(f.get(name) ?? "").trim()
const int = (f: FormData, name: string) => {
  const v = str(f, name)
  return v === "" ? NaN : Number(v.replace(/\./g, "").replace(",", "."))
}
const num = (f: FormData, name: string) => {
  const v = str(f, name)
  return v === "" ? NaN : Number(v.replace(",", "."))
}
const optionalInt = (f: FormData, name: string) => (str(f, name) === "" ? null : int(f, name))
const bool = (f: FormData, name: string) => f.get(name) === "on" || f.get(name) === "true"

/** Corre una accion del panel con el rol pedido; devuelve el mensaje para mostrar. */
async function run(
  roles: StaffRole[],
  fn: (staff: Awaited<ReturnType<typeof requireStaff>>) => Promise<string | void>,
  opts: { catalog?: boolean } = {}
): Promise<ActionState> {
  try {
    const staff = await requireStaff(roles)
    const ok = (await fn(staff)) || "Listo."
    revalidatePath("/admin", "layout")
    if (opts.catalog) {
      revalidateTag("catalogo")
    }
    return { ok }
  } catch (e) {
    return { error: errorMessage(e, "No pudimos guardar. Probá de nuevo.") }
  }
}

// ---------------------------------------------------------------- ingreso

export async function staffLogin(_s: ActionState, f: FormData): Promise<ActionState> {
  let ok = false
  try {
    const staff = await authenticateStaff(db(), str(f, "email"), String(f.get("password") ?? ""), await clientIp())
    await signIn("staff", staff.id)
    ok = true
  } catch (e) {
    return { error: errorMessage(e, "No pudimos ingresar. Probá de nuevo.") }
  }
  if (ok) redirect("/admin")
  return null
}

export async function staffLogout() {
  await signOut("staff")
  redirect("/admin/ingresar")
}

export async function staffForgot(_s: ActionState, f: FormData): Promise<ActionState> {
  try {
    await requestPasswordReset(
      db(),
      "staff",
      str(f, "email"),
      await clientIp(),
      (token) => `${baseUrl()}/admin/nueva-clave?token=${encodeURIComponent(token)}`
    )
    return { ok: "Si el email es del equipo, te mandamos un link para elegir una contraseña nueva." }
  } catch (e) {
    return { error: errorMessage(e) }
  }
}

export async function staffReset(_s: ActionState, f: FormData): Promise<ActionState> {
  const password = String(f.get("password") ?? "")
  if (password !== String(f.get("confirm") ?? "")) return { error: "Las contraseñas no coinciden." }
  try {
    await resetPassword(db(), "staff", str(f, "token"), password)
    return { ok: "Listo. Ya podés ingresar con tu contraseña nueva." }
  } catch (e) {
    return { error: errorMessage(e) }
  }
}

// ---------------------------------------------------------------- entregas

export async function setDeliveryStatus(_s: ActionState, f: FormData): Promise<ActionState> {
  return run(EVERYONE, async (staff) => {
    await changeDeliveryStatus(
      db(),
      str(f, "id"),
      {
        to: str(f, "to") as DeliveryStatus,
        note: str(f, "note") || null,
        problemReason: str(f, "problem_reason") || null,
        carrierName: str(f, "carrier_name") || null,
        trackingUrl: str(f, "tracking_url") || undefined,
        actualCost: optionalInt(f, "actual_cost"),
      },
      staff.id
    )
    return "Estado actualizado."
  })
}

// ---------------------------------------------------------------- productos

function productInput(f: FormData): catalog.ProductInput {
  const xpShape = str(f, "xp_shape")
  const xpShort = str(f, "xp_short")
  const xpAudience = f.getAll("xp_audience").map(String)
  return {
    title: str(f, "title"),
    handle: str(f, "handle"),
    subtitle: str(f, "subtitle"),
    description: str(f, "description"),
    status: str(f, "status") === "published" ? "published" : "draft",
    giftKind: (str(f, "gift_kind") || "product") as catalog.ProductInput["giftKind"],
    tags: f.getAll("tags").map(String),
    categoryIds: f.getAll("category_ids").map(String),
    collectionId: str(f, "collection_id") || null,
    price: int(f, "price"),
    compareAtPrice: optionalInt(f, "compare_at_price"),
    sku: str(f, "sku"),
    manageInventory: bool(f, "manage_inventory"),
    // Con algo cargado se valida completo: asi avisa que falta en vez de guardar sin 3D
    xp: xpShape || xpShort || xpAudience.length
      ? {
          shape: xpShape as never,
          short: xpShort,
          color: str(f, "xp_color") || "#5B2333",
          detail: str(f, "xp_detail") || "#E9D8B4",
          size: str(f, "xp_size") === "2" ? 2 : 1,
          photo: bool(f, "xp_photo"),
          audience: xpAudience as never,
        }
      : null,
  }
}

export async function saveProduct(_s: ActionState, f: FormData): Promise<ActionState> {
  const id = str(f, "id") || null
  let created: string | null = null
  const result = await run(
    ADMIN,
    async () => {
      const saved = await catalog.saveProduct(db(), id, productInput(f))
      if (!id) created = saved
      return "Producto guardado."
    },
    { catalog: true }
  )
  if (created) redirect(`/admin/productos/${created}?nuevo=1`)
  return result
}

export async function deleteProduct(_s: ActionState, f: FormData): Promise<ActionState> {
  let deleted = false
  const result = await run(
    ADMIN,
    async () => {
      const outcome = await catalog.deleteProduct(db(), str(f, "id"))
      deleted = outcome === "deleted"
      return outcome === "drafted"
        ? "Ya se vendió, así que no se borra: quedó como borrador y no se ve en la tienda."
        : "Producto borrado."
    },
    { catalog: true }
  )
  if (deleted) redirect("/admin/productos")
  return result
}

export async function uploadProductPhoto(_s: ActionState, f: FormData): Promise<ActionState> {
  return run(
    ADMIN,
    async () => {
      const file = f.get("file")
      if (!(file instanceof File) || !file.size)
        throw new AppError(AppError.Types.INVALID_DATA, `Elegí una foto (${UPLOAD_TYPES_LABEL}).`)
      const buffer = Buffer.from(await file.arrayBuffer())
      const problem = uploadProblem({ originalname: file.name, mimetype: file.type, size: file.size, buffer })
      if (problem) throw new AppError(AppError.Types.INVALID_DATA, problem)
      const url = await storeProductImage(buffer, file.type.toLowerCase())
      await catalog.addProductImage(db(), str(f, "product_id"), url)
      return "Foto subida."
    },
    { catalog: true }
  )
}

export async function removeProductPhoto(_s: ActionState, f: FormData): Promise<ActionState> {
  return run(
    ADMIN,
    async () => catalog.removeProductImage(db(), str(f, "product_id"), str(f, "image_id")).then(() => "Foto quitada."),
    { catalog: true }
  )
}

export async function makeProductCover(_s: ActionState, f: FormData): Promise<ActionState> {
  return run(
    ADMIN,
    async () => catalog.makeCover(db(), str(f, "product_id"), str(f, "image_id")).then(() => "Portada cambiada."),
    { catalog: true }
  )
}

export async function saveCategory(_s: ActionState, f: FormData): Promise<ActionState> {
  return run(
    ADMIN,
    async () => {
      await catalog.saveCategory(db(), str(f, "id") || null, {
        name: str(f, "name"),
        description: str(f, "description"),
        sortOrder: Number.isInteger(int(f, "sort_order")) ? int(f, "sort_order") : 0,
        isActive: bool(f, "is_active"),
      })
      return "Categoría guardada."
    },
    { catalog: true }
  )
}

export async function deleteCategory(_s: ActionState, f: FormData): Promise<ActionState> {
  return run(ADMIN, async () => catalog.deleteCategory(db(), str(f, "id")).then(() => "Categoría borrada."), {
    catalog: true,
  })
}

export async function saveCollection(_s: ActionState, f: FormData): Promise<ActionState> {
  return run(
    ADMIN,
    async () =>
      catalog.saveCollection(db(), str(f, "id") || null, { title: str(f, "title") }).then(() => "Colección guardada."),
    { catalog: true }
  )
}

export async function deleteCollection(_s: ActionState, f: FormData): Promise<ActionState> {
  return run(ADMIN, async () => catalog.deleteCollection(db(), str(f, "id")).then(() => "Colección borrada."), {
    catalog: true,
  })
}

// ---------------------------------------------------------------- pedidos

export async function refundOrder(_s: ActionState, f: FormData): Promise<ActionState> {
  return run(ADMIN, async (staff) => {
    const full = await orders.refundOrder(db(), str(f, "id"), int(f, "amount"), staff.id)
    return full
      ? "Devolución hecha. El pedido quedó devuelto y se cancelaron sus entregas."
      : "Devolución parcial hecha."
  })
}

export async function cancelOrder(_s: ActionState, f: FormData): Promise<ActionState> {
  return run(ADMIN, async () => orders.cancelUnpaidOrder(db(), str(f, "id")).then(() => "Pedido cancelado."))
}

// ---------------------------------------------------------------- mercado pago

/** Manda al administrador a autorizar su cuenta; vuelve por /api/admin/mercadopago/callback. */
export async function linkMercadoPago(_s: ActionState, _f: FormData): Promise<ActionState> {
  let target: string
  try {
    const staff = await requireStaff(ADMIN)
    if (!mpLinkEnabled()) return { error: "Falta cargar la aplicación de Mercado Pago en el servidor." }
    const { url, flow } = startMpFlow(mpCallbackUrl(baseUrl()))
    await saveMpFlow(flow, staff.id)
    target = url
  } catch (e) {
    return { error: errorMessage(e, "No pudimos abrir Mercado Pago. Probá de nuevo.") }
  }
  redirect(target)
}

export async function unlinkMercadoPago(_s: ActionState, _f: FormData): Promise<ActionState> {
  return run(ADMIN, async () => unlinkAccount(db()).then(() => "Cuenta desvinculada."))
}

// ---------------------------------------------------------------- stock

const stockLines = (f: FormData) =>
  f
    .getAll("variant_id")
    .map((v, i) => ({ variantId: String(v), quantity: Number(String(f.getAll("quantity")[i] ?? "").trim() || NaN) }))
    .filter((l) => l.variantId && !Number.isNaN(l.quantity))

export async function adjustStock(_s: ActionState, f: FormData): Promise<ActionState> {
  return run(
    ADMIN,
    async (staff) => {
      const mode = str(f, "mode") === "set" ? "set" : "add"
      await stock.adjustStock(
        db(),
        {
          pointId: str(f, "point_id"),
          kind: str(f, "kind") === "entry" ? "entry" : "adjustment",
          note: str(f, "note") || null,
          items: stockLines(f).map((l) => ({ ...l, mode })),
        },
        staff.id
      )
      return "Stock actualizado."
    },
    { catalog: true }
  )
}

export async function transferStock(_s: ActionState, f: FormData): Promise<ActionState> {
  return run(
    ADMIN,
    async (staff) => {
      await stock.transferStock(
        db(),
        {
          fromPointId: str(f, "from_point_id"),
          toPointId: str(f, "to_point_id"),
          note: str(f, "note") || null,
          items: stockLines(f),
        },
        staff.id
      )
      return "Transferencia hecha."
    },
    { catalog: true }
  )
}

export async function importStock(_s: ActionState, f: FormData): Promise<ActionState> {
  return run(
    ADMIN,
    async (staff) => {
      const file = f.get("file")
      if (!(file instanceof File) || !file.size)
        throw new AppError(AppError.Types.INVALID_DATA, "Elegí la planilla CSV.")
      if (file.size > 1_000_000)
        throw new AppError(AppError.Types.INVALID_DATA, "La planilla es muy grande (máximo 1 MB).")
      const rows = await stock.importStockCsv(db(), await file.text(), staff.id)
      return `Planilla cargada: ${rows} ${rows === 1 ? "fila" : "filas"}.`
    },
    { catalog: true }
  )
}

export async function setThreshold(_s: ActionState, f: FormData): Promise<ActionState> {
  return run(ADMIN, async () => {
    await stock.setThreshold(db(), {
      variantId: str(f, "variant_id"),
      pointId: str(f, "point_id") || null,
      min: int(f, "min"),
      target: int(f, "target"),
    })
    return "Mínimo guardado."
  })
}

// ---------------------------------------------------------------- puntos

export async function savePoint(_s: ActionState, f: FormData): Promise<ActionState> {
  return run(ADMIN, async () => {
    const hours = [0, 1, 2, 3, 4, 5, 6].flatMap((d) =>
      bool(f, `day_${d}`) ? [{ weekday: d, opensAt: str(f, `opens_${d}`), closesAt: str(f, `closes_${d}`) }] : []
    )
    const lat = num(f, "latitude")
    const lng = num(f, "longitude")
    await settings.savePoint(db(), str(f, "id") || null, {
      name: str(f, "name"),
      address: str(f, "address"),
      city: str(f, "city") || "CABA",
      latitude: Number.isNaN(lat) ? null : lat,
      longitude: Number.isNaN(lng) ? null : lng,
      prepCapacityPerWindow: int(f, "prep_capacity_per_window"),
      prepTimeMinutes: int(f, "prep_time_minutes"),
      contactName: str(f, "contact_name"),
      contactPhone: str(f, "contact_phone"),
      notes: str(f, "notes"),
      isActive: bool(f, "is_active"),
      openingHours: hours,
    })
    return "Punto guardado."
  })
}

export async function deletePoint(_s: ActionState, f: FormData): Promise<ActionState> {
  return run(ADMIN, async () => {
    const outcome = await settings.deletePoint(db(), str(f, "id"))
    return outcome === "deactivated"
      ? "El punto tiene pedidos o stock: quedó desactivado en vez de borrado."
      : "Punto borrado."
  })
}

// ---------------------------------------------------------------- envios

export async function saveRate(_s: ActionState, f: FormData): Promise<ActionState> {
  return run(ADMIN, async () => {
    await settings.saveRate(db(), str(f, "id") || null, {
      name: str(f, "name"),
      baseAmount: int(f, "base_amount"),
      perKmAmount: int(f, "per_km_amount"),
      splitSurchargeAmount: int(f, "split_surcharge_amount"),
      maxDistanceKm: num(f, "max_distance_km"),
      roadFactor: num(f, "road_factor"),
      averageSpeedKmh: num(f, "average_speed_kmh"),
      demandThreshold: num(f, "demand_threshold"),
      demandFactor: num(f, "demand_factor"),
      roundTo: int(f, "round_to"),
    })
    return "Tarifa guardada."
  })
}

export async function activateRate(_s: ActionState, f: FormData): Promise<ActionState> {
  return run(ADMIN, async () => settings.activateRate(db(), str(f, "id")).then(() => "Esa tarifa quedó activa."))
}

export async function deleteRate(_s: ActionState, f: FormData): Promise<ActionState> {
  return run(ADMIN, async () => settings.deleteRate(db(), str(f, "id")).then(() => "Tarifa borrada."))
}

export async function saveSurcharge(_s: ActionState, f: FormData): Promise<ActionState> {
  return run(ADMIN, async () => {
    await settings.saveSurcharge(db(), str(f, "rate_id"), str(f, "id") || null, {
      label: str(f, "label"),
      weekday: optionalInt(f, "weekday"),
      holidaysOnly: bool(f, "holidays_only"),
      startsAt: str(f, "starts_at") || null,
      endsAt: str(f, "ends_at") || null,
      factor: num(f, "factor"),
    })
    return "Recargo guardado."
  })
}

export async function deleteSurcharge(_s: ActionState, f: FormData): Promise<ActionState> {
  return run(ADMIN, async () => settings.deleteSurcharge(db(), str(f, "id")).then(() => "Recargo borrado."))
}

export async function saveWindow(_s: ActionState, f: FormData): Promise<ActionState> {
  return run(ADMIN, async () => {
    await settings.saveWindow(db(), str(f, "id") || null, {
      label: str(f, "label"),
      startsAt: str(f, "starts_at"),
      endsAt: str(f, "ends_at"),
      sortOrder: Number.isInteger(int(f, "sort_order")) ? int(f, "sort_order") : 0,
      isActive: bool(f, "is_active"),
    })
    return "Franja guardada."
  })
}

export async function deleteWindow(_s: ActionState, f: FormData): Promise<ActionState> {
  return run(ADMIN, async () => settings.deleteWindow(db(), str(f, "id")).then(() => "Franja borrada."))
}

export async function saveHoliday(_s: ActionState, f: FormData): Promise<ActionState> {
  return run(ADMIN, async () =>
    settings.saveHoliday(db(), { date: str(f, "date"), label: str(f, "label") }).then(() => "Feriado guardado.")
  )
}

export async function deleteHoliday(_s: ActionState, f: FormData): Promise<ActionState> {
  return run(ADMIN, async () => settings.deleteHoliday(db(), str(f, "id")).then(() => "Feriado borrado."))
}

// ---------------------------------------------------------------- cajas y combos

export async function saveBox(_s: ActionState, f: FormData): Promise<ActionState> {
  return run(
    ADMIN,
    async () => {
      await settings.saveBox(db(), str(f, "id") || null, {
        code: str(f, "code"),
        name: str(f, "name"),
        description: str(f, "description"),
        maxItems: int(f, "max_items"),
        maxExtras: int(f, "max_extras"),
        maxMessageLength: int(f, "max_message_length"),
        sortOrder: Number.isInteger(int(f, "sort_order")) ? int(f, "sort_order") : 0,
        isActive: bool(f, "is_active"),
        variantId: str(f, "variant_id"),
      })
      return "Caja guardada."
    },
    { catalog: true }
  )
}

export async function deleteBox(_s: ActionState, f: FormData): Promise<ActionState> {
  return run(ADMIN, async () => settings.deleteBox(db(), str(f, "id")).then(() => "Caja borrada."), { catalog: true })
}

export async function saveCombo(_s: ActionState, f: FormData): Promise<ActionState> {
  return run(
    ADMIN,
    async () => {
      await settings.saveCombo(db(), str(f, "id") || null, {
        code: str(f, "code"),
        name: str(f, "name"),
        audience: str(f, "audience"),
        description: str(f, "description"),
        badge: str(f, "badge"),
        boxSizeCode: str(f, "box_size_code"),
        finish: str(f, "finish") || "ciruela",
        items: str(f, "items")
          .split(/[\n,]+/)
          .map((h) => h.trim())
          .filter(Boolean),
        sortOrder: Number.isInteger(int(f, "sort_order")) ? int(f, "sort_order") : 0,
        isActive: bool(f, "is_active"),
      })
      return "Combo guardado."
    },
    { catalog: true }
  )
}

export async function deleteCombo(_s: ActionState, f: FormData): Promise<ActionState> {
  return run(ADMIN, async () => settings.deleteCombo(db(), str(f, "id")).then(() => "Combo borrado."), {
    catalog: true,
  })
}

// ---------------------------------------------------------------- ventas

export async function summarizeSales(_s: ActionState, f: FormData): Promise<ActionState> {
  try {
    const staff = await requireStaff(ADMIN)
    if (!process.env.DEEPSEEK_API_KEY) return { error: "Falta configurar la IA (DEEPSEEK_API_KEY)." }
    if (!(await allowAdminAiCall(db(), staff.id)))
      return { error: "Llegaste al límite de resúmenes por ahora. Probá más tarde." }
    const days = Number(str(f, "days"))
    const report = await settings.salesReport(db(), (SALES_PERIODS as readonly number[]).includes(days) ? days : 30)
    if (!report.orders) return { text: "Todavía no hay ventas en este período para resumir." }
    const text = await salesSummary(report)
    return text ? { text } : { error: "La IA no pudo armar el resumen. Probá de nuevo." }
  } catch (e) {
    return { error: errorMessage(e, "No pudimos armar el resumen.") }
  }
}

// ---------------------------------------------------------------- equipo y campana

export async function inviteStaff(_s: ActionState, f: FormData): Promise<ActionState> {
  return run(ADMIN, async () => {
    await orders.inviteStaff(db(), {
      email: str(f, "email"),
      name: str(f, "name"),
      role: str(f, "role") === "admin" ? "admin" : "guardian",
      password: String(f.get("password") ?? ""),
    })
    return "Persona agregada. Pasale el email y la contraseña por un canal privado; puede cambiarla desde “Me olvidé la contraseña”."
  })
}

export async function updateStaff(_s: ActionState, f: FormData): Promise<ActionState> {
  return run(ADMIN, async (staff) => {
    const role = str(f, "role")
    const active = str(f, "is_active")
    await orders.updateStaff(db(), staff.id, str(f, "id"), {
      role: role === "admin" || role === "guardian" ? role : undefined,
      isActive: active === "" ? undefined : active === "true",
    })
    return "Cambios guardados."
  })
}

export async function readAllNotifications(): Promise<void> {
  const staff = await requireStaff(EVERYONE)
  await orders.markAllRead(db(), staff.role)
  revalidatePath("/admin", "layout")
}
