"use client"

import React, { useActionState, useEffect } from "react"

import { changePassword } from "@lib/data/customer"
import { HttpTypes } from "@lib/store-types"
import Input from "@modules/common/components/input"
import AccountInfo from "../account-info"

type MyInformationProps = {
  customer: HttpTypes.StoreCustomer
}

const ProfilePassword: React.FC<MyInformationProps> = () => {
  const [successState, setSuccessState] = React.useState(false)
  const [state, formAction] = useActionState(changePassword, { success: false, error: null })

  useEffect(() => {
    setSuccessState(state.success)
  }, [state])

  return (
    <form action={formAction} onReset={() => setSuccessState(false)} className="w-full">
      <AccountInfo
        label="Contraseña"
        currentInfo={<span>Por seguridad la contraseña no se muestra</span>}
        isSuccess={successState}
        isError={!!state.error}
        errorMessage={state.error ?? undefined}
        clearState={() => setSuccessState(false)}
        data-testid="account-password-editor"
      >
        <div className="grid grid-cols-2 gap-4">
          <Input
            label="Contraseña actual"
            name="old_password"
            required
            type="password"
            autoComplete="current-password"
            data-testid="old-password-input"
          />
          <Input
            label="Contraseña nueva (10 caracteres o más)"
            type="password"
            name="new_password"
            required
            minLength={10}
            autoComplete="new-password"
            data-testid="new-password-input"
          />
          <Input
            label="Confirmar contraseña"
            type="password"
            name="confirm_password"
            required
            minLength={10}
            autoComplete="new-password"
            data-testid="confirm-password-input"
          />
        </div>
      </AccountInfo>
    </form>
  )
}

export default ProfilePassword
