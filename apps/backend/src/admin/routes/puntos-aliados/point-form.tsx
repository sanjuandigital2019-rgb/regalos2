import { Button, Drawer, Input, Label, Switch, Text, Textarea, toast } from "@medusajs/ui"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { FormEvent, useState } from "react"
import { HoursEditor } from "../../components/hours-editor"
import { PointMap } from "../../components/point-map"
import { errorMessage, sdk } from "../../lib/sdk"
import { OpeningHour, PartnerPoint } from "../../lib/types"

type Props = {
  point: PartnerPoint | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

type FormState = {
  name: string
  address_1: string
  city: string
  latitude: number | null
  longitude: number | null
  prep_capacity_per_window: string
  prep_time_minutes: string
  contact_name: string
  contact_phone: string
  notes: string
  is_active: boolean
  opening_hours: OpeningHour[]
}

const DEFAULT_HOURS: OpeningHour[] = [1, 2, 3, 4, 5, 6].map((weekday) => ({
  weekday,
  opens_at: "09:00",
  closes_at: "20:00",
}))

function initialState(point: PartnerPoint | null): FormState {
  return {
    name: point?.name ?? "",
    address_1: point?.stock_location?.address?.address_1 ?? "",
    city: point?.stock_location?.address?.city ?? "Ciudad Autónoma de Buenos Aires",
    latitude: point?.latitude ?? null,
    longitude: point?.longitude ?? null,
    prep_capacity_per_window: String(point?.prep_capacity_per_window ?? 10),
    prep_time_minutes: String(point?.prep_time_minutes ?? 30),
    contact_name: point?.contact_name ?? "",
    contact_phone: point?.contact_phone ?? "",
    notes: point?.notes ?? "",
    is_active: point?.is_active ?? true,
    opening_hours: point?.opening_hours ?? DEFAULT_HOURS,
  }
}

/** Alta y edicion de un punto aliado. */
export const PointForm = ({ point, open, onOpenChange }: Props) => {
  const [state, setState] = useState<FormState>(() => initialState(point))
  const queryClient = useQueryClient()
  const set = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setState((s) => ({ ...s, [key]: value }))

  const mutation = useMutation({
    mutationFn: async () => {
      const body = {
        name: state.name.trim(),
        address: { address_1: state.address_1.trim(), city: state.city.trim(), country_code: "AR" },
        latitude: state.latitude,
        longitude: state.longitude,
        prep_capacity_per_window: Number(state.prep_capacity_per_window),
        prep_time_minutes: Number(state.prep_time_minutes),
        contact_name: state.contact_name.trim() || null,
        contact_phone: state.contact_phone.trim() || null,
        notes: state.notes.trim() || null,
        is_active: state.is_active,
        opening_hours: state.opening_hours.map(({ weekday, opens_at, closes_at }) => ({
          weekday,
          opens_at,
          closes_at,
        })),
      }
      return sdk.client.fetch(point ? `/admin/partner-points/${point.id}` : "/admin/partner-points", {
        method: "POST",
        body,
      })
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["partner-points"] })
      queryClient.invalidateQueries({ queryKey: ["stock"] })
      toast.success(point ? "Punto actualizado" : "Punto creado", {
        description: point
          ? undefined
          : "Ya tiene su ubicación de stock y su opción de envío. Cargale stock desde Stock por punto.",
      })
      onOpenChange(false)
    },
    onError: (error) => toast.error("No se pudo guardar", { description: errorMessage(error) }),
  })

  const missingLocation = state.latitude === null || state.longitude === null
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (missingLocation) {
      toast.error("Falta la ubicación", { description: "Marcá el punto en el mapa." })
      return
    }
    mutation.mutate()
  }

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <Drawer.Content className="max-w-2xl">
        <form onSubmit={submit} className="flex h-full flex-col">
          <Drawer.Header>
            <Drawer.Title>{point ? `Editar ${point.name}` : "Nuevo punto aliado"}</Drawer.Title>
          </Drawer.Header>
          <Drawer.Body className="flex flex-col gap-y-6 overflow-y-auto">
            <section className="grid grid-cols-2 gap-4">
              <div className="col-span-2 flex flex-col gap-y-1">
                <Label htmlFor="name">Nombre</Label>
                <Input id="name" required value={state.name} onChange={(e) => set("name", e.target.value)} placeholder="Punto Palermo" />
              </div>
              <div className="flex flex-col gap-y-1">
                <Label htmlFor="address">Dirección</Label>
                <Input id="address" required value={state.address_1} onChange={(e) => set("address_1", e.target.value)} placeholder="Av. Santa Fe 3200" />
              </div>
              <div className="flex flex-col gap-y-1">
                <Label htmlFor="city">Ciudad</Label>
                <Input id="city" required value={state.city} onChange={(e) => set("city", e.target.value)} />
              </div>
            </section>

            <section className="flex flex-col gap-y-2">
              <Label>Ubicación en el mapa</Label>
              <PointMap
                latitude={state.latitude}
                longitude={state.longitude}
                address={`${state.address_1}, ${state.city}`}
                onChange={(latitude, longitude) => setState((s) => ({ ...s, latitude, longitude }))}
              />
            </section>

            <section className="grid grid-cols-2 gap-4">
              <div className="flex flex-col gap-y-1">
                <Label htmlFor="capacity">Pedidos por franja</Label>
                <Input id="capacity" type="number" min={0} required value={state.prep_capacity_per_window} onChange={(e) => set("prep_capacity_per_window", e.target.value)} />
                <Text size="xsmall" className="text-ui-fg-subtle">Cuántos pedidos puede preparar en cada franja de entrega.</Text>
              </div>
              <div className="flex flex-col gap-y-1">
                <Label htmlFor="prep">Minutos de preparación</Label>
                <Input id="prep" type="number" min={0} required value={state.prep_time_minutes} onChange={(e) => set("prep_time_minutes", e.target.value)} />
                <Text size="xsmall" className="text-ui-fg-subtle">Lo que tarda en armar un pedido desde que lo recibe.</Text>
              </div>
            </section>

            <section className="flex flex-col gap-y-2">
              <Label>Horarios de atención</Label>
              <HoursEditor value={state.opening_hours} onChange={(hours) => set("opening_hours", hours)} />
            </section>

            <section className="grid grid-cols-2 gap-4">
              <div className="flex flex-col gap-y-1">
                <Label htmlFor="contact">Contacto</Label>
                <Input id="contact" value={state.contact_name} onChange={(e) => set("contact_name", e.target.value)} placeholder="Nombre de quien atiende" />
              </div>
              <div className="flex flex-col gap-y-1">
                <Label htmlFor="phone">Teléfono</Label>
                <Input id="phone" value={state.contact_phone} onChange={(e) => set("contact_phone", e.target.value)} placeholder="11 5555-5555" />
              </div>
              <div className="col-span-2 flex flex-col gap-y-1">
                <Label htmlFor="notes">Notas para el Guardián</Label>
                <Textarea id="notes" value={state.notes} onChange={(e) => set("notes", e.target.value)} placeholder="Por ejemplo: retirar por la puerta lateral" />
              </div>
            </section>

            <section className="flex items-center gap-x-3">
              <Switch id="active" checked={state.is_active} onCheckedChange={(checked) => set("is_active", checked)} />
              <div>
                <Label htmlFor="active">Activo</Label>
                <Text size="xsmall" className="text-ui-fg-subtle">
                  Un punto inactivo no recibe pedidos, pero conserva su stock y su historial.
                </Text>
              </div>
            </section>
          </Drawer.Body>
          <Drawer.Footer>
            <Drawer.Close asChild>
              <Button type="button" variant="secondary">Cancelar</Button>
            </Drawer.Close>
            <Button type="submit" isLoading={mutation.isPending}>
              {point ? "Guardar cambios" : "Crear punto"}
            </Button>
          </Drawer.Footer>
        </form>
      </Drawer.Content>
    </Drawer>
  )
}
