/**
 * Datos de ejemplo del panel administrador: 60 días de ventas armados con una semilla fija
 * (siempre dan lo mismo), más los pedidos reales que se hicieron en este navegador con la demo.
 * Con el sistema en línea, esto sale de los pedidos de Medusa.
 */

import { audienceById, COMBOS, comboPrice, giftByHandle, GIFTS } from "./catalog"
import { argentineDates, daysUntil, OrderRecord, Supplier } from "./local"

function rng(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
}

const FIRST = ["Lucía", "Martín", "Sofía", "Juan", "Valentina", "Mateo", "Camila", "Tomás", "Julieta", "Nicolás", "Agustina", "Facundo", "Florencia", "Santiago", "Milagros", "Lautaro", "Rocío", "Gonzalo", "Carla", "Diego", "Ana", "Pablo", "Belén", "Federico", "Paula", "Ezequiel", "Micaela", "Ramiro", "Victoria", "Joaquín"]
const LAST = ["Pérez", "Gómez", "Díaz", "Rodríguez", "Fernández", "López", "Martínez", "Sosa", "Romero", "Torres", "Quiroga", "Castro", "Ruiz", "Morales", "Ortiz"]
const ZONES = ["Capital", "Rivadavia", "Santa Lucía", "Chimbas", "Rawson", "Desamparados", "Pocito", "Rivadavia"]

// Cuánto se compra en cada hora (pico al mediodía y a la noche)
const HOUR_W = [0.2, 0.1, 0.05, 0, 0, 0, 0.05, 0.2, 0.5, 0.9, 1.2, 1.5, 2.1, 2.2, 1.6, 1.1, 1.0, 1.2, 1.6, 2.0, 2.4, 2.6, 1.8, 0.8]
// Lunes a domingo
const DAY_W = [0.8, 0.85, 0.9, 1.0, 1.35, 1.3, 0.9]
const COMBO_W: Record<string, number> = {
  "ninos-aventura": 1.4, "ninos-dulce": 0.8, "mujer-spa": 2.2, "mujer-verde": 1.2, "hombre-mate": 1.6, "hombre-clasico": 0.9,
  "adultos-brindis": 1.3, "adultos-cafe": 0.7, "vos-pausa": 1.0, "vos-dulce": 0.6,
}

function weighted<T>(r: () => number, items: T[], w: (t: T) => number) {
  const total = items.reduce((n, x) => n + w(x), 0)
  let k = r() * total
  for (const x of items) {
    k -= w(x)
    if (k <= 0) return x
  }
  return items[items.length - 1]
}

export type AdminOrder = OrderRecord & { zone: string; fresh?: boolean }

export function sampleOrders(now = new Date()): AdminOrder[] {
  const r = rng(20261126)
  const out: AdminOrder[] = []
  const customers = Array.from({ length: 70 }, (_, i) => {
    const f = FIRST[Math.floor(r() * FIRST.length)]
    const l = LAST[Math.floor(r() * LAST.length)]
    return { name: `${f} ${l}`, email: `${f}.${l}${i}`.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "") + "@correo.com" }
  })
  for (let d = 59; d >= 0; d--) {
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() - d)
    const dow = (day.getDay() + 6) % 7
    // Crece un poco con el tiempo
    const n = Math.round((5 + r() * 6) * DAY_W[dow] * (0.8 + ((59 - d) / 59) * 0.5))
    for (let k = 0; k < n; k++) {
      const hour = weighted(r, HOUR_W.map((_, h) => h), (h) => HOUR_W[h])
      const at = new Date(day.getFullYear(), day.getMonth(), day.getDate(), hour, Math.floor(r() * 60))
      if (at > now) continue
      const combo = weighted(r, COMBOS, (c) => COMBO_W[c.id] ?? 1)
      const custom = r() < 0.22
      const items = custom ? GIFTS.filter(() => r() < 0.16).slice(0, 4).map((g) => g.handle) : combo.items
      const finalItems = items.length ? items : combo.items
      const mode = r() < 0.78 ? "envio" : "retiro"
      const shipping = mode === "envio" ? [1500, 2000, 2500, 2960, 3600, 4400, 5520][Math.floor(r() * 7)] : 0
      const base = custom ? finalItems.reduce((n2, h) => n2 + (giftByHandle(h)?.price ?? 0), 0) + 2500 : comboPrice(combo)
      const c = customers[Math.floor(Math.pow(r(), 1.6) * customers.length)]
      const age = d
      out.push({
        code: `RG-${Math.floor(r() * 0xffffff).toString(36).toUpperCase().padStart(5, "0")}`,
        createdAt: at.toISOString(),
        customer: c.name,
        email: c.email,
        comboName: custom ? "Armado a gusto" : combo.name,
        audience: custom ? "A gusto" : audienceById(combo.audience).name,
        items: finalItems,
        box: custom ? "M" : combo.box,
        total: base + shipping,
        shipping,
        mode,
        destination: ZONES[Math.floor(r() * ZONES.length)],
        slot: ["Mañana", "Tarde", "Noche"][hour < 13 ? 0 : hour < 19 ? 1 : 2],
        day: "hoy",
        hasAudio: r() < 0.18,
        hasLetter: r() < 0.74,
        status: age > 1 ? "entregado" : age === 1 ? (r() < 0.7 ? "entregado" : "en_camino") : hour >= now.getHours() - 2 ? "armando" : "en_camino",
        zone: ZONES[Math.floor(r() * ZONES.length)],
      })
    }
  }
  return out.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}

