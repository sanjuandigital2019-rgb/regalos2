import { listBoxes, listCombos } from "@server/admin/settings"
import { stockItems } from "@server/admin/stock"
import { db } from "@server/db"
import { XP_AUDIENCES } from "@server/domain/gifting/experience"
import { ActionForm } from "../../_components/action-form"
import { staffPage } from "../../_components/guard"
import { Badge, Card, Check, Field, PageTitle } from "../../_components/ui"
import { deleteBox, deleteCombo, saveBox, saveCombo } from "../../actions"

type Box = Awaited<ReturnType<typeof listBoxes>>[number]
type Combo = Awaited<ReturnType<typeof listCombos>>[number]
type Item = Awaited<ReturnType<typeof stockItems>>[number]

function BoxForm({ box, items }: { box?: Box; items: Item[] }) {
  return (
    <ActionForm action={saveBox} submit={box ? "Guardar caja" : "Agregar caja"} resetOnOk={!box}>
      {box && <input type="hidden" name="id" value={box.id} />}
      <div className="grid gap-3 small:grid-cols-3">
        <Field label="Código" hint="Corto, por ejemplo S, M o L.">
          <input name="code" required maxLength={20} defaultValue={box?.code} className="adm-input" />
        </Field>
        <Field label="Nombre">
          <input name="name" required maxLength={80} defaultValue={box?.name} className="adm-input" />
        </Field>
        <Field label="Producto que es la caja física" hint="Da el precio y el stock de la caja.">
          <select name="variant_id" required defaultValue={box?.variantId ?? ""} className="adm-input">
            <option value="">Elegí</option>
            {items.map((i) => (
              <option key={i.variantId} value={i.variantId}>
                {i.productTitle}
                {i.sku ? ` (${i.sku})` : ""}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Productos que entran">
          <input
            name="max_items"
            required
            inputMode="numeric"
            defaultValue={box?.maxItems ?? 3}
            className="adm-input"
          />
        </Field>
        <Field label="Extras que entran">
          <input
            name="max_extras"
            required
            inputMode="numeric"
            defaultValue={box?.maxExtras ?? 3}
            className="adm-input"
          />
        </Field>
        <Field label="Largo máximo de la dedicatoria">
          <input
            name="max_message_length"
            required
            inputMode="numeric"
            defaultValue={box?.maxMessageLength ?? 300}
            className="adm-input"
          />
        </Field>
        <Field label="Orden">
          <input name="sort_order" inputMode="numeric" defaultValue={box?.sortOrder ?? 0} className="adm-input" />
        </Field>
      </div>
      <Field label="Descripción">
        <input name="description" maxLength={300} defaultValue={box?.description ?? ""} className="adm-input" />
      </Field>
      <Check name="is_active" label="Activa (se puede elegir al armar)" defaultChecked={box?.isActive ?? true} />
    </ActionForm>
  )
}

function ComboForm({ combo, boxes }: { combo?: Combo; boxes: Box[] }) {
  return (
    <ActionForm action={saveCombo} submit={combo ? "Guardar combo" : "Agregar combo"} resetOnOk={!combo}>
      {combo && <input type="hidden" name="id" value={combo.id} />}
      <div className="grid gap-3 small:grid-cols-3">
        <Field label="Código" hint="Minúsculas y guiones.">
          <input name="code" required maxLength={60} defaultValue={combo?.code} className="adm-input" />
        </Field>
        <Field label="Nombre">
          <input name="name" required maxLength={80} defaultValue={combo?.name} className="adm-input" />
        </Field>
        <Field label="Para quién">
          <select name="audience" defaultValue={combo?.audience ?? "adultos"} className="adm-input">
            {XP_AUDIENCES.map((a) => (
              <option key={a.value} value={a.value}>
                {a.label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Caja">
          <select name="box_size_code" required defaultValue={combo?.boxSizeCode ?? ""} className="adm-input">
            <option value="">Elegí</option>
            {boxes.map((b) => (
              <option key={b.id} value={b.code}>
                {b.name} (hasta {b.maxItems})
              </option>
            ))}
          </select>
        </Field>
        <Field label="Terminación">
          <select name="finish" defaultValue={combo?.finish ?? "ciruela"} className="adm-input">
            <option value="ciruela">Ciruela</option>
            <option value="marfil">Marfil</option>
          </select>
        </Field>
        <Field label="Etiqueta (opcional)" hint="Por ejemplo: Más elegido.">
          <input name="badge" maxLength={30} defaultValue={combo?.badge ?? ""} className="adm-input" />
        </Field>
      </div>
      <Field label="Descripción">
        <input name="description" maxLength={200} defaultValue={combo?.description ?? ""} className="adm-input" />
      </Field>
      <Field
        label="Productos"
        hint="Las direcciones de los productos (lo que va después de /products/), una por renglón o separadas por coma."
      >
        <textarea name="items" required rows={3} defaultValue={combo?.items.join("\n")} className="adm-input" />
      </Field>
      <div className="flex flex-wrap items-center gap-4">
        <Field label="Orden">
          <input
            name="sort_order"
            inputMode="numeric"
            defaultValue={combo?.sortOrder ?? 0}
            className="adm-input w-24"
          />
        </Field>
        <Check name="is_active" label="Activo" defaultChecked={combo?.isActive ?? true} />
      </div>
    </ActionForm>
  )
}

export default async function BoxesPage() {
  await staffPage()
  const [boxes, combos, items] = await Promise.all([listBoxes(db()), listCombos(db()), stockItems(db())])
  return (
    <>
      <PageTitle title="Cajas y combos" />
      <h2 className="mb-3 text-lg font-semibold">Cajas</h2>
      {boxes.map((b) => (
        <Card key={b.id}>
          <details>
            <summary className="flex cursor-pointer flex-wrap items-center gap-3">
              <span className="font-semibold">{b.name}</span>
              <span className="text-sm text-grey-50">
                {b.code} · hasta {b.maxItems} productos
              </span>
              {b.isActive ? <Badge tone="green">Activa</Badge> : <Badge>Inactiva</Badge>}
            </summary>
            <div className="mt-4">
              <BoxForm box={b} items={items} />
              <div className="mt-4 border-t border-grey-10 pt-4">
                <ActionForm
                  action={deleteBox}
                  submit="Borrar caja"
                  danger
                  compact
                  confirm={`¿Borrar la caja ${b.name}?`}
                >
                  <input type="hidden" name="id" value={b.id} />
                </ActionForm>
              </div>
            </div>
          </details>
        </Card>
      ))}
      <Card title="Nueva caja">
        <BoxForm items={items} />
      </Card>

      <h2 className="mb-3 mt-8 text-lg font-semibold">Combos armados</h2>
      {combos.map((c) => (
        <Card key={c.id}>
          <details>
            <summary className="flex cursor-pointer flex-wrap items-center gap-3">
              <span className="font-semibold">{c.name}</span>
              <span className="text-sm text-grey-50">{c.items.length} productos</span>
              {c.isActive ? <Badge tone="green">Activo</Badge> : <Badge>Inactivo</Badge>}
            </summary>
            <div className="mt-4">
              <ComboForm combo={c} boxes={boxes} />
              <div className="mt-4 border-t border-grey-10 pt-4">
                <ActionForm
                  action={deleteCombo}
                  submit="Borrar combo"
                  danger
                  compact
                  confirm={`¿Borrar el combo ${c.name}?`}
                >
                  <input type="hidden" name="id" value={c.id} />
                </ActionForm>
              </div>
            </div>
          </details>
        </Card>
      ))}
      <Card title="Nuevo combo">
        <ComboForm boxes={boxes} />
      </Card>
    </>
  )
}
