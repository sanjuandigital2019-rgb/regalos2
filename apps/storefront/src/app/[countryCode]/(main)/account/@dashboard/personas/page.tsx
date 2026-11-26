import { Metadata } from "next"
import { notFound } from "next/navigation"

import { getGiftVocabulary } from "@lib/data/gifting"
import { retrieveCustomer } from "@lib/data/customer"
import { listRecipients } from "@lib/data/recipients"
import PersonasForm from "@modules/account/components/personas-form"
import DeleteRecipientButton from "@modules/account/components/personas-form/delete-button"

export const metadata: Metadata = {
  title: "Personas y fechas | RegalarIA",
  description: "Guardá a quienes querés y te avisamos antes de cada fecha.",
}

const MONTHS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"]

export default async function PersonasPage() {
  const customer = await retrieveCustomer()
  if (!customer) notFound()
  const [recipients, vocabulary] = await Promise.all([listRecipients(), getGiftVocabulary()])
  const tastes = vocabulary.groups.find((g) => g.key === "gusto")?.options ?? []
  const ages = vocabulary.groups.find((g) => g.key === "edad")?.options ?? []

  return (
    <div className="w-full flex flex-col gap-10" data-testid="people-page">
      <div className="flex flex-col gap-3">
        <h1 className="font-display text-3xl">Personas y fechas</h1>
        <p className="text-ui-fg-subtle max-w-xl">
          Guardá a quienes querés y su fecha. Te mandamos un email unos días antes para que llegues a tiempo con el regalo.
        </p>
      </div>

      {recipients.length > 0 && (
        <ul className="flex flex-col">
          {recipients.map((person) => (
            <li key={person.id} className="flex items-start justify-between gap-4 border-t border-ui-border-base py-5">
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
              <DeleteRecipientButton id={person.id} name={person.name} />
            </li>
          ))}
        </ul>
      )}

      <PersonasForm tastes={tastes} ages={ages} />
    </div>
  )
}
