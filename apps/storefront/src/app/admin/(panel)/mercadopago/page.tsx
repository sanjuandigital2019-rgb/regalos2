import { baseUrl } from "@server/checkout/mercadopago"
import { linkedAccount, mpCallbackUrl, mpLinkEnabled } from "@server/checkout/mp-account"
import { db } from "@server/db"
import { ActionForm } from "../../_components/action-form"
import { staffPage } from "../../_components/guard"
import { Badge, Card, dateTime, PageTitle } from "../../_components/ui"
import { linkMercadoPago, unlinkMercadoPago } from "../../actions"

const RESULTS: Record<string, { ok?: boolean; text: string }> = {
  vinculada: { ok: true, text: "Cuenta vinculada. Las próximas ventas se cobran ahí." },
  cancelada: { text: "No se autorizó la cuenta. Podés probar de nuevo." },
  vencida: { text: "La vinculación venció. Tocá de nuevo el botón." },
  cuenta: { text: "Tiene que ser una cuenta real de Mercado Pago Argentina." },
  error: { text: "Mercado Pago no confirmó la vinculación. Probá de nuevo." },
}

export default async function MercadoPagoPage({ searchParams }: { searchParams: Promise<{ estado?: string }> }) {
  await staffPage()
  const { estado } = await searchParams
  const result = estado && Object.hasOwn(RESULTS, estado) ? RESULTS[estado] : null
  const account = await linkedAccount(db())
  const enabled = mpLinkEnabled()
  const fixedToken = !!process.env.MERCADOPAGO_ACCESS_TOKEN?.trim()
  const charging = !!account?.usable || fixedToken

  const checks = [
    { ok: charging, label: "Cobrar con Mercado Pago", missing: "Vinculá una cuenta." },
    {
      ok: !!process.env.GOOGLE_MAPS_API_KEY,
      label: "Calcular el envío con la dirección (Google Maps)",
      missing: "Falta GOOGLE_MAPS_API_KEY: sin esto nadie puede llegar al pago.",
    },
    {
      ok: !!process.env.RESEND_API_KEY && !!process.env.RESEND_FROM,
      label: "Mandar mails (Resend)",
      missing: "Faltan RESEND_API_KEY y RESEND_FROM: se puede vender, pero no sale la confirmación por mail.",
    },
  ]

  return (
    <>
      <PageTitle title="Mercado Pago" />
      {result && (
        <p
          role={result.ok ? "status" : "alert"}
          className={`mb-6 rounded-rounded p-4 text-sm ${
            result.ok ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"
          }`}
        >
          {result.text}
        </p>
      )}

      <Card title="Cuenta que cobra">
        {account ? (
          <div className="mb-4 flex flex-col gap-1 text-sm text-grey-70">
            <p className="flex flex-wrap items-center gap-2">
              <span className="font-medium text-grey-90">{account.nickname ?? `Cuenta ${account.userId}`}</span>
              {account.usable ? (
                <Badge tone="green">Vinculada</Badge>
              ) : (
                <Badge tone="red">Hay que vincularla de nuevo</Badge>
              )}
            </p>
            <p>Número de cuenta: {account.userId}</p>
            <p>Vinculada el {dateTime(account.linkedAt)}. La conexión se renueva sola.</p>
          </div>
        ) : (
          <p className="mb-4 text-sm text-grey-60">
            {fixedToken
              ? "Hoy se cobra con el token cargado en el servidor. Si vinculás una cuenta, se usa esa."
              : "Todavía no hay una cuenta vinculada: la tienda no puede cobrar."}
          </p>
        )}

        {enabled ? (
          <div className="flex flex-wrap items-start gap-3">
            <ActionForm
              action={linkMercadoPago}
              submit={account ? "Vincular otra cuenta" : "Vincular con Mercado Pago"}
              confirm={account ? "¿Cambiar la cuenta que cobra? Las ventas nuevas van a la que elijas." : undefined}
              compact
            >
              {null}
            </ActionForm>
            {account && (
              <ActionForm
                action={unlinkMercadoPago}
                submit="Desvincular"
                danger
                compact
                confirm="¿Desvincular la cuenta? La tienda deja de cobrar con ella, y las devoluciones de ventas anteriores se hacen desde Mercado Pago."
              >
                {null}
              </ActionForm>
            )}
          </div>
        ) : (
          <div className="text-sm text-grey-60">
            <p>
              Para activar el botón faltan MERCADOPAGO_CLIENT_ID y MERCADOPAGO_CLIENT_SECRET en Vercel. Salen de la
              aplicación creada en Mercado Pago Developers, que tiene que tener esta URL de redireccionamiento:
            </p>
            <code className="mt-2 block break-all rounded-rounded bg-grey-5 p-3 text-xs">
              {mpCallbackUrl(baseUrl())}
            </code>
          </div>
        )}
      </Card>

      <Card title="Qué hace falta para vender">
        <ul className="flex flex-col gap-3 text-sm">
          {checks.map((c) => (
            <li key={c.label} className="flex flex-wrap items-center gap-2">
              {c.ok ? <Badge tone="green">Listo</Badge> : <Badge tone="red">Falta</Badge>}
              <span className="text-grey-90">{c.label}</span>
              {!c.ok && <span className="text-grey-60">{c.missing}</span>}
            </li>
          ))}
        </ul>
      </Card>
    </>
  )
}
