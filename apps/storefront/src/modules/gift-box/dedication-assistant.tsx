"use client"

import { useEffect, useState, useTransition } from "react"

import { DedicationTone, getDedicationEnabled, suggestDedication } from "@lib/data/dedication"
import { Text } from "@modules/common/components/ui"

const TONES: { value: DedicationTone; label: string }[] = [
  { value: "carinoso", label: "Cariñoso" },
  { value: "divertido", label: "Divertido" },
  { value: "emotivo", label: "Emotivo" },
  { value: "formal", label: "Formal" },
]

type Props = {
  maxLength: number
  /** Nombres de lo que lleva la caja, para que la dedicatoria lo pueda mencionar */
  items: string[]
  /** Lo que el cliente ya escribió en la tarjeta, para que la IA lo mejore */
  current: string
  onUse: (message: string) => void
}

/**
 * Ayuda con la dedicatoria. Si la tarjeta está vacía, la IA escribe una a partir de lo que cuenta el cliente;
 * si ya escribió algo, la IA lo mejora (ortografía, tono, completarlo). El cliente siempre la puede editar.
 */
const DedicationAssistant = ({ maxLength, items, current, onUse }: Props) => {
  const [enabled, setEnabled] = useState(false)
  const [open, setOpen] = useState(false)
  const [tone, setTone] = useState<DedicationTone>("carinoso")
  const [about, setAbout] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  useEffect(() => {
    let alive = true
    getDedicationEnabled().then((value) => alive && setEnabled(value))
    return () => {
      alive = false
    }
  }, [])

  if (!enabled) {
    return null
  }

  const draft = current.trim()

  const generate = (improve: boolean) => {
    setError(null)
    startTransition(async () => {
      const result = await suggestDedication({
        tone,
        about,
        items,
        draft: improve ? draft : undefined,
        max_length: maxLength,
      })
      if ("error" in result) {
        setError(result.error)
      } else {
        onUse(result.message)
      }
    })
  }

  return (
    <div className="rounded-rounded bg-[var(--brand-primary-soft)] p-4" data-testid="dedication-assistant">
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="flex items-center gap-2 text-ui-fg-interactive font-semibold"
        >
          <span aria-hidden>✦</span>{" "}
          {draft ? "Que la IA mejore lo que escribí" : "No sé qué escribir: que me ayude la IA"}
        </button>
      ) : (
        <div className="flex flex-col gap-y-3">
          <Text className="font-semibold">
            {draft
              ? "Elegí un tono y la IA mejora tu texto, o te escribe uno nuevo"
              : "Contanos un poco y te sugerimos una dedicatoria"}
          </Text>
          <textarea
            value={about}
            onChange={(e) => setAbout(e.target.value)}
            maxLength={300}
            rows={2}
            placeholder="Para quién es y qué se festeja. Ej.: mi mamá, cumple 60, le encantan las plantas"
            className="w-full rounded-rounded border bg-white p-3"
            aria-label="Para quién es y qué se festeja"
          />
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Tono">
            {TONES.map((t) => (
              <button
                key={t.value}
                type="button"
                role="radio"
                aria-checked={tone === t.value}
                onClick={() => setTone(t.value)}
                className={
                  "rounded-full border px-4 py-1 text-small-regular " +
                  (tone === t.value
                    ? "border-[var(--brand-primary)] bg-[var(--brand-primary)] text-white"
                    : "bg-white")
                }
              >
                {t.label}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {draft && (
              <button type="button" onClick={() => generate(true)} disabled={pending} className="brand-btn disabled:opacity-60">
                {pending ? "Escribiendo…" : "Mejorá lo que escribí"}
              </button>
            )}
            <button
              type="button"
              onClick={() => generate(false)}
              disabled={pending}
              className={draft ? "underline text-ui-fg-interactive disabled:opacity-60" : "brand-btn disabled:opacity-60"}
            >
              {pending && !draft ? "Escribiendo…" : draft ? "Escribime una nueva" : "Sugerime una dedicatoria"}
            </button>
            <Text className="text-small-regular text-ui-fg-subtle">La podés editar o pedir otra.</Text>
          </div>
          {error && (
            <p className="text-small-regular text-ui-fg-error" role="alert">
              {error}
            </p>
          )}
        </div>
      )}
    </div>
  )
}

export default DedicationAssistant
