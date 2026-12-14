"use client"

import { useActionState, useEffect, useRef } from "react"

import type { ActionState } from "../actions"

type Props = {
  action: (state: ActionState, formData: FormData) => Promise<ActionState>
  children: React.ReactNode
  submit?: string
  /** Pregunta antes de mandar (para borrar, devolver o cancelar) */
  confirm?: string
  /** Vacia el formulario cuando sale bien (para altas) */
  resetOnOk?: boolean
  className?: string
  danger?: boolean
  compact?: boolean
}

/** Formulario del panel: manda la accion del servidor y muestra el resultado. */
export function ActionForm({
  action,
  children,
  submit = "Guardar",
  confirm,
  resetOnOk,
  className,
  danger,
  compact,
}: Props) {
  const [state, formAction, pending] = useActionState(action, null)
  const ref = useRef<HTMLFormElement>(null)

  useEffect(() => {
    if (state?.ok && resetOnOk) ref.current?.reset()
  }, [state, resetOnOk])

  return (
    <form
      ref={ref}
      action={formAction}
      className={className ?? (compact ? "inline-flex items-center gap-2" : "flex flex-col gap-3")}
      onSubmit={(e) => {
        if (confirm && !window.confirm(confirm)) e.preventDefault()
      }}
    >
      {children}
      <div className={compact ? "inline-flex items-center gap-2" : "flex flex-wrap items-center gap-3"}>
        <button type="submit" disabled={pending} className={danger ? "adm-btn adm-btn-danger" : "adm-btn"}>
          {pending ? "Un momento…" : submit}
        </button>
        {state?.error && (
          <span role="alert" className="text-sm text-red-700">
            {state.error}
          </span>
        )}
        {state?.ok && !compact && <span className="text-sm text-green-700">{state.ok}</span>}
      </div>
      {state?.ok && compact && <span className="sr-only">{state.ok}</span>}
      {state?.text && (
        <div className="whitespace-pre-wrap rounded-rounded bg-grey-5 p-4 text-sm leading-relaxed">{state.text}</div>
      )}
    </form>
  )
}
