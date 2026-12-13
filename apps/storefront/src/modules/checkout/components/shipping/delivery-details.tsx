"use client"
import { saveDeliveryChoice } from "@lib/data/cart"
import { sdk } from "@lib/config"
import { HttpTypes } from "@medusajs/types"
import { useEffect, useState } from "react"

type DeliveryWindow = { id: string; label: string; starts_at: string; ends_at: string }

const today = () => {
  // Fecha local de Argentina (UTC-3), en formato YYYY-MM-DD
  const now = new Date(Date.now() - 3 * 60 * 60 * 1000)
  return now.toISOString().slice(0, 10)
}

/** Fecha, franja e instrucciones de entrega: se guardan en el carrito y pasan al pedido. */
export default function DeliveryDetails({
  cart,
  onSaved,
}: {
  cart: HttpTypes.StoreCart
  /** Se llama despues de guardar: el envio se recalcula con el dia y la franja nuevos */
  onSaved?: () => void
}) {
  const meta = (cart.metadata ?? {}) as {
    delivery_date?: string | null
    delivery_window?: { starts_at: string; ends_at: string } | null
    delivery_instructions?: string | null
    [key: string]: unknown
  }
  const [windows, setWindows] = useState<DeliveryWindow[]>([])
  const [date, setDate] = useState<string>(meta.delivery_date ?? "")
  const [windowKey, setWindowKey] = useState<string>(
    meta.delivery_window ? `${meta.delivery_window.starts_at}-${meta.delivery_window.ends_at}` : ""
  )
  const [instructions, setInstructions] = useState<string>(meta.delivery_instructions ?? "")
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    sdk.client
      .fetch<{ windows: DeliveryWindow[] }>("/store/delivery/windows")
      .then(({ windows }) => setWindows(windows))
      .catch(() => setWindows([]))
  }, [])

  const save = async (next: { date: string; windowKey: string; instructions: string }) => {
    const chosen = windows.find((w) => `${w.starts_at}-${w.ends_at}` === next.windowKey)
    setSaved(false)
    const { error: problem } = await saveDeliveryChoice({
      ...meta,
      delivery_date: next.date || null,
      delivery_window: chosen ? { starts_at: chosen.starts_at, ends_at: chosen.ends_at } : null,
      delivery_instructions: next.instructions || null,
    })
    setError(problem)
    setSaved(!problem)
    if (!problem) onSaved?.()
  }

  const field = "border border-ui-border-base bg-ui-bg-field p-3 w-full"

  return (
    <div className="flex flex-col gap-4 mb-8" data-testid="delivery-details">
      <div className="flex flex-col">
        <span className="font-medium txt-medium text-ui-fg-base">¿Cuándo lo entregamos?</span>
        <span className="text-ui-fg-muted txt-medium">Elegí el día y la franja. Si no elegís, lo antes posible.</span>
      </div>
      <div className="grid gap-4 small:grid-cols-2">
        <label className="flex flex-col gap-1">
          <span className="text-small-regular text-ui-fg-subtle">Día</span>
          <input
            type="date"
            min={today()}
            value={date}
            onChange={(e) => {
              setDate(e.target.value)
              save({ date: e.target.value, windowKey, instructions })
            }}
            className={field}
            data-testid="delivery-date"
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-small-regular text-ui-fg-subtle">Franja horaria</span>
          <select
            value={windowKey}
            onChange={(e) => {
              setWindowKey(e.target.value)
              save({ date, windowKey: e.target.value, instructions })
            }}
            className={field}
            data-testid="delivery-window"
          >
            <option value="">Cualquiera</option>
            {windows.map((w) => (
              <option key={w.id} value={`${w.starts_at}-${w.ends_at}`}>
                {w.label}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className="flex flex-col gap-1">
        <span className="text-small-regular text-ui-fg-subtle">Instrucciones para quien entrega (opcional)</span>
        <textarea
          value={instructions}
          maxLength={300}
          rows={2}
          onChange={(e) => setInstructions(e.target.value)}
          onBlur={() => save({ date, windowKey, instructions })}
          placeholder="Ej: timbre 4B, dejar con el portero"
          className={field}
          data-testid="delivery-instructions"
        />
      </label>
      {error && (
        <span className="text-small-regular text-rose-600" role="alert" data-testid="delivery-error">
          {error}
        </span>
      )}
      {saved && !error && <span className="text-small-regular text-ui-fg-muted">Guardado</span>}
    </div>
  )
}
