import { Metadata } from "next"
import { notFound } from "next/navigation"

import { getGiftVocabulary } from "@lib/data/gifting"
import { retrieveCustomer } from "@lib/data/customer"
import { listRecipients } from "@lib/data/recipients"
import PersonasForm from "@modules/account/components/personas-form"
import PersonItem from "@modules/account/components/personas-form/person-item"

export const metadata: Metadata = {
  title: "Personas y fechas | RegalarIA",
  description: "Guardá a quienes querés y te avisamos antes de cada fecha.",
}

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
            <PersonItem key={person.id} person={person} tastes={tastes} ages={ages} />
          ))}
        </ul>
      )}

      <PersonasForm tastes={tastes} ages={ages} />
    </div>
  )
}
