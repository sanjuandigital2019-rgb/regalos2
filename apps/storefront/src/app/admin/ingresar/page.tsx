import Link from "next/link"

import { redirect } from "next/navigation"

import { currentStaff } from "@server/auth/current"
import { ActionForm } from "../_components/action-form"
import { Field } from "../_components/ui"
import { staffForgot, staffLogin } from "../actions"

export const dynamic = "force-dynamic"

export default async function AdminLogin({ searchParams }: { searchParams: Promise<{ olvide?: string }> }) {
  if (await currentStaff()) redirect("/admin")
  const forgot = (await searchParams).olvide === "1"
  return (
    <div className="mx-auto flex min-h-screen max-w-sm flex-col justify-center px-6">
      <h1 className="mb-1 font-display text-3xl text-grey-90">RegalarIA</h1>
      <p className="mb-6 text-sm text-grey-50">
        {forgot ? "Te mandamos un link para elegir una contraseña nueva." : "Panel del equipo"}
      </p>
      {forgot ? (
        <ActionForm action={staffForgot} submit="Mandar el link">
          <Field label="Email">
            <input name="email" type="email" required autoComplete="email" className="adm-input" />
          </Field>
        </ActionForm>
      ) : (
        <ActionForm action={staffLogin} submit="Ingresar">
          <Field label="Email">
            <input name="email" type="email" required autoComplete="email" className="adm-input" />
          </Field>
          <Field label="Contraseña">
            <input name="password" type="password" required autoComplete="current-password" className="adm-input" />
          </Field>
        </ActionForm>
      )}
      <Link href={forgot ? "/admin/ingresar" : "/admin/ingresar?olvide=1"} className="adm-link mt-6 text-sm">
        {forgot ? "Volver a ingresar" : "Me olvidé la contraseña"}
      </Link>
    </div>
  )
}
