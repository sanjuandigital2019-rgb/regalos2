"use client"

import { useActionState } from "react"

import { requestCustomerPasswordReset } from "@lib/data/customer"
import { LOGIN_VIEW } from "@modules/account/templates/login-template"
import ErrorMessage from "@modules/checkout/components/error-message"
import { SubmitButton } from "@modules/checkout/components/submit-button"
import Input from "@modules/common/components/input"

/** Pide el mail para elegir una contraseña nueva. */
const ForgotPassword = ({ setCurrentView }: { setCurrentView: (view: LOGIN_VIEW) => void }) => {
  const [state, formAction] = useActionState(requestCustomerPasswordReset, { sent: false, error: null })

  return (
    <div className="max-w-sm w-full flex flex-col items-center" data-testid="forgot-password-page">
      <h1 className="text-large-semi uppercase mb-6">Elegí otra contraseña</h1>
      {state.sent ? (
        <p className="text-center text-base-regular text-ui-fg-base mb-8" data-testid="forgot-password-sent">
          Si hay una cuenta con ese email, te mandamos un link para elegir una contraseña nueva. Vence en 30 minutos.
        </p>
      ) : (
        <>
          <p className="text-center text-base-regular text-ui-fg-base mb-8">
            Escribí el email de tu cuenta y te mandamos un link.
          </p>
          <form className="w-full" action={formAction}>
            <Input label="Email" name="email" type="email" autoComplete="email" required data-testid="email-input" />
            <ErrorMessage error={state.error} data-testid="forgot-password-error" />
            <SubmitButton className="w-full mt-6" data-testid="forgot-password-button">
              Mandarme el link
            </SubmitButton>
          </form>
        </>
      )}
      <button onClick={() => setCurrentView(LOGIN_VIEW.SIGN_IN)} className="underline text-small-regular mt-6">
        Volver a ingresar
      </button>
    </div>
  )
}

export default ForgotPassword
