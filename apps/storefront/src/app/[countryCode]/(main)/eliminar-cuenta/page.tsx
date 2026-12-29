import { Metadata } from "next"

import { retrieveCustomer } from "@lib/data/customer"
import DeleteAccount from "@modules/account/components/delete-account"
import LocalizedClientLink from "@modules/common/components/localized-client-link"

export const metadata: Metadata = {
  title: "Eliminar mi cuenta | RegalarIA",
  description: "Cómo borrar tu cuenta de RegalarIA y qué pasa con tus datos.",
}

type Props = { searchParams: Promise<{ listo?: string }> }

export default async function DeleteAccountPage({ searchParams }: Props) {
  const [{ listo }, customer] = await Promise.all([searchParams, retrieveCustomer()])
  return (
    <div className="content-container flex max-w-2xl flex-col gap-y-6 py-12">
      <h1 className="text-2xl-semi">Eliminar mi cuenta</h1>
      {listo && !customer ? (
        <p role="status" className="rounded-rounded bg-green-50 p-4 text-green-800">
          Tu cuenta de RegalarIA quedó eliminada.
        </p>
      ) : (
        <>
          <div className="text-base-regular flex flex-col gap-y-3">
            <p>
              Se borran para siempre tu nombre, email, teléfono, contraseña, direcciones guardadas, personas y fechas
              importantes. No se puede deshacer.
            </p>
            <p>
              Los pedidos que ya hiciste se conservan sin estar unidos a una cuenta, con el email y los datos de entrega que
              cargaste en cada uno: hacen falta para entregarlos, hacer devoluciones y cumplir con las obligaciones
              contables. Si tenés una entrega en camino, te va a llegar igual.
            </p>
          </div>
          {customer ? (
            <>
              <p className="text-base-regular">
                Vas a eliminar la cuenta <strong>{customer.email}</strong>.
              </p>
              <DeleteAccount hasPassword={!!customer.has_password} />
            </>
          ) : (
            <p className="text-base-regular">
              Para eliminarla,{" "}
              <LocalizedClientLink href="/account" className="underline">
                ingresá a tu cuenta
              </LocalizedClientLink>
              , abrí <strong>Perfil</strong> y tocá <strong>Eliminar mi cuenta</strong>.
            </p>
          )}
        </>
      )}
    </div>
  )
}
