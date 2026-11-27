"use client"

import { usePathname } from "next/navigation"
import { useCallback, useEffect, useRef, useState } from "react"

import { getFeatures } from "@lib/data/google-auth"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import Chat from "./chat"
import Chispa from "./chispa"

const STORAGE_KEY = "regalaria-guia"
const SHOW_MS = 14_000

type Tip = { title: string; text: string; links?: { href: string; label: string }[]; auto: boolean }

/** Lo que Chispa dice según la pantalla. Solo se ofrece sola donde ayuda a decidir. */
function tipFor(path: string): Tip {
  if (path === "/") {
    // En el inicio la bienvenida la da Chispita (modules/experience/welcome), no este globito
    return {
      auto: false,
      title: "¡Hola! Soy Chispa",
      text: "Te muestro tres formas de encontrar tu regalo. Elegí la que te quede más cómoda:",
      links: [
        { href: "/regalo-ya", label: "Necesito un regalo ya" },
        { href: "/asistente", label: "Soy nuevo y quiero ayuda" },
        { href: "/store", label: "Quiero explorar" },
      ],
    }
  }
  if (path.startsWith("/armar-caja")) {
    return {
      auto: true,
      title: "Armá tu caja",
      text: "Elegí primero el tamaño, después los productos. Si sumás una tarjeta, te ayudamos a escribir la dedicatoria.",
    }
  }
  if (path.startsWith("/store")) {
    return {
      auto: false,
      title: "¿Mucho para elegir?",
      text: "Si no sabés por dónde empezar, contanos para quién es y te sugerimos qué regalar.",
      links: [{ href: "/asistente", label: "Probar el asistente" }],
    }
  }
  return {
    auto: false,
    title: "¿Te ayudo?",
    text: "Puedo ayudarte a encontrar el regalo justo, sin complicaciones.",
    links: [
      { href: "/asistente", label: "Asistente de regalos" },
      { href: "/regalo-ya", label: "Necesito un regalo ya" },
    ],
  }
}

type Stored = { dismissed?: boolean; seen?: string[] }

const read = (): Stored => {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}")
  } catch {
    return {}
  }
}
const write = (value: Stored) => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(value))
  } catch {}
}

/**
 * Chispa acompaña sin insistir: se presenta sola una vez por pantalla importante,
 * se va sola a los segundos, y si el cliente dice «no, gracias» no vuelve a aparecer
 * sola; queda quieta en la esquina por si la quiere llamar.
 */
const Guide = () => {
  const pathname = usePathname() ?? ""
  // Se saca el código de país del principio (/ar/store -> /store)
  const path = "/" + pathname.split("/").slice(2).filter(Boolean).join("/")
  const tip = tipFor(path)
  const [open, setOpen] = useState(false)
  const [chatting, setChatting] = useState(false)
  const [aiOn, setAiOn] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const close = useCallback(() => {
    setOpen(false)
    setChatting(false)
    if (timer.current) clearTimeout(timer.current)
  }, [])

  // El chat solo se ofrece si la tienda tiene la IA activada
  useEffect(() => {
    let alive = true
    getFeatures().then((f) => alive && setAiOn(f.ai))
    return () => {
      alive = false
    }
  }, [])

  // Se ofrece sola una única vez en cada pantalla, y nunca si ya dijo que no
  useEffect(() => {
    setOpen(false)
    if (!tip.auto) {
      return
    }
    const state = read()
    if (state.dismissed || state.seen?.includes(path)) {
      return
    }
    const wait = setTimeout(() => {
      setOpen(true)
      write({ ...state, seen: [...(state.seen ?? []), path] })
      timer.current = setTimeout(() => setOpen(false), SHOW_MS)
    }, 1800)
    return () => {
      clearTimeout(wait)
      if (timer.current) clearTimeout(timer.current)
    }
  }, [path, tip.auto])

  // La experiencia y el panel tienen su propia Chispita
  if (path.startsWith("/experiencia") || path.startsWith("/panel")) {
    return null
  }

  return (
    <div className="fixed bottom-4 right-4 z-40 flex flex-col items-end gap-2" data-testid="guide">
      {chatting && (
        <Chat
          onClose={() => {
            setChatting(false)
            setOpen(false)
          }}
        />
      )}
      {open && !chatting && (
        <div
          role="dialog"
          aria-label={tip.title}
          className="max-w-[270px] rounded-2xl rounded-br-sm bg-white p-4 shadow-lg ring-1 ring-black/5"
        >
          <div className="flex items-start justify-between gap-3">
            <p className="font-semibold text-ui-fg-base">{tip.title}</p>
            <button
              type="button"
              onClick={close}
              aria-label="Cerrar"
              className="-mt-1 text-ui-fg-muted hover:text-ui-fg-base"
            >
              ×
            </button>
          </div>
          <p className="mt-1 text-small-regular text-ui-fg-subtle">{tip.text}</p>
          {tip.links && (
            <ul className="mt-3 flex flex-col gap-2">
              {tip.links.map((link) => (
                <li key={link.href}>
                  <LocalizedClientLink
                    href={link.href}
                    onClick={close}
                    className="block rounded-full border border-[var(--brand-primary)] px-4 py-1.5 text-center text-small-regular font-semibold text-[var(--brand-primary)] hover:bg-[var(--brand-primary-soft)]"
                  >
                    {link.label}
                  </LocalizedClientLink>
                </li>
              ))}
            </ul>
          )}
          {aiOn && (
            <button
              type="button"
              onClick={() => {
                if (timer.current) clearTimeout(timer.current)
                setChatting(true)
              }}
              className="mt-3 w-full rounded-full bg-[var(--brand-primary)] px-4 py-2 text-small-regular font-semibold text-white"
            >
              Preguntarle algo a Chispa
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              write({ ...read(), dismissed: true })
              close()
            }}
            className="mt-3 text-small-regular text-ui-fg-muted underline"
          >
            No, gracias: prefiero explorar sin ayuda
          </button>
        </div>
      )}
      <button
        type="button"
        onClick={() => {
          if (chatting) {
            close()
          } else {
            setOpen((value) => !value)
          }
        }}
        aria-expanded={open || chatting}
        aria-label={open || chatting ? "Cerrar la ayuda de Chispa" : "Pedir ayuda a Chispa"}
        className="rounded-full bg-white p-1.5 shadow-lg ring-1 ring-black/5 transition-transform hover:scale-105"
      >
        <Chispa size={48} />
      </button>
    </div>
  )
}

export default Guide
