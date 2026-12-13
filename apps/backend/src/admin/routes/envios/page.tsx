import { defineRouteConfig } from "@medusajs/admin-sdk"
import { PencilSquare, Plus, Trash, TruckFast } from "@medusajs/icons"
import { Button, Container, Heading, IconButton, StatusBadge, Table, Text, toast } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { ReactNode, useState } from "react"
import { FieldSpec, RecordDrawer, useDeleteRecord, WEEKDAYS } from "../../components/record-drawer"
import { errorMessage, sdk } from "../../lib/sdk"

type Surcharge = {
  id: string
  label: string
  weekday: number | null
  holidays_only: boolean
  starts_at: string | null
  ends_at: string | null
  factor: number
}
type Rate = {
  id: string
  name: string
  base_amount: number
  per_km_amount: number
  split_surcharge_amount: number
  max_distance_km: number
  road_factor: number
  average_speed_kmh: number
  demand_threshold: number
  demand_factor: number
  round_to: number
  is_active: boolean
  surcharges: Surcharge[]
}
type Window = { id: string; label: string; starts_at: string; ends_at: string; sort_order: number; is_active: boolean }
type Holiday = { id: string; date: string; label: string }
type Settings = { rates: Rate[]; windows: Window[]; holidays: Holiday[] }

const KEY = "delivery-settings"
const money = (n: number) => `$ ${Math.round(n).toLocaleString("es-AR")}`

const RATE_FIELDS: FieldSpec[] = [
  { key: "name", label: "Nombre", type: "text", required: true },
  { key: "base_amount", label: "Base ($)", type: "number", required: true, hint: "Lo que cuesta cualquier envío." },
  { key: "per_km_amount", label: "Por km ($)", type: "number", required: true },
  { key: "split_surcharge_amount", label: "Recargo si sale de dos puntos ($)", type: "number" },
  { key: "max_distance_km", label: "Distancia máxima (km por calle)", type: "number", step: "0.1" },
  { key: "road_factor", label: "Factor calle / línea recta", type: "number", step: "0.05", hint: "1,3 = las calles suman 30% a la distancia en línea recta." },
  { key: "average_speed_kmh", label: "Velocidad promedio de la mensajería (km/h)", type: "number", step: "1" },
  { key: "demand_threshold", label: "Ocupación desde la que sube el precio (0 a 1)", type: "number", step: "0.05" },
  { key: "demand_factor", label: "Multiplicador por demanda", type: "number", step: "0.05" },
  { key: "round_to", label: "Redondear a ($)", type: "number" },
]
const SURCHARGE_FIELDS: FieldSpec[] = [
  { key: "label", label: "Nombre", type: "text", required: true },
  { key: "factor", label: "Multiplicador", type: "number", step: "0.05", required: true, hint: "1,3 = 30% más caro. Si aplican varios, se usa el mayor." },
  { key: "weekday", label: "Día", type: "weekday" },
  { key: "holidays_only", label: "Solo en feriados", type: "switch" },
  { key: "starts_at", label: "Desde (HH:MM)", type: "time", hint: "Vacío = todo el día." },
  { key: "ends_at", label: "Hasta (HH:MM)", type: "time" },
]
const WINDOW_FIELDS: FieldSpec[] = [
  { key: "label", label: "Nombre que ve el cliente", type: "text", required: true },
  { key: "starts_at", label: "Desde", type: "time", required: true },
  { key: "ends_at", label: "Hasta", type: "time", required: true },
  { key: "sort_order", label: "Orden", type: "number" },
  { key: "is_active", label: "Se ofrece en la tienda", type: "switch" },
]
const HOLIDAY_FIELDS: FieldSpec[] = [
  { key: "date", label: "Fecha", type: "date", required: true, createOnly: true },
  { key: "label", label: "Nombre", type: "text", required: true },
]

type Editing = { kind: "rate" | "surcharge" | "window" | "holiday"; record: Record<string, unknown> | null; rateId?: string }

const Section = ({ title, help, action, children }: { title: string; help: string; action: ReactNode; children: ReactNode }) => (
  <Container className="divide-y p-0">
    <div className="flex items-center justify-between px-6 py-4">
      <div>
        <Heading level="h2">{title}</Heading>
        <Text size="small" className="text-ui-fg-subtle">
          {help}
        </Text>
      </div>
      {action}
    </div>
    {children}
  </Container>
)

