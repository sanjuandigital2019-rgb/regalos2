import Link from "next/link"

import { listNotifications, unreadCount } from "@server/admin/orders"
import AppSignal from "@modules/common/components/app-signal"
import { db } from "@server/db"
import { staffPage } from "../_components/guard"
import { Bell } from "../_components/bell"
import { staffLogout } from "../actions"

export const dynamic = "force-dynamic"

const NAV = [
  { href: "/admin/entregas", label: "Entregas", guardian: true },
  { href: "/admin/pedidos", label: "Pedidos" },
  { href: "/admin/productos", label: "Productos" },
  { href: "/admin/categorias", label: "Categorías" },
  { href: "/admin/stock", label: "Stock por punto" },
  { href: "/admin/puntos", label: "Puntos aliados" },
  { href: "/admin/envios", label: "Envíos" },
  { href: "/admin/mercadopago", label: "Mercado Pago" },
  { href: "/admin/cajas", label: "Cajas y combos" },
  { href: "/admin/clientes", label: "Clientes" },
  { href: "/admin/ventas", label: "Ventas" },
  { href: "/admin/equipo", label: "Equipo" },
  { href: "/admin/ayuda", label: "Ayuda", guardian: true },
]

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const staff = await staffPage(false)
  const [notifications, unread] = await Promise.all([
    listNotifications(db(), staff.role, 15),
    unreadCount(db(), staff.role),
  ])
  const nav = NAV.filter((n) => staff.role === "admin" || n.guardian)
  return (
    <div className="flex min-h-screen flex-col small:flex-row">
      <AppSignal message={{ type: "staff", role: staff.role }} />
      <aside className="border-b border-grey-20 bg-white small:min-h-screen small:w-56 small:border-b-0 small:border-r">
        <div className="flex items-center justify-between px-5 py-4">
          <Link href="/admin" className="font-display text-xl text-grey-90">
            RegalarIA
          </Link>
          <Bell
            unread={unread}
            items={notifications.map((n) => ({
              id: n.id,
              title: n.title,
              body: n.body,
              at: n.createdAt.toISOString(),
              read: !!n.readAt,
            }))}
          />
        </div>
        <nav className="flex gap-1 overflow-x-auto px-3 pb-3 small:flex-col">
          {nav.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              className="whitespace-nowrap rounded-rounded px-3 py-2 text-sm text-grey-70 hover:bg-grey-5"
            >
              {n.label}
            </Link>
          ))}
          <form action={staffLogout} className="small:hidden">
            <button className="whitespace-nowrap rounded-rounded px-3 py-2 text-sm text-grey-70">Salir</button>
          </form>
        </nav>
        <div className="hidden px-5 py-4 text-xs text-grey-50 small:block">
          <p className="truncate">{staff.name || staff.email}</p>
          <p className="mb-2">{staff.role === "admin" ? "Administrador" : "Guardián"}</p>
          <form action={staffLogout}>
            <button className="adm-link">Salir</button>
          </form>
        </div>
      </aside>
      <main className="min-w-0 flex-1 px-4 py-6 small:px-8">{children}</main>
    </div>
  )
}
