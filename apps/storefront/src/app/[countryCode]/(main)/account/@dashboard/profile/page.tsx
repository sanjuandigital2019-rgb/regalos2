import { Metadata } from "next"

import ProfilePhone from "@modules/account//components/profile-phone"
import ProfileEmail from "@modules/account/components/profile-email"
import ProfileName from "@modules/account/components/profile-name"
import ProfilePassword from "@modules/account/components/profile-password"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { notFound } from "next/navigation"
import { retrieveCustomer } from "@lib/data/customer"

export const metadata: Metadata = {
  title: "Perfil | RegalarIA",
  description: "Mirá y editá tu perfil.",
}

export default async function Profile() {
  const customer = await retrieveCustomer()

  if (!customer) {
    notFound()
  }

  return (
    <div className="w-full" data-testid="profile-page-wrapper">
      <div className="mb-8 flex flex-col gap-y-4">
        <h1 className="text-2xl-semi">Perfil</h1>
        <p className="text-base-regular">
          Tus datos y tu contraseña. El email es el de la cuenta y no se puede cambiar.
        </p>
      </div>
      <div className="flex flex-col gap-y-8 w-full">
        <ProfileName customer={customer} />
        <Divider />
        <ProfileEmail customer={customer} />
        <Divider />
        <ProfilePhone customer={customer} />
        <Divider />
        {customer.has_password && (
          <>
            <ProfilePassword customer={customer} />
            <Divider />
          </>
        )}
        <LocalizedClientLink
          href="/eliminar-cuenta"
          className="text-small-regular text-ui-fg-error underline"
          data-testid="delete-account-link"
        >
          Eliminar mi cuenta
        </LocalizedClientLink>
      </div>
    </div>
  )
}

const Divider = () => {
  return <div className="w-full h-px bg-ui-bg-component-hover" />
}
