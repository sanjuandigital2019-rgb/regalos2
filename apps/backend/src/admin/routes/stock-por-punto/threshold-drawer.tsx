import { Button, Drawer, Input, Label, Select, Text, toast } from "@medusajs/ui"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { FormEvent, useState } from "react"
import { errorMessage, sdk } from "../../lib/sdk"
import { StockItemRow, StockOverview } from "../../lib/types"

const ALL = "__all__"

/** Minimo y objetivo de reposicion de un producto, general o por punto. */
export const ThresholdDrawer = ({
  overview,
  item,
  onClose,
}: {
  overview: StockOverview
  item: StockItemRow
  onClose: () => void
}) => {
  const [location, setLocation] = useState(ALL)
  const current =
    location === ALL
      ? item.default_threshold
      : item.levels[location]?.min_quantity !== null
        ? { min_quantity: item.levels[location].min_quantity!, target_quantity: item.levels[location].target_quantity! }
        : null
  const [min, setMin] = useState(String(item.default_threshold?.min_quantity ?? ""))
  const [target, setTarget] = useState(String(item.default_threshold?.target_quantity ?? ""))
  const queryClient = useQueryClient()

  const mutation = useMutation({
    mutationFn: (body: object) => sdk.client.fetch("/admin/stock/thresholds", { method: "POST", body }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["stock"] })
      toast.success("Reposición actualizada")
      onClose()
    },
    onError: (error) => toast.error("No se pudo guardar", { description: errorMessage(error) }),
  })

  const changeLocation = (value: string) => {
    setLocation(value)
    const t =
      value === ALL
        ? item.default_threshold
        : { min_quantity: item.levels[value]?.min_quantity, target_quantity: item.levels[value]?.target_quantity }
    setMin(t?.min_quantity !== null && t?.min_quantity !== undefined ? String(t.min_quantity) : "")
    setTarget(t?.target_quantity !== null && t?.target_quantity !== undefined ? String(t.target_quantity) : "")
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const minQ = Number(min)
    const targetQ = Number(target || min)
    if (!Number.isInteger(minQ) || minQ < 0 || !Number.isInteger(targetQ) || targetQ < minQ) {
      toast.error("Revisá los valores", { description: "El objetivo tiene que ser igual o mayor al mínimo." })
      return
    }
    mutation.mutate({
      inventory_item_id: item.id,
      location_id: location === ALL ? null : location,
      min_quantity: minQ,
      target_quantity: targetQ,
    })
  }

  return (
    <Drawer open onOpenChange={(open) => !open && onClose()}>
      <Drawer.Content className="max-w-md">
        <form onSubmit={submit} className="flex h-full flex-col">
          <Drawer.Header>
            <Drawer.Title>Reposición de {item.title}</Drawer.Title>
          </Drawer.Header>
          <Drawer.Body className="flex flex-col gap-y-6">
            <Text size="small" className="text-ui-fg-subtle">
              Cuando lo disponible en un punto baja del mínimo, aparece en Reposición y llega un aviso a la
              campana. El objetivo es la cantidad a la que conviene reponer.
            </Text>
            <div className="flex flex-col gap-y-1">
              <Label>Aplica a</Label>
              <Select value={location} onValueChange={changeLocation}>
                <Select.Trigger>
                  <Select.Value />
                </Select.Trigger>
                <Select.Content>
                  <Select.Item value={ALL}>Todos los puntos (valor general)</Select.Item>
                  {overview.locations.map((l) => (
                    <Select.Item key={l.id} value={l.id}>
                      Solo {l.name}
                    </Select.Item>
                  ))}
                </Select.Content>
              </Select>
              {location !== ALL && !current && (
                <Text size="xsmall" className="text-ui-fg-subtle">Hoy usa el valor general.</Text>
              )}
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="flex flex-col gap-y-1">
                <Label htmlFor="min">Mínimo</Label>
                <Input id="min" type="number" min={0} required value={min} onChange={(e) => setMin(e.target.value)} />
              </div>
              <div className="flex flex-col gap-y-1">
                <Label htmlFor="target">Objetivo</Label>
                <Input id="target" type="number" min={0} value={target} onChange={(e) => setTarget(e.target.value)} />
              </div>
            </div>
            <Text size="xsmall" className="text-ui-fg-subtle">Mínimo 0 desactiva el aviso.</Text>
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
