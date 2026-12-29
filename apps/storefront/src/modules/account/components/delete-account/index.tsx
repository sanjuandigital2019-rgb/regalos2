"use client"

import { useActionState } from "react"

import { deleteAccount } from "@lib/data/customer"
import ErrorMessage from "@modules/checkout/components/error-message"
import { SubmitButton } from "@modules/checkout/components/submit-button"
import Input from "@modules/common/components/input"

/** Pide la contraseña (o escribir ELIMINAR si entra con Google) y borra la cuenta. */
export default function DeleteAccount({ hasPassword }: { hasPassword: boolean }) {
  const [state, action] = useActionState(deleteAccount, { error: null })
  return (
    <form action={action} className="flex w-full max-w-sm flex-col gap-y-3" data-testid="delete-account-form">
      {hasPassword ? (
        <Input label="Tu contraseña" name="password" type="password" required autoComplete="current-password" />
      ) : (
        <Input label="Escribí ELIMINAR para confirmar" name="confirm" required autoComplete="off" />
      )}
      <ErrorMessage error={state.error} data-testid="delete-account-error" />
      <SubmitButton className="w-full" data-testid="delete-account-button">
        Eliminar mi cuenta para siempre
      </SubmitButton>
    </form>
  )
}
