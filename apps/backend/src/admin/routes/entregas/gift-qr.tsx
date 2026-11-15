import { Button, Text, toast } from "@medusajs/ui"
import { useQuery } from "@tanstack/react-query"
import { errorMessage, sdk } from "../../lib/sdk"

type Props = { deliveryId: string; orderNumber: number | string | null }

/**
 * QR del regalo: se imprime y se pega en la caja. Quien recibe el regalo lo
 * escanea y ve la dedicatoria y el contenido, sin precios.
 */
export const GiftQr = ({ deliveryId, orderNumber }: Props) => {
  const { data, isLoading, isError } = useQuery({
    queryKey: ["gift-qr", deliveryId],
    queryFn: () => sdk.client.fetch<{ url: string; svg: string }>(`/admin/deliveries/${deliveryId}/gift-qr`),
    staleTime: Infinity,
  })

  const print = () => {
    if (!data) {
      return
    }
    const win = window.open("", "_blank", "width=420,height=560")
    if (!win) {
      toast.error("No se pudo abrir la impresión", { description: "Permití las ventanas emergentes de este sitio." })
      return
    }
    win.document.write(`<!doctype html><html lang="es"><head><meta charset="utf-8"><title>QR del pedido ${orderNumber ?? ""}</title>
<style>
  body{margin:0;font-family:system-ui,sans-serif;text-align:center;color:#13201a}
  .card{width:300px;margin:24px auto;padding:20px;border:2px solid #1e6b45;border-radius:18px}
  .name{font-weight:800;font-size:22px;letter-spacing:-.02em}.name b{color:#1e6b45}
  svg{width:240px;height:240px;margin:10px 0}
  p{margin:4px 0;font-size:14px}.small{font-size:11px;color:#56635c}
  @media print{.card{margin:0 auto}}
</style></head><body><div class="card">
  <div class="name">Regalar<b>IA</b></div>
  ${data.svg}
  <p><b>Escaneá y leé tu dedicatoria</b></p>
  <p class="small">Pedido #${orderNumber ?? ""}</p>
</div><script>window.onload=function(){window.print()}</script></body></html>`)
    win.document.close()
  }

  return (
    <div className="flex items-start gap-x-4">
      {isLoading && <Text size="small" className="text-ui-fg-subtle">Generando el QR…</Text>}
      {isError && (
        <Text size="small" className="text-ui-fg-error">
          {errorMessage(new Error("No se pudo generar el QR"))}
        </Text>
      )}
      {data && (
        <>
          <div className="h-32 w-32 shrink-0 rounded-lg border bg-white p-1" dangerouslySetInnerHTML={{ __html: data.svg }} />
          <div className="flex flex-col gap-y-2">
            <Text size="small" className="text-ui-fg-subtle">
              Imprimilo y pegalo en la caja. Quien reciba el regalo ve la dedicatoria y lo que hay adentro, sin precios.
            </Text>
            <div className="flex flex-wrap gap-x-4">
              <div>
                <Button size="small" variant="secondary" onClick={print}>Imprimir QR</Button>
              </div>
              <a className="txt-compact-small self-center text-ui-fg-interactive" href={data.url} target="_blank" rel="noreferrer">
                Ver la página del regalo
              </a>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
