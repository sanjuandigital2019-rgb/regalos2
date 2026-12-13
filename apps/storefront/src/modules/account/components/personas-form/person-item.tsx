"use client"

import { useState } from "react"

import { Recipient } from "@lib/data/recipients"
import DeleteRecipientButton from "./delete-button"
import PersonasForm from "./index"

const MONTHS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"]

type Option = { value: string; label: string }

/** Una persona guardada, con sus fechas y la opcion de editarla o quitarla. */
export default function PersonItem({ person, tastes, ages }: { person: Recipient; tastes: Option[]; ages: Option[] }) {
  const [editing, setEditing] = useState(false)

  return (
    <li className="flex flex-col border-t border-ui-border-base py-5" data-testid="person-item">
      <div className="flex items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <span className="font-display text-xl">{person.name}</span>
          {person.relationship && <span className="text-ui-fg-subtle text-small-regular">{person.relationship}</span>}
          {person.important_dates.map((d) => (
            <span key={d.id} className="text-base-regular">
              {d.label}: {d.day} de {MONTHS[d.month - 1]}
              <span className="text-ui-fg-muted"> · aviso {d.remind_days_before} días antes</span>
            </span>
          ))}
        </div>
        <div className="flex gap-4">
          <button
            type="button"
            onClick={() => setEditing((v) => !v)}
            aria-expanded={editing}
            aria-label={`${editing ? "Cerrar la edición de" : "Editar a"} ${person.name}`}
            className="text-small-regular text-ui-fg-subtle hover:text-ui-fg-base underline"
          >
            {editing ? "Cerrar" : "Editar"}
          </button>
          <DeleteRecipientButton id={person.id} name={person.name} />
        </div>
      </div>
      {editing && <PersonasForm tastes={tastes} ages={ages} person={person} onSaved={() => setEditing(false)} />}
    </li>
  )
}