export const DEFAULT_SUPPLIERS: Supplier[] = [
  { id: "s1", name: "Bodega Los Andes", category: "Vinos y espumantes", contact: "Mariela Ruiz", phone: "264 400-0000", products: 14, terms: "30 días", notes: "Entrega los martes", active: true, createdAt: "2026-09-02" },
  { id: "s2", name: "Dulces de Cuyo", category: "Chocolates y alfajores", contact: "Hernán Gil", phone: "264 400-0001", products: 22, terms: "Contado", notes: "Pedido mínimo 20 unidades", active: true, createdAt: "2026-09-10" },
  { id: "s3", name: "Aromas del Valle", category: "Velas, jabones y sales", contact: "Carolina Paz", phone: "264 400-0002", products: 18, terms: "15 días", notes: "", active: true, createdAt: "2026-09-21" },
  { id: "s4", name: "Juguetería Andina", category: "Juguetes y peluches", contact: "Damián Ríos", phone: "264 400-0003", products: 31, terms: "30 días", notes: "Ver catálogo de verano", active: true, createdAt: "2026-10-05" },
  { id: "s5", name: "Cueros San Juan", category: "Marroquinería", contact: "Laura Vega", phone: "264 400-0004", products: 9, terms: "Contado", notes: "", active: false, createdAt: "2026-10-18" },
]

export type Summary = ReturnType<typeof summarize>

