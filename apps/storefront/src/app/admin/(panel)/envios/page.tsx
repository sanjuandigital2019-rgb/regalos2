import { deliverySettings } from "@server/admin/settings"
import { db } from "@server/db"
import { ActionForm } from "../../_components/action-form"
import { staffPage } from "../../_components/guard"
import { Badge, Card, Check, day, Field, money, PageTitle } from "../../_components/ui"
import {
  activateRate,
  deleteHoliday,
  deleteRate,
  deleteSurcharge,
  deleteWindow,
  saveHoliday,
  saveRate,
  saveSurcharge,
  saveWindow,
} from "../../actions"

const DAYS = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"]

type Rate = Awaited<ReturnType<typeof deliverySettings>>["rates"][number]

function RateForm({ rate }: { rate?: Rate }) {
  const f = (label: string, name: string, value: number | undefined, hint?: string) => (
    <Field label={label} hint={hint}>
      <input name={name} required inputMode="decimal" defaultValue={value} className="adm-input" />
    </Field>
  )
  return (
    <ActionForm action={saveRate} submit={rate ? "Guardar tarifa" : "Agregar tarifa"} resetOnOk={!rate}>
      {rate && <input type="hidden" name="id" value={rate.id} />}
      <Field label="Nombre">
        <input name="name" required maxLength={80} defaultValue={rate?.name} className="adm-input" />
      </Field>
      <div className="grid gap-3 small:grid-cols-3">
        {f("Base ($)", "base_amount", rate?.baseAmount ?? 1000)}
        {f("Por km ($)", "per_km_amount", rate?.perKmAmount ?? 300)}
        {f("Recargo si sale de dos puntos ($)", "split_surcharge_amount", rate?.splitSurchargeAmount ?? 0)}
        {f("Distancia máxima (km)", "max_distance_km", rate?.maxDistanceKm ?? 25)}
        {f("Factor calle", "road_factor", rate?.roadFactor ?? 1.3, "Cuánto más larga es la calle que la línea recta.")}
        {f("Velocidad promedio (km/h)", "average_speed_kmh", rate?.averageSpeedKmh ?? 25)}
        {f("Demanda alta desde (0 a 1)", "demand_threshold", rate?.demandThreshold ?? 0.8, "Ocupación de la franja.")}
        {f("Multiplicador por demanda", "demand_factor", rate?.demandFactor ?? 1.2)}
        {f("Redondear a ($)", "round_to", rate?.roundTo ?? 10)}
      </div>
    </ActionForm>
  )
}

