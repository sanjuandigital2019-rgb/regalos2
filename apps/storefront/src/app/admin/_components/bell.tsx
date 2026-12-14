"use client"

import { useState, useTransition } from "react"

import { readAllNotifications } from "../actions"

type Item = { id: string; title: string; body: string | null; at: string; read: boolean }

/** Campana de avisos: pedido nuevo, stock bajo, problemas en entregas. */
export function Bell({ unread, items }: { unread: number; items: Item[] }) {
  const [open, setOpen] = useState(false)
  const [pending, start] = useTransition()
  return (
    <div className="relative">
      <button
        type="button"
        aria-label={unread ? `Avisos: ${unread} sin leer` : "Avisos"}
        onClick={() => setOpen((v) => !v)}
        className="relative rounded-full p-2 text-grey-60 hover:bg-grey-5"
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
          <path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8" />
          <path d="M10 20a2 2 0 0 0 4 0" />
        </svg>
        {unread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 rounded-full bg-red-600 px-1.5 text-[10px] font-semibold text-white">
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </button>
      {open && (
        <div className="absolute left-0 z-20 mt-2 w-80 rounded-large border border-grey-20 bg-white p-3 shadow-lg small:left-auto small:right-0 small:translate-x-full">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-sm font-semibold">Avisos</span>
            {unread > 0 && (
              <button
                type="button"
                disabled={pending}
                onClick={() => start(() => readAllNotifications())}
                className="adm-link text-xs"
              >
                Marcar todo como leído
              </button>
            )}
          </div>
          {items.length === 0 && <p className="py-4 text-center text-sm text-grey-50">No hay avisos.</p>}
          <ul className="max-h-96 overflow-y-auto">
            {items.map((n) => (
              <li
                key={n.id}
                className={`border-t border-grey-10 py-2 text-sm ${n.read ? "text-grey-50" : "text-grey-90"}`}
              >
                <p className="font-medium">{n.title}</p>
                {n.body && <p className="text-xs">{n.body}</p>}
                <p className="text-[11px] text-grey-40">
                  {new Date(n.at).toLocaleString("es-AR", {
                    timeZone: "America/Argentina/Buenos_Aires",
                    dateStyle: "short",
                    timeStyle: "short",
                  })}
                </p>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
