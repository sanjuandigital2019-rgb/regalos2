import Link from "next/link"

import { ActionForm } from "../_components/action-form"
import { Field } from "../_components/ui"
import { staffReset } from "../actions"

export default async function AdminNewPassword({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token = "" } = await searchParams
  return (
    <div className="mx-auto flex min-h-screen max-w-sm flex-col justify-center px-6">
      <h1 className="mb-6 font-display text-3xl text-grey-90">Contraseña nueva</h1>
      <ActionForm action={staffReset} submit="Guardar">
        <input type="hidden" name="token" value={token} />
        <Field label="Contraseña nueva" hint="Al menos 10 caracteres.">
          <input
            name="password"
            type="password"
            required
            minLength={10}
            autoComplete="new-password"
            className="adm-input"
          />
        </Field>
        <Field label="Repetila">
          <input
            name="confirm"
            type="password"
            required
            minLength={10}
            autoComplete="new-password"
            className="adm-input"
          />
        </Field>
      </ActionForm>
      <Link href="/admin/ingresar" className="adm-link mt-6 text-sm">
        Ir a ingresar
      </Link>
    </div>
  )
}
