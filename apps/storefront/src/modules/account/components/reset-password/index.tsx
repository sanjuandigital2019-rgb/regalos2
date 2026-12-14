"use client"

import { useActionState } from "react"

import { resetCustomerPassword } from "@lib/data/customer"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import ErrorMessage from "@modules/checkout/components/error-message"
import { SubmitButton } from "@modules/checkout/components/submit-button"
import Input from "@modules/common/components/input"

/** Elige la contraseña nueva con el link del mail. */
const ResetPasswordForm = ({ token }: { token: string }) => {
  const [state, formAction] = useActionState(resetCustomerPassword, { done: false, error: null })

  if (!token) {
    return <p className="text-base-regular">El link no es válido. Pedí uno nuevo desde Ingresar.</p>
  }

  return (
    <div className="max-w-sm w-full flex flex-col items-center" data-testid="reset-password-page">
      <h1 className="text-large-semi uppercase mb-6">Contraseña nueva</h1>
      {state.done ? (
        <p className="text-center text-base-regular">
          Listo, ya podés{" "}
          <LocalizedClientLink href="/account" className="underline">
            ingresar con tu contraseña nueva
          </LocalizedClientLink>
          .
        </p>
      ) : (
        <form className="w-full flex flex-col gap-y-2" action={formAction}>
          <input type="hidden" name="token" value={token} />
          <Input
            label="Contraseña nueva (10 caracteres o más)"
            name="password"
            type="password"
            autoComplete="new-password"
            minLength={10}
            required
          />
          <Input label="Repetila" name="confirm" type="password" autoComplete="new-password" minLength={10} required />
          <ErrorMessage error={state.error} data-testid="reset-password-error" />
          <SubmitButton className="w-full mt-4">Guardar contraseña</SubmitButton>
        </form>
      )}
    </div>
  )
}

export default ResetPasswordForm