export default async function DeliverySettingsPage() {
  await staffPage()
  const { rates, windows, holidays } = await deliverySettings(db())
  return (
    <>
      <PageTitle title="Envíos" />
      <p className="mb-6 text-sm text-grey-60">
        El envío se calcula con la tarifa activa: base + km × precio por km, con los recargos que correspondan,
        redondeado.
      </p>

      {rates.map((r) => (
        <Card key={r.id}>
          <details open={r.isActive}>
            <summary className="flex cursor-pointer flex-wrap items-center gap-3">
              <span className="font-semibold">{r.name}</span>
              {r.isActive ? <Badge tone="green">Activa</Badge> : <Badge>Inactiva</Badge>}
              <span className="text-sm text-grey-50">
                {money(r.baseAmount)} + {money(r.perKmAmount)}/km
              </span>
            </summary>
            <div className="mt-4 flex flex-col gap-6">
              <RateForm rate={r} />
              <div className="flex flex-wrap gap-3">
                {!r.isActive && (
                  <>
                    <ActionForm action={activateRate} submit="Usar esta tarifa" compact>
                      <input type="hidden" name="id" value={r.id} />
                    </ActionForm>
                    <ActionForm
                      action={deleteRate}
                      submit="Borrar tarifa"
                      danger
                      compact
                      confirm={`¿Borrar la tarifa ${r.name}?`}
                    >
                      <input type="hidden" name="id" value={r.id} />
                    </ActionForm>
                  </>
                )}
              </div>
              <div>
                <h3 className="mb-2 text-sm font-semibold">Recargos</h3>
                {r.surcharges.map((x) => (
                  <div key={x.id} className="mb-2 flex flex-wrap items-center gap-3 text-sm">
                    <span>
                      {x.label}: ×{x.factor}
                      {x.weekday != null && ` · ${DAYS[x.weekday]}`}
                      {x.holidaysOnly && " · feriados"}
                      {x.startsAt && ` · ${x.startsAt} a ${x.endsAt}`}
                    </span>
                    <ActionForm action={deleteSurcharge} submit="Borrar" danger compact>
                      <input type="hidden" name="id" value={x.id} />
                    </ActionForm>
                  </div>
                ))}
                <ActionForm
                  action={saveSurcharge}
                  submit="Agregar recargo"
                  resetOnOk
                  className="mt-3 grid items-end gap-3 small:grid-cols-6"
                >
                  <input type="hidden" name="rate_id" value={r.id} />
                  <Field label="Nombre">
                    <input name="label" required className="adm-input" />
                  </Field>
                  <Field label="Día">
                    <select name="weekday" className="adm-input">
                      <option value="">Todos</option>
                      {DAYS.map((d, i) => (
                        <option key={i} value={i}>
                          {d}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Desde">
                    <input name="starts_at" type="time" className="adm-input" />
                  </Field>
                  <Field label="Hasta">
                    <input name="ends_at" type="time" className="adm-input" />
                  </Field>
                  <Field label="Multiplica por">
                    <input name="factor" required inputMode="decimal" defaultValue="1.2" className="adm-input" />
                  </Field>
                  <Check name="holidays_only" label="Solo feriados" />
                </ActionForm>
              </div>
            </div>
          </details>
        </Card>
      ))}
      <Card title="Nueva tarifa">
        <RateForm />
      </Card>

      <Card title="Franjas de entrega">
        {windows.map((w) => (
          <div key={w.id} className="mb-3 flex flex-wrap items-end gap-3">
            <ActionForm action={saveWindow} submit="Guardar" className="flex flex-wrap items-end gap-3">
              <input type="hidden" name="id" value={w.id} />
              <input name="label" defaultValue={w.label} required className="adm-input w-40" />
              <input name="starts_at" type="time" defaultValue={w.startsAt} required className="adm-input w-32" />
              <input name="ends_at" type="time" defaultValue={w.endsAt} required className="adm-input w-32" />
              <input name="sort_order" defaultValue={w.sortOrder} inputMode="numeric" className="adm-input w-16" />
              <Check name="is_active" label="Activa" defaultChecked={w.isActive} />
            </ActionForm>
            <ActionForm action={deleteWindow} submit="Borrar" danger compact confirm={`¿Borrar la franja ${w.label}?`}>
              <input type="hidden" name="id" value={w.id} />
            </ActionForm>
          </div>
        ))}
        <ActionForm
          action={saveWindow}
          submit="Agregar franja"
          resetOnOk
          className="mt-4 flex flex-wrap items-end gap-3"
        >
          <input name="label" required placeholder="Mañana" className="adm-input w-40" />
          <input name="starts_at" type="time" required className="adm-input w-32" />
          <input name="ends_at" type="time" required className="adm-input w-32" />
          <input name="sort_order" inputMode="numeric" placeholder="Orden" className="adm-input w-16" />
          <Check name="is_active" label="Activa" defaultChecked />
        </ActionForm>
      </Card>

      <Card title="Feriados (para los recargos de “Solo feriados”)">
        {holidays.map((h) => (
          <div key={h.id} className="mb-2 flex items-center gap-3 text-sm">
            <span>
              {day(h.date)}: {h.label}
            </span>
            <ActionForm action={deleteHoliday} submit="Borrar" danger compact>
              <input type="hidden" name="id" value={h.id} />
            </ActionForm>
          </div>
        ))}
        <ActionForm
          action={saveHoliday}
          submit="Agregar feriado"
          resetOnOk
          className="mt-4 flex flex-wrap items-end gap-3"
        >
          <input name="date" type="date" required className="adm-input w-44" />
          <input name="label" required placeholder="Motivo" className="adm-input w-60" />
        </ActionForm>
      </Card>
    </>
  )
}
