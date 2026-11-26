"use client"

import { useSearchParams } from "next/navigation"
import { useEffect, useState, useTransition } from "react"

import { getFeatures, startGoogleLogin } from "@lib/data/google-auth"

const GoogleG = () => (
  <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden>
    <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.5l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z" />
    <path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.6 5.9c4.4-4.1 7-10.1 7-17.6z" />
    <path fill="#FBBC05" d="M10.5 28.7c-.5-1.4-.8-3-.8-4.7s.3-3.3.8-4.7l-7.9-6.1C.9 16.4 0 20.1 0 24s.9 7.6 2.6 10.8l7.9-6.1z" />
    <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.6-5.9c-2.1 1.4-4.9 2.3-8.3 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z" />
  </svg>
)

type Props = {
  /** Ruta de la tienda a la que volver después de ingresar (por defecto, la cuenta) */
  returnTo?: string
  /** Sin la línea «o con tu email», cuando Google es la única forma de ingresar */
  only?: boolean
}

/** «Continuar con Google»: aparece solo si el backend tiene el ingreso con Google activado. */
const GoogleButton = ({ returnTo, only = false }: Props) => {
  const [enabled, setEnabled] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  const failed = useSearchParams().get("google") === "error"

  useEffect(() => {
    let alive = true
    getFeatures().then((f) => alive && setEnabled(f.google_login))
    return () => {
      alive = false
    }
  }, [])

  if (!enabled) {
    return null
  }

  const go = () => {
    setError(null)
    startTransition(async () => {
      const result = await startGoogleLogin(returnTo)
      if ("url" in result) {
        window.location.href = result.url
      } else {
        setError(result.error)
      }
    })
  }

  return (
    <div className="w-full flex flex-col gap-y-3 mb-6" data-testid="google-login">
      <button
        type="button"
        onClick={go}
        disabled={pending}
        className="flex w-full items-center justify-center gap-3 rounded-full border border-ui-border-strong bg-white px-4 py-3 font-semibold hover:bg-ui-bg-subtle disabled:opacity-60"
      >
        <GoogleG />
        {pending ? "Conectando con Google…" : "Continuar con Google"}
      </button>
      {(error || failed) && (
        <p className="text-small-regular text-ui-fg-error text-center" role="alert">
          {error ?? "No pudimos ingresar con Google. Probá de nuevo."}
        </p>
      )}
      {!only && (
        <div className="flex items-center gap-3 text-small-regular text-ui-fg-muted" aria-hidden>
          <span className="h-px flex-1 bg-ui-border-base" />o con tu email
          <span className="h-px flex-1 bg-ui-border-base" />
        </div>
      )}
    </div>
  )
}

export default GoogleButton
