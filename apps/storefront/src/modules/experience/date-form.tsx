"use client"

import { useEffect, useState } from "react"

import { DATE_KIND_LABEL, DateKind, newId, SavedDate, useDates, useProfile } from "./local"
import { useSound } from "./sound"

const MONTHS = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"]
const RELATIONS = ["Mamá", "Papá", "Pareja", "Hijo/a", "Hermano/a", "Amistad", "Abuelo/a", "Trabajo", "Otra"]

/**
 * Formulario para guardar una fecha importante. Sirve en tema oscuro (experiencia) y claro (panel).
 * Antes de guardar pide permiso para avisar: sin ese "sí" no se guarda nada.
 */
export default function DateForm({ tone = "dark", defaultPerson = "", onSaved }: { tone?: "dark" | "light"; defaultPerson?: string; onSaved?: (d: SavedDate) => void }) {
  const [, setDates] = useDates()
  const [profile, setProfile] = useProfile()
  const sound = useSound()
  const [person, setPerson] = useState(defaultPerson)
  const [relationship, setRelationship] = useState("")
  const [kind, setKind] = useState<DateKind>("birthday")
  const [label, setLabel] = useState("")
  const [day, setDay] = useState(1)
  const [month, setMonth] = useState(new Date().getMonth() + 1)
  const [remind, setRemind] = useState(7)
  const [consent, setConsent] = useState(!!profile?.consent)
  const [error, setError] = useState("")
  // El perfil se lee del navegador después de mostrar el formulario: si ya dio permiso, queda tildado
  useEffect(() => {
    if (profile?.consent) setConsent(true)
  }, [profile?.consent])

  const dark = tone === "dark"
  const field = dark
    ? "w-full rounded-2xl border border-[rgba(245,230,210,0.18)] bg-[rgba(245,230,210,0.06)] px-4 py-3 text-[15px] text-[var(--brand-ivory)] placeholder:text-[rgba(245,230,210,0.4)] outline-none focus:border-[var(--brand-accent)] [&>option]:text-[#2b0a24]"
    : "w-full rounded-2xl border border-[var(--brand-line)] bg-white px-4 py-3 text-[15px] text-[var(--brand-ink)] outline-none focus:border-[var(--brand-primary)]"
  const lab = `flex flex-col gap-1.5 text-xs font-semibold uppercase tracking-[0.12em] ${dark ? "text-[rgba(245,230,210,0.6)]" : "text-[var(--brand-muted)]"}`
  const daysIn = new Date(2024, month, 0).getDate()

  function save(e: React.FormEvent) {
    e.preventDefault()
    if (!person.trim()) return setError("Escribí el nombre de la persona.")
    if (!consent) return setError("Para guardar la fecha necesitamos tu permiso para avisarte.")
    const d: SavedDate = {
      id: newId(),
      person: person.trim().slice(0, 40),
      relationship,
      kind,
      label: kind === "other" ? label.trim().slice(0, 40) || "Fecha especial" : DATE_KIND_LABEL[kind],
      day: Math.min(day, daysIn),
      month,
      remind_days_before: remind,
      interests: [],
    }
    setDates((prev) => [...prev, d])
    if (profile && !profile.consent) setProfile({ ...profile, consent: true })
    sound.play("success")
    setError("")
    setPerson("")
    setLabel("")
    onSaved?.(d)
  }

  return (
    <form onSubmit={save} className="grid gap-3 small:grid-cols-2">
      <label className={lab}>
        Persona
        <input className={field} value={person} onChange={(e) => setPerson(e.target.value)} placeholder="Ej.: Sofi" maxLength={40} />
      </label>
      <label className={lab}>
        Relación
        <select className={field} value={relationship} onChange={(e) => setRelationship(e.target.value)}>
          <option value="">Elegí</option>
          {RELATIONS.map((r) => (
            <option key={r}>{r}</option>
          ))}
        </select>
      </label>
      <label className={lab}>
        ¿Qué se festeja?
        <select className={field} value={kind} onChange={(e) => setKind(e.target.value as DateKind)}>
          {(Object.keys(DATE_KIND_LABEL) as DateKind[]).map((k) => (
            <option key={k} value={k}>
              {DATE_KIND_LABEL[k]}
            </option>
          ))}
        </select>
      </label>
      {kind === "other" ? (
        <label className={lab}>
          Nombre de la fecha
          <input className={field} value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Ej.: Se recibe" maxLength={40} />
        </label>
      ) : (
        <div className="hidden small:block" />
      )}
      <div className="grid grid-cols-[90px_1fr] gap-3">
        <label className={lab}>
          Día
          <select className={field} value={day} onChange={(e) => setDay(Number(e.target.value))}>
            {Array.from({ length: daysIn }, (_, i) => (
              <option key={i + 1}>{i + 1}</option>
            ))}
          </select>
        </label>
        <label className={lab}>
          Mes
          <select className={field} value={month} onChange={(e) => setMonth(Number(e.target.value))}>
            {MONTHS.map((m, i) => (
              <option key={m} value={i + 1}>
                {m}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className={lab}>
        Avisarme
        <select className={field} value={remind} onChange={(e) => setRemind(Number(e.target.value))}>
          {[1, 3, 7, 15].map((n) => (
            <option key={n} value={n}>
              {n === 1 ? "1 día antes" : `${n} días antes`}
            </option>
          ))}
        </select>
      </label>
      <label className={`flex items-start gap-3 text-sm small:col-span-2 ${dark ? "text-[rgba(245,230,210,0.85)]" : "text-[var(--brand-ink)]"}`}>
        <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-1 h-4 w-4 accent-[#fec203]" />
        Acepto que RegalarIA guarde esta fecha y me avise por correo unos días antes. Puedo borrarla cuando quiera.
      </label>
      {error && <p className={`text-sm small:col-span-2 ${dark ? "text-[#ffb4a6]" : "text-[#b3261e]"}`}>{error}</p>}
      <button
        type="submit"
        className={`min-h-[48px] rounded-full px-6 text-[15px] font-bold small:col-span-2 ${dark ? "bg-[linear-gradient(135deg,#ffe27a,#fec203_45%,#e0a800)] text-[#3a0230]" : "bg-[var(--brand-primary)] text-[var(--brand-ivory)]"}`}
      >
        Guardar la fecha
      </button>
    </form>
  )
}