const EnviosPage = () => {
  const queryClient = useQueryClient()
  const [editing, setEditing] = useState<Editing | null>(null)
  const remove = useDeleteRecord([KEY])
  const { data, isLoading } = useQuery({
    queryKey: [KEY],
    queryFn: () => sdk.client.fetch<Settings>("/admin/delivery-settings"),
  })
  const activate = useMutation({
    mutationFn: (id: string) => sdk.client.fetch(`/admin/delivery-settings/rates/${id}/activate`, { method: "POST" }),
    onSuccess: () => {
      toast.success("Tarifa activada")
      queryClient.invalidateQueries({ queryKey: [KEY] })
    },
    onError: (e) => toast.error(errorMessage(e)),
  })
  const confirmDelete = (path: string, what: string) => {
    if (window.confirm(`¿Borrar ${what}?`)) remove.mutate(path)
  }

  const editButtons = (onEdit: () => void, onDelete: () => void, name: string) => (
    <div className="flex justify-end gap-1">
      <IconButton size="small" variant="transparent" aria-label={`Editar ${name}`} onClick={onEdit}>
        <PencilSquare />
      </IconButton>
      <IconButton size="small" variant="transparent" aria-label={`Borrar ${name}`} onClick={onDelete}>
        <Trash />
      </IconButton>
    </div>
  )

  if (isLoading || !data) {
    return (
      <Container>
        <Text size="small">Cargando…</Text>
      </Container>
    )
  }

  const drawer = editing && {
    rate: { title: editing.record ? "Editar tarifa" : "Nueva tarifa", fields: RATE_FIELDS, create: "/admin/delivery-settings/rates", update: (id: string) => `/admin/delivery-settings/rates/${id}` },
    surcharge: { title: editing.record ? "Editar recargo" : "Nuevo recargo", fields: SURCHARGE_FIELDS, create: `/admin/delivery-settings/rates/${editing.rateId}/surcharges`, update: (id: string) => `/admin/delivery-settings/surcharges/${id}` },
    window: { title: editing.record ? "Editar franja" : "Nueva franja", fields: WINDOW_FIELDS, create: "/admin/delivery-settings/windows", update: (id: string) => `/admin/delivery-settings/windows/${id}` },
    holiday: { title: editing.record ? "Editar feriado" : "Nuevo feriado", fields: HOLIDAY_FIELDS, create: "/admin/delivery-settings/holidays", update: (id: string) => `/admin/delivery-settings/holidays/${id}` },
  }[editing.kind]

  return (
    <div className="flex flex-col gap-4">
      <Section
        title="Tarifas de envío"
        help="Envío = (base + km × por km) × recargo de la franja × demanda. Cotiza la tarifa activa."
        action={
          <Button size="small" variant="secondary" onClick={() => setEditing({ kind: "rate", record: null })}>
            <Plus /> Nueva tarifa
          </Button>
        }
      >
        {data.rates.map((rate) => (
          <div key={rate.id} className="divide-y">
            <div className="flex items-center justify-between px-6 py-3">
              <div className="flex items-center gap-2">
                <Text weight="plus">{rate.name}</Text>
                <StatusBadge color={rate.is_active ? "green" : "grey"}>{rate.is_active ? "Activa" : "Inactiva"}</StatusBadge>
                <Text size="small" className="text-ui-fg-subtle">
                  {money(rate.base_amount)} + {money(rate.per_km_amount)}/km · hasta {rate.max_distance_km} km
                </Text>
              </div>
              <div className="flex gap-2">
                {!rate.is_active && (
                  <Button size="small" variant="secondary" isLoading={activate.isPending} onClick={() => activate.mutate(rate.id)}>
                    Activar
                  </Button>
                )}
                {editButtons(
                  () => setEditing({ kind: "rate", record: rate }),
                  () => confirmDelete(`/admin/delivery-settings/rates/${rate.id}`, `la tarifa ${rate.name}`),
                  rate.name
                )}
              </div>
            </div>
            <Table>
              <Table.Header>
                <Table.Row>
                  <Table.HeaderCell>Recargo</Table.HeaderCell>
                  <Table.HeaderCell>Cuándo</Table.HeaderCell>
                  <Table.HeaderCell className="text-right">Multiplicador</Table.HeaderCell>
                  <Table.HeaderCell className="text-right">
                    <Button size="small" variant="transparent" onClick={() => setEditing({ kind: "surcharge", record: null, rateId: rate.id })}>
                      <Plus /> Recargo
                    </Button>
                  </Table.HeaderCell>
                </Table.Row>
              </Table.Header>
              <Table.Body>
                {rate.surcharges.map((s) => (
                  <Table.Row key={s.id}>
                    <Table.Cell>{s.label}</Table.Cell>
                    <Table.Cell>
                      {[
                        s.holidays_only ? "Feriados" : s.weekday === null ? "Todos los días" : WEEKDAYS[s.weekday],
                        s.starts_at ? `desde ${s.starts_at}` : "",
                        s.ends_at ? `hasta ${s.ends_at}` : "",
                      ]
                        .filter(Boolean)
                        .join(" ")}
                    </Table.Cell>
                    <Table.Cell className="text-right">× {s.factor}</Table.Cell>
                    <Table.Cell>
                      {editButtons(
                        () => setEditing({ kind: "surcharge", record: s, rateId: rate.id }),
                        () => confirmDelete(`/admin/delivery-settings/surcharges/${s.id}`, `el recargo ${s.label}`),
                        s.label
                      )}
                    </Table.Cell>
                  </Table.Row>
                ))}
              </Table.Body>
            </Table>
          </div>
        ))}
        {!data.rates.length && (
          <div className="px-6 py-4">
            <Text size="small" className="text-ui-fg-subtle">
              Sin tarifa activa no se puede cotizar el envío.
            </Text>
          </div>
        )}
      </Section>

      <Section
        title="Franjas de entrega"
        help="Las que el cliente puede elegir al pagar. Cambiarlas no mueve las entregas ya programadas."
        action={
          <Button size="small" variant="secondary" onClick={() => setEditing({ kind: "window", record: null })}>
            <Plus /> Nueva franja
          </Button>
        }
      >
        <Table>
          <Table.Body>
            {data.windows.map((w) => (
              <Table.Row key={w.id}>
                <Table.Cell className="font-medium">{w.label}</Table.Cell>
                <Table.Cell>
                  {w.starts_at} a {w.ends_at}
                </Table.Cell>
                <Table.Cell>
                  <StatusBadge color={w.is_active ? "green" : "grey"}>{w.is_active ? "Se ofrece" : "Pausada"}</StatusBadge>
                </Table.Cell>
                <Table.Cell>
                  {editButtons(
                    () => setEditing({ kind: "window", record: w }),
                    () => confirmDelete(`/admin/delivery-settings/windows/${w.id}`, `la franja ${w.label}`),
                    w.label
                  )}
                </Table.Cell>
              </Table.Row>
            ))}
          </Table.Body>
        </Table>
      </Section>

      <Section
        title="Feriados"
        help="Activan los recargos marcados como “Solo en feriados”. Se muestran desde el mes pasado."
        action={
          <Button size="small" variant="secondary" onClick={() => setEditing({ kind: "holiday", record: null })}>
            <Plus /> Nuevo feriado
          </Button>
        }
      >
        <Table>
          <Table.Body>
            {data.holidays.map((h) => (
              <Table.Row key={h.id}>
                <Table.Cell className="w-[160px]">
                  {new Date(`${h.date}T12:00:00Z`).toLocaleDateString("es-AR", { weekday: "short", day: "numeric", month: "short", year: "numeric" })}
                </Table.Cell>
                <Table.Cell>{h.label}</Table.Cell>
                <Table.Cell>
                  {editButtons(
                    () => setEditing({ kind: "holiday", record: h }),
                    () => confirmDelete(`/admin/delivery-settings/holidays/${h.id}`, `el feriado ${h.label}`),
                    h.label
                  )}
                </Table.Cell>
              </Table.Row>
            ))}
          </Table.Body>
        </Table>
      </Section>

      {editing && drawer && (
        <RecordDrawer
          key={`${editing.kind}-${String(editing.record?.id ?? "new")}`}
          title={drawer.title}
          fields={drawer.fields}
          record={editing.record}
          defaults={editing.kind === "window" ? { is_active: true } : editing.kind === "surcharge" ? { factor: 1.2 } : {}}
          createPath={drawer.create}
          updatePath={drawer.update}
          invalidate={[KEY]}
          open
          onOpenChange={(open) => !open && setEditing(null)}
        />
      )}
    </div>
  )
}

export const config = defineRouteConfig({
  label: "Envíos",
  icon: TruckFast,
})

export default EnviosPage
