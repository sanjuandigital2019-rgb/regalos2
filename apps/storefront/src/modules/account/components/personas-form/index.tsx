"use client"

import { useActionState, useEffect, useRef } from "react"

import { createRecipientAction, Recipient, updateRecipientAction } from "@lib/data/recipients"

const MONTHS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"]
const field = "border border-ui-border-base bg-ui-bg-field p-3 w-full"

type Option = { value: string; label: string }

type Props = {
  tastes: Option[]
  ages: Option[]
  /** Si viene, el formulario edita a esta persona */
  person?: Recipient
  /** Se llama cuando la edicion se guardo bien */
  onSaved?: () => void
}

export default function PersonasForm({ tastes, ages, person, onSaved }: Props) {
  const action = person ? updateRecipientAction.bind(null, { id: person.id, important_dates: person.important_dates }) : createRecipientAction
  const [error, formAction, pending] = useActionState(action, null)
  const date = person?.important_dates[0]
  const submitted = useRef(false)

  useEffect(() => {
    if (submitted.current && !pending && !error) {
      onSaved?.()
    }
    submitted.current = pending
  }, [pending, error, onSaved])

  return (
    <form
      action={formAction}
      className={person ? "flex flex-col gap-6 pt-4 max-w-2xl" : "flex flex-col gap-6 border-t border-ui-border-base pt-8 max-w-2xl"}
      data-testid={person ? "people-edit-form" : "people-form"}
    >
      {!person && <h2 className="font-display text-2xl">Agregar una persona</h2>}
      <div className="grid gap-4 small:grid-cols-2">
        <label className="flex flex-col gap-1">
          <span className="text-small-regular text-ui-fg-subtle">Nombre</span>
          <input name="name" required maxLength={80} defaultValue={person?.name} className={field} />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-small-regular text-ui-fg-subtle">Quién es para vos (opcional)</span>
          <input name="relationship" maxLength={60} defaultValue={person?.relationship ?? ""} placeholder="Mamá, pareja, amiga..." className={field} />
        </label>
        {ages.length > 0 && (
          <label className="flex flex-col gap-1">
            <span className="text-small-regular text-ui-fg-subtle">Edad (opcional)</span>
            <select name="age_range" defaultValue={person?.age_range ?? ""} className={field}>
              <option value="">Prefiero no decirla</option>
              {ages.map((age) => (
                <option key={age.value} value={age.value}>{age.label}</option>
              ))}
            </select>
          </label>
        )}
        <label className="flex flex-col gap-1">
          <span className="text-small-regular text-ui-fg-subtle">Fecha</span>
          <select name="kind" defaultValue={date?.kind ?? "birthday"} className={field}>
            <option value="birthday">Cumpleaños</option>
            <option value="anniversary">Aniversario</option>
            <option value="other">Otra fecha</option>
          </select>
        </label>
        <div className="grid grid-cols-2 gap-4">
          <label className="flex flex-col gap-1">
            <span className="text-small-regular text-ui-fg-subtle">Día</span>
            <input name="day" type="number" min={1} max={31} required defaultValue={date?.day} className={field} />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-small-regular text-ui-fg-subtle">Mes</span>
            <select name="month" required defaultValue={date?.month ?? ""} className={field}>
              <option value="" disabled>Elegí</option>
              {MONTHS.map((m, i) => (
                <option key={m} value={i + 1}>{m}</option>
              ))}
            </select>
          </label>
        </div>
        <label className="flex flex-col gap-1">
          <span className="text-small-regular text-ui-fg-subtle">Avisarme</span>
          <select name="remind" defaultValue={String(date?.remind_days_before ?? 7)} className={field}>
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
                <input type="checkbox" name="gusto" value={t.value} defaultChecked={person?.interests.includes(t.value)} className="peer sr-only" />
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
          {pending ? "Guardando..." : person ? "Guardar cambios" : "Guardar"}
        </button>
      </div>
    </form>
  )
}
