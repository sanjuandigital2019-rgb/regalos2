import { Button, Drawer, Label, RadioGroup, Text, Textarea, toast } from "@medusajs/ui"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { FormEvent, useState } from "react"
import { errorMessage, sdk } from "../../lib/sdk"
import { StockOverview } from "../../lib/types"
import { emptyLine, ItemLine, ItemLines, toApiItems } from "./item-lines"
import { LocationSelect } from "./location-select"

export type AdjustPreset = {
  location_id: string
  lines: ItemLine[]
}

type Props = {
  overview: StockOverview
  preset?: AdjustPreset | null
  onClose: () => void
}

/** Ingreso de mercaderia o ajuste de stock en un punto. */
export const AdjustDrawer = ({ overview, preset, onClose }: Props) => {
  const [locationId, setLocationId] = useState(preset?.location_id ?? "")
  const [kind, setKind] = useState<"entry" | "adjustment">("entry")
  const [lines, setLines] = useState<ItemLine[]>(preset?.lines ?? [emptyLine(true)])
  const [note, setNote] = useState("")
  const queryClient = useQueryClient()

  const mutation = useMutation({
    mutationFn: (body: object) => sdk.client.fetch("/admin/stock/adjust", { method: "POST", body }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["stock"] })
      toast.success(kind === "entry" ? "Ingreso registrado" : "Ajuste registrado")
      onClose()
    },
    onError: (error) => toast.error("No se pudo guardar", { description: errorMessage(error) }),
  })

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!locationId) {
      toast.error("Elegí el punto")
      return
    }
    const parsed = toApiItems(lines, true)
    if ("error" in parsed) {
      toast.error(parsed.error)
      return
    }
    mutation.mutate({ location_id: locationId, kind, items: parsed.items, note: note.trim() || null })
  }

  return (
    <Drawer open onOpenChange={(open) => !open && onClose()}>
      <Drawer.Content className="max-w-xl">
        <form onSubmit={submit} className="flex h-full flex-col">
          <Drawer.Header>
            <Drawer.Title>Ingresar o ajustar stock</Drawer.Title>
          </Drawer.Header>
          <Drawer.Body className="flex flex-col gap-y-6 overflow-y-auto">
            <div className="flex flex-col gap-y-1">
              <Label>Punto</Label>
              <LocationSelect locations={overview.locations} value={locationId} onChange={setLocationId} />
            </div>
            <div className="flex flex-col gap-y-2">
              <Label>Tipo de movimiento</Label>
              <RadioGroup value={kind} onValueChange={(v) => setKind(v as "entry" | "adjustment")}>
                <div className="flex items-start gap-x-2">
                  <RadioGroup.Item value="entry" id="kind-entry" />
                  <div>
                    <Label htmlFor="kind-entry">Ingreso</Label>
                    <Text size="xsmall" className="text-ui-fg-subtle">Llegó mercadería al punto.</Text>
                  </div>
                </div>
                <div className="flex items-start gap-x-2">
                  <RadioGroup.Item value="adjustment" id="kind-adjustment" />
                  <div>
                    <Label htmlFor="kind-adjustment">Ajuste</Label>
                    <Text size="xsmall" className="text-ui-fg-subtle">
                      Corrección por conteo, rotura o pérdida. Con &quot;Sumar&quot; podés usar números negativos.
                    </Text>
                  </div>
                </div>
              </RadioGroup>
            </div>
            <div className="flex flex-col gap-y-2">
              <Label>Productos</Label>
              <ItemLines items={overview.items} lines={lines} onChange={setLines} withMode locationId={locationId} />
            </div>
            <div className="flex flex-col gap-y-1">
              <Label htmlFor="note">Nota</Label>
              <Textarea id="note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Remito, motivo del ajuste…" />
            </div>
          </Drawer.Body>
          <Drawer.Footer>
            <Button type="button" variant="secondary" onClick={onClose}>Cancelar</Button>
            <Button type="submit" isLoading={mutation.isPending}>Guardar</Button>
          </Drawer.Footer>
        </form>
      </Drawer.Content>
    </Drawer>
  )
}
