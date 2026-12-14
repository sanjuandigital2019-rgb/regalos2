import { listPoints } from "@server/admin/settings"
import { db } from "@server/db"
import { ActionForm } from "../../_components/action-form"
import { staffPage } from "../../_components/guard"
import { Badge, Card, Check, Field, PageTitle } from "../../_components/ui"
import { deletePoint, savePoint } from "../../actions"

const DAYS = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"]

type Point = Awaited<ReturnType<typeof listPoints>>[number]

function PointForm({ point }: { point?: Point }) {
  const hours = (d: number) => point?.openingHours.find((h) => h.weekday === d)
  return (
    <ActionForm action={savePoint} submit={point ? "Guardar punto" : "Agregar punto"} resetOnOk={!point}>
      {point && <input type="hidden" name="id" value={point.id} />}
      <div className="grid gap-3 small:grid-cols-2">
        <Field label="Nombre">
          <input name="name" required maxLength={80} defaultValue={point?.name} className="adm-input" />
        </Field>
        <Field label="Dirección" hint="Calle y número, en CABA.">
          <input
            name="address"
            required
            maxLength={200}
            defaultValue={point?.address?.replace(/, CABA$/, "") ?? ""}
            className="adm-input"
          />
        </Field>
        <Field label="Latitud" hint="Vacía: se busca sola con la dirección.">
          <input name="latitude" inputMode="decimal" defaultValue={point?.latitude ?? ""} className="adm-input" />
        </Field>
        <Field label="Longitud">
          <input name="longitude" inputMode="decimal" defaultValue={point?.longitude ?? ""} className="adm-input" />
        </Field>
        <Field label="Pedidos por franja" hint="Cuántos puede preparar en cada franja.">
          <input
            name="prep_capacity_per_window"
            required
            inputMode="numeric"
            defaultValue={point?.prepCapacityPerWindow ?? 10}
            className="adm-input"
          />
        </Field>
        <Field label="Minutos para armar un pedido">
          <input
            name="prep_time_minutes"
            required
            inputMode="numeric"
            defaultValue={point?.prepTimeMinutes ?? 30}
            className="adm-input"
          />
        </Field>
        <Field label="Contacto">
          <input name="contact_name" maxLength={80} defaultValue={point?.contactName ?? ""} className="adm-input" />
        </Field>
        <Field label="Teléfono">
          <input name="contact_phone" maxLength={40} defaultValue={point?.contactPhone ?? ""} className="adm-input" />
        </Field>
      </div>
      <Field label="Notas">
        <input name="notes" maxLength={500} defaultValue={point?.notes ?? ""} className="adm-input" />
      </Field>
      <fieldset>
        <legend className="mb-2 text-sm font-medium text-grey-70">Horario</legend>
        <div className="grid gap-2">
          {DAYS.map((label, d) => (
            <div key={d} className="grid grid-cols-[130px_110px_110px] items-center gap-2 text-sm">
              <Check name={`day_${d}`} label={label} defaultChecked={point ? !!hours(d) : d >= 1 && d <= 5} />
              <input
                name={`opens_${d}`}
                type="time"
                defaultValue={hours(d)?.opensAt ?? "10:00"}
                className="adm-input"
              />
              <input
                name={`closes_${d}`}
                type="time"
                defaultValue={hours(d)?.closesAt ?? "19:00"}
                className="adm-input"
              />
            </div>
          ))}
        </div>
      </fieldset>
      <Check name="is_active" label="Activo (recibe pedidos)" defaultChecked={point?.isActive ?? true} />
    </ActionForm>
  )
}

export default async function PointsPage() {
  await staffPage()
  const points = await listPoints(db())
  return (
    <>
      <PageTitle title="Puntos aliados" />
      {points.map((p) => (
        <Card key={p.id}>
          <details>
            <summary className="flex cursor-pointer flex-wrap items-center gap-3">
              <span className="font-semibold">{p.name}</span>
              <span className="text-sm text-grey-50">{p.address}</span>
              {p.isActive ? <Badge tone="green">Activo</Badge> : <Badge>Inactivo</Badge>}
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${p.latitude},${p.longitude}`}
                target="_blank"
                rel="noopener noreferrer"
                className="adm-link text-sm"
              >
                Ver en el mapa
              </a>
            </summary>
            <div className="mt-4">
              <PointForm point={p} />
              <div className="mt-4 border-t border-grey-10 pt-4">
                <ActionForm
                  action={deletePoint}
                  submit="Borrar punto"
                  danger
                  compact
                  confirm={`¿Borrar ${p.name}? Si tiene pedidos o stock, se desactiva.`}
                >
                  <input type="hidden" name="id" value={p.id} />
                </ActionForm>
              </div>
            </div>
          </details>
        </Card>
      ))}
      <Card title="Nuevo punto">
        <PointForm />
      </Card>
    </>
  )
}
