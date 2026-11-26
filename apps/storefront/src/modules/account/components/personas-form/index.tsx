"use client"

import { useActionState } from "react"

import { createRecipientAction } from "@lib/data/recipients"

const MONTHS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"]
const field = "border border-ui-border-base bg-ui-bg-field p-3 w-full"

type Option = { value: string; label: string }

export default function PersonasForm({ tastes, ages }: { tastes: Option[]; ages: Option[] }) {
  const [error, formAction, pending] = useActionState(createRecipientAction, null)

  return (
    <form action={formAction} className="flex flex-col gap-6 border-t border-ui-border-base pt-8 max-w-2xl" data-testid="people-form">
      <h2 className="font-display text-2xl">Agregar una persona</h2>
      <div className="grid gap-4 small:grid-cols-2">
        <label className="flex flex-col gap-1">
          <span className="text-small-regular text-ui-fg-subtle">Nombre</span>
          <input name="name" required maxLength={80} className={field} />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-small-regular text-ui-fg-subtle">Quién es para vos (opcional)</span>
          <input name="relationship" maxLength={60} placeholder="Mamá, pareja, amiga..." className={field} />
        </label>
        {ages.length > 0 && (
          <label className="flex flex-col gap-1">
            <span className="text-small-regular text-ui-fg-subtle">Edad (opcional)</span>
            <select name="age_range" defaultValue="" className={field}>
              <option value="">Prefiero no decirla</option>
              {ages.map((age) => (
                <option key={age.value} value={age.value}>{age.label}</option>
              ))}
            </select>
          </label>
        )}
        <label className="flex flex-col gap-1">
          <span className="text-small-regular text-ui-fg-subtle">Fecha</span>
          <select name="kind" className={field}>
            <option value="birthday">Cumpleaños</option>
            <option value="anniversary">Aniversario</option>
            <option value="other">Otra fecha</option>
          </select>
        </label>
        <div className="grid grid-cols-2 gap-4">
          <label className="flex flex-col gap-1">
            <span className="text-small-regular text-ui-fg-subtle">Día</span>
            <input name="day" type="number" min={1} max={31} required className={field} />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-small-regular text-ui-fg-subtle">Mes</span>
            <select name="month" required defaultValue="" className={field}>
              <option value="" disabled>Elegí</option>
              {MONTHS.map((m, i) => (
                <option key={m} value={i + 1}>{m}</option>
              ))}
            </select>
          </label>
        </div>
        <label className="flex flex-col gap-1">
          <span className="text-small-regular text-ui-fg-subtle">Avisarme</span>
          <select name="remind" defaultValue="7" className={field}>
            <option value="3">3 días antes</option>
            <option value="7">7 días antes</option>
            <option value="14">14 días antes</option>
          </select>
        </label>
      </div>
      {tastes.length > 0 && (
        <fieldset className="flex flex-col gap-2">
          <legend className="text-small-regular text-ui-fg-subtle mb-1">Qué le gusta (opcional)</legend>
          <div className="flex flex-wrap gap-2">
            {tastes.map((t) => (
              <label key={t.value} className="cursor-pointer">
                <input type="checkbox" name="gusto" value={t.value} className="peer sr-only" />
                <span className="inline-block border border-ui-border-base px-3 py-1.5 text-small-regular peer-checked:bg-ui-bg-interactive peer-checked:text-ui-fg-on-color">
                  {t.label}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      )}
      {error && <p className="text-ui-fg-error text-small-regular" role="alert">{error}</p>}
      <div>
        <button type="submit" disabled={pending} className="brand-btn">
          {pending ? "Guardando..." : "Guardar"}
        </button>
      </div>
    </form>
  )
}