export function summarize(orders: AdminOrder[], now = new Date()) {
  const since = (days: number) => orders.filter((o) => now.getTime() - new Date(o.createdAt).getTime() <= days * 86_400_000)
  const month = since(30)
  const prev = orders.filter((o) => {
    const age = now.getTime() - new Date(o.createdAt).getTime()
    return age > 30 * 86_400_000 && age <= 60 * 86_400_000
  })
  const sum = (l: AdminOrder[]) => l.reduce((n, o) => n + o.total, 0)
  const byDay: { date: string; total: number; count: number }[] = []
  for (let d = 29; d >= 0; d--) {
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() - d)
    const key = day.toISOString().slice(0, 10)
    const l = month.filter((o) => {
      const t = new Date(o.createdAt)
      return t.getFullYear() === day.getFullYear() && t.getMonth() === day.getMonth() && t.getDate() === day.getDate()
    })
    byDay.push({ date: key, total: sum(l), count: l.length })
  }
  const heat = Array.from({ length: 7 }, () => Array(24).fill(0) as number[])
  for (const o of month) {
    const t = new Date(o.createdAt)
    heat[(t.getDay() + 6) % 7][t.getHours()]++
  }
  const byHour = Array.from({ length: 24 }, (_, h) => heat.reduce((n, row) => n + row[h], 0))
  const comboMap = new Map<string, { name: string; count: number; total: number }>()
  for (const o of month) {
    const c = comboMap.get(o.comboName) ?? { name: o.comboName, count: 0, total: 0 }
    c.count++
    c.total += o.total
    comboMap.set(o.comboName, c)
  }
  const combos = Array.from(comboMap.values()).sort((a, b) => b.count - a.count)
  const prodMap = new Map<string, number>()
  for (const o of month) for (const h of o.items) prodMap.set(h, (prodMap.get(h) ?? 0) + 1)
  const products = Array.from(prodMap.entries()).map(([h, n]) => ({ name: giftByHandle(h)?.title ?? h, count: n })).sort((a, b) => b.count - a.count)
  const custMap = new Map<string, { name: string; email: string; orders: number; total: number; last: string }>()
  for (const o of orders) {
    const c = custMap.get(o.email) ?? { name: o.customer, email: o.email, orders: 0, total: 0, last: o.createdAt }
    c.orders++
    c.total += o.total
    if (o.createdAt > c.last) c.last = o.createdAt
    custMap.set(o.email, c)
  }
  const customers = Array.from(custMap.values()).sort((a, b) => b.total - a.total)
  const peak = byHour.indexOf(Math.max(...byHour))
  const dayTotals = heat.map((row) => row.reduce((a, b) => a + b, 0))
  const bestDay = dayTotals.indexOf(Math.max(...dayTotals))
  const upcoming = argentineDates(now.getFullYear())
    .concat(argentineDates(now.getFullYear() + 1))
    .map((x) => ({ label: x.label, days: daysUntil(x.date.getMonth() + 1, x.date.getDate(), now) }))
    .filter((x, i, a) => a.findIndex((y) => y.label === x.label) === i)
    .sort((a, b) => a.days - b.days)
    .slice(0, 3)
  return {
    revenue30: sum(month),
    revenuePrev30: sum(prev),
    orders30: month.length,
    ordersPrev30: prev.length,
    avgTicket: month.length ? sum(month) / month.length : 0,
    customers: customers.length,
    newCustomers30: customers.filter((c) => now.getTime() - new Date(c.last).getTime() <= 30 * 86_400_000 && c.orders === 1).length,
    deliveryShare: month.length ? month.filter((o) => o.mode === "envio").length / month.length : 0,
    letterShare: month.length ? month.filter((o) => o.hasLetter).length / month.length : 0,
    audioShare: month.length ? month.filter((o) => o.hasAudio).length / month.length : 0,
    byDay,
    heat,
    byHour,
    peakHour: peak,
    bestDay,
    combos,
    products,
    customersList: customers,
    upcoming,
  }
}

const DAYS = ["lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo"]

/** Recomendaciones sin IA, calculadas con los mismos números (por si DeepSeek no responde) */
export function localInsights(s: Summary): string[] {
  const real = s.combos.filter((c) => c.name !== "Armado a gusto")
  const top = real[0]
  const low = real[real.length - 1]
  const custom = s.combos.find((c) => c.name === "Armado a gusto")
  const growth = s.revenuePrev30 ? (s.revenue30 / s.revenuePrev30 - 1) * 100 : 0
  const next = s.upcoming[0]
  const out = [
    `El horario más fuerte es de ${s.peakHour}:00 a ${s.peakHour + 1}:00. Conviene tener cajas armadas y repartidores disponibles desde una hora antes.`,
    `El ${DAYS[s.bestDay]} es el día que más se vende: buen momento para publicar combos en redes la noche anterior.`,
  ]
  if (top) out.push(`«${top.name}» es el combo más pedido (${top.count} en 30 días). Reforzá el stock de lo que lleva y destacalo en el primer banner.`)
  if (low && low !== top) out.push(`«${low.name}» casi no sale (${low.count} pedidos). Probá cambiarle un producto o bajarle un poco el precio.`)
  if (custom && s.orders30) out.push(`El ${Math.round((custom.count / s.orders30) * 100)}% arma su propia caja. Mirá qué productos eligen juntos: ahí hay un combo nuevo esperando.`)
  if (next) out.push(`Faltan ${next.days} días para ${next.label}. Es momento de pedir mercadería a los proveedores y avisar a los clientes que guardaron fechas.`)
  out.push(
    growth >= 0
      ? `Las ventas subieron ${Math.round(growth)}% contra los 30 días anteriores.`
      : `Las ventas bajaron ${Math.round(-growth)}% contra los 30 días anteriores: revisá precios de envío y combos.`
  )
  if (s.audioShare < 0.25) out.push(`Solo el ${Math.round(s.audioShare * 100)}% suma un mensaje de voz. Chispita puede sugerirlo más en la dedicatoria: es lo que más emociona al recibirlo.`)
  return out.slice(0, 6)
}
