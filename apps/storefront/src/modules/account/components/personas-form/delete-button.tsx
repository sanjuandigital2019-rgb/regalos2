"use client"

import { useTransition } from "react"

import { deleteRecipientAction } from "@lib/data/recipients"

export default function DeleteRecipientButton({ id, name }: { id: string; name: string }) {
  const [pending, start] = useTransition()
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => start(() => deleteRecipientAction(id))}
      aria-label={`Quitar a ${name}`}
      className="text-small-regular text-ui-fg-subtle hover:text-ui-fg-base underline"
    >
      {pending ? "Quitando..." : "Quitar"}
    </button>
  )
}
