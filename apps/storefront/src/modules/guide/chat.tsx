"use client"

import { FormEvent, useEffect, useRef, useState, useTransition } from "react"

import { askChispa, ChispaMessage, ChispaProduct } from "@lib/data/chispa"
import LocalizedClientLink from "@modules/common/components/localized-client-link"

type Turn = ChispaMessage & { products?: ChispaProduct[] }

const GREETING: Turn = {
  role: "assistant",
  content: "¡Hola! Soy Chispa. Contame para quién es el regalo, o preguntame lo que quieras de la tienda.",
}

const pesos = (amount: number) => `$ ${Math.round(amount).toLocaleString("es-AR")}`

/** Conversación con Chispa: responde dudas de la tienda y ayuda a elegir, con tarjetas de los regalos que recomienda. */
const Chat = ({ onClose }: { onClose: () => void }) => {
  const [turns, setTurns] = useState<Turn[]>([GREETING])
  const [text, setText] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  const end = useRef<HTMLDivElement>(null)

  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" })
  }, [turns, pending])

  const send = (event: FormEvent) => {
    event.preventDefault()
    const content = text.trim()
    if (!content || pending) return
    const next: Turn[] = [...turns, { role: "user", content }]
    setTurns(next)
    setText("")
    setError(null)
    startTransition(async () => {
      // El saludo es de la interfaz: no hace falta mandarlo
      const result = await askChispa(next.filter((t) => t !== GREETING).map(({ role, content }) => ({ role, content })))
      if ("error" in result) {
        setError(result.error)
      } else {
        setTurns((current) => [...current, { role: "assistant", content: result.reply, products: result.products }])
      }
    })
  }

  return (
    <div
      role="dialog"
      aria-label="Conversación con Chispa"
      className="flex h-[min(72vh,480px)] w-[min(92vw,340px)] flex-col overflow-hidden rounded-2xl rounded-br-sm bg-white shadow-lg ring-1 ring-black/5"
      data-testid="chispa-chat"
    >
      <div className="flex items-center justify-between bg-[var(--brand-primary)] px-4 py-3 text-white">
        <p className="font-semibold">Chispa</p>
        <button type="button" onClick={onClose} aria-label="Cerrar el chat" className="text-xl leading-none">
          ×
        </button>
      </div>

      <div className="flex flex-1 flex-col gap-3 overflow-y-auto p-4" aria-live="polite">
        {turns.map((turn, i) => (
          <div key={i} className={turn.role === "user" ? "self-end" : "self-start"}>
            <p
              className={
                "max-w-[260px] whitespace-pre-line rounded-2xl px-3 py-2 text-small-regular " +
                (turn.role === "user"
                  ? "bg-[var(--brand-primary)] text-white"
                  : "bg-[var(--brand-primary-soft)] text-ui-fg-base")
              }
            >
              {turn.content}
            </p>
            {turn.products && turn.products.length > 0 && (
              <ul className="mt-2 flex flex-col gap-2">
                {turn.products.map((p) => (
                  <li key={p.handle}>
                    <LocalizedClientLink
                      href={`/products/${p.handle}`}
                      onClick={onClose}
                      className="flex items-center justify-between gap-3 rounded-xl border border-ui-border-base px-3 py-2 text-small-regular hover:bg-ui-bg-subtle"
                    >
                      <span className="font-semibold">{p.title}</span>
                      <span className="shrink-0 text-ui-fg-subtle">{pesos(p.price)}</span>
                    </LocalizedClientLink>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ))}
        {pending && <p className="self-start text-small-regular text-ui-fg-muted">Chispa está escribiendo…</p>}
        {error && (
          <p className="self-start text-small-regular text-ui-fg-error" role="alert">
            {error}
          </p>
        )}
        <div ref={end} />
      </div>

      <form onSubmit={send} className="flex gap-2 border-t border-ui-border-base p-3">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={500}
          placeholder="Escribí tu pregunta…"
          aria-label="Tu mensaje para Chispa"
          className="min-w-0 flex-1 rounded-full border border-ui-border-base bg-white px-4 py-2 text-small-regular"
        />
        <button
          type="submit"
          disabled={pending || !text.trim()}
          className="rounded-full bg-[var(--brand-primary)] px-4 py-2 text-small-regular font-semibold text-white disabled:opacity-50"
        >
          Enviar
        </button>
      </form>
    </div>
  )
}

export default Chat
