import { Button, Drawer, Label, Text, Textarea, toast } from "@medusajs/ui"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { FormEvent, useState } from "react"
import { errorMessage, sdk } from "../../lib/sdk"
import { StockOverview } from "../../lib/types"
import { emptyLine, ItemLine, ItemLines, toApiItems } from "./item-lines"
import { LocationSelect } from "./location-select"

/** Transferencia de stock disponible entre dos puntos. */
export const TransferDrawer = ({ overview, onClose }: { overview: StockOverview; onClose: () => void }) => {
  const [from, setFrom] = useState("")
  const [to, setTo] = useState("")
  const [lines, setLines] = useState<ItemLine[]>([emptyLine()])
  const [note, setNote] = useState("")
  const queryClient = useQueryClient()

  const mutation = useMutation({
    mutationFn: (body: object) => sdk.client.fetch("/admin/stock/transfer", { method: "POST", body }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["stock"] })
      toast.success("Transferencia registrada")
      onClose()
    },
    onError: (error) => toast.error("No se pudo transferir", { description: errorMessage(error) }),
  })

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!from || !to) {
      toast.error("Elegí el punto de origen y el de destino")
      return
    }
    const parsed = toApiItems(lines, false)
    if ("error" in parsed) {
      toast.error(parsed.error)
      return
    }
    mutation.mutate({ from_location_id: from, to_location_id: to, items: parsed.items, note: note.trim() || null })
  }

  return (
    <Drawer open onOpenChange={(open) => !open && onClose()}>
      <Drawer.Content className="max-w-xl">
        <form onSubmit={submit} className="flex h-full flex-col">
          <Drawer.Header>
            <Drawer.Title>Transferir entre puntos</Drawer.Title>
          </Drawer.Header>
          <Drawer.Body className="flex flex-col gap-y-6 overflow-y-auto">
            <div className="grid grid-cols-2 gap-4">
              <div className="flex flex-col gap-y-1">
                <Label>Desde</Label>
                <LocationSelect locations={overview.locations} value={from} onChange={setFrom} exclude={to} />
              </div>
              <div className="flex flex-col gap-y-1">
                <Label>Hacia</Label>
                <LocationSelect locations={overview.locations} value={to} onChange={setTo} exclude={from} />
              </div>
            </div>
            <div className="flex flex-col gap-y-2">
              <Label>Productos</Label>
              <Text size="xsmall" className="text-ui-fg-subtle">
                Solo se puede transferir lo disponible: el stock reservado por pedidos queda en el origen.
              </Text>
              <ItemLines items={overview.items} lines={lines} onChange={setLines} locationId={from} />
            </div>
            <div className="flex flex-col gap-y-1">
              <Label htmlFor="note">Nota</Label>
              <Textarea id="note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Quién lo lleva, motivo…" />
            </div>
          </Drawer.Body>
          <Drawer.Footer>
            <Button type="button" variant="secondary" onClick={onClose}>Cancelar</Button>
            <Button type="submit" isLoading={mutation.isPending}>Transferir</Button>
          </Drawer.Footer>
        </form>
      </Drawer.Content>
    </Drawer>
  )
}
