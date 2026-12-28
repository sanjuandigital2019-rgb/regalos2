import { GIFT_KINDS, GIFT_TAG_GROUPS, giftTag } from "@server/domain/gifting/vocabulary"
import { XP_AUDIENCES, XP_SHAPES, type XpData } from "@server/domain/gifting/experience"
import type * as s from "@server/db/schema"
import { saveProduct } from "../actions"
import { ActionForm } from "./action-form"
import { Card, Check, Field } from "./ui"

type Props = {
  product?: typeof s.product.$inferSelect
  variant?: typeof s.productVariant.$inferSelect | null
  categoryIds?: string[]
  categories: { id: string; name: string }[]
  collections: { id: string; title: string }[]
}

export function ProductForm({ product, variant, categoryIds = [], categories, collections }: Props) {
  const tags = new Set(product?.tags ?? [])
  const xp = (product?.xp ?? null) as Partial<XpData> | null
  return (
    <ActionForm
      action={saveProduct}
      submit={product ? "Guardar cambios" : "Crear producto"}
      className="flex flex-col gap-0"
    >
      {product && <input type="hidden" name="id" value={product.id} />}
      <Card title="Datos">
        <div className="grid gap-4 small:grid-cols-2">
          <Field label="Nombre">
            <input name="title" required maxLength={140} defaultValue={product?.title} className="adm-input" />
          </Field>
          <Field label="Dirección en la tienda" hint="Se arma sola con el nombre si la dejás vacía.">
            <input name="handle" maxLength={80} defaultValue={product?.handle} className="adm-input" />
          </Field>
          <Field label="Bajada (opcional)">
            <input name="subtitle" maxLength={200} defaultValue={product?.subtitle ?? ""} className="adm-input" />
          </Field>
          <Field label="Estado">
            <select name="status" defaultValue={product?.status ?? "draft"} className="adm-input">
              <option value="draft">Borrador (no se ve en la tienda)</option>
              <option value="published">Publicado</option>
            </select>
          </Field>
        </div>
        <div className="mt-4">
          <Field label="Descripción">
            <textarea
              name="description"
              rows={4}
              maxLength={4000}
              defaultValue={product?.description ?? ""}
              className="adm-input"
            />
          </Field>
        </div>
      </Card>

      <Card title="Precio y stock">
        <div className="grid gap-4 small:grid-cols-3">
          <Field label="Precio (en pesos)">
            <input name="price" required inputMode="numeric" defaultValue={variant?.price} className="adm-input" />
          </Field>
          <Field label="Precio anterior (opcional)" hint="Para mostrarlo tachado como oferta.">
            <input
              name="compare_at_price"
              inputMode="numeric"
              defaultValue={variant?.compareAtPrice ?? ""}
              className="adm-input"
            />
          </Field>
          <Field label="SKU" hint="Código para la planilla de stock.">
            <input name="sku" maxLength={60} defaultValue={variant?.sku ?? ""} className="adm-input" />
          </Field>
        </div>
        <div className="mt-4">
          <Check
            name="manage_inventory"
            label="Controlar stock por punto (destildalo para la tarjeta y lo que nunca se agota)"
            defaultChecked={variant?.manageInventory ?? true}
          />
        </div>
      </Card>

      <Card title="Regalo">
        <div className="grid gap-4 small:grid-cols-3">
          <Field label="Tipo">
            <select name="gift_kind" defaultValue={product?.giftKind ?? "product"} className="adm-input">
              {GIFT_KINDS.map((k) => (
                <option key={k.value} value={k.value}>
                  {k.label}: {k.description}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Colección">
            <select name="collection_id" defaultValue={product?.collectionId ?? ""} className="adm-input">
              <option value="">Ninguna</option>
              {collections.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>
          </Field>
        </div>
        {categories.length > 0 && (
          <fieldset className="mt-4">
            <legend className="mb-2 text-sm font-medium text-grey-70">Categorías</legend>
            <div className="flex flex-wrap gap-x-5 gap-y-2">
              {categories.map((c) => (
                <Check
                  key={c.id}
                  name="category_ids"
                  value={c.id}
                  label={c.name}
                  defaultChecked={categoryIds.includes(c.id)}
                />
              ))}
            </div>
          </fieldset>
        )}
        {GIFT_TAG_GROUPS.map((g) => (
          <fieldset key={g.key} className="mt-4">
            <legend className="mb-2 text-sm font-medium text-grey-70">{g.label}</legend>
            <div className="flex flex-wrap gap-x-5 gap-y-2">
              {g.options.map((o) => {
                const value = giftTag(g.key, o.value)
                return <Check key={value} name="tags" value={value} label={o.label} defaultChecked={tags.has(value)} />
              })}
            </div>
          </fieldset>
        ))}
      </Card>

      <Card title="Experiencia 3D (opcional)">
        <p className="mb-4 text-sm text-grey-60">
          Es un dibujo con la forma y los colores que elijas acá. Para que aparezca hacen falta la forma y al menos una
          opción en «Para quién», y que el producto esté publicado y sea de tipo Producto.
        </p>
        <div className="grid gap-4 small:grid-cols-3">
          <Field label="Forma" hint="Es lo que se dibuja en la caja.">
            <select name="xp_shape" defaultValue={xp?.shape ?? ""} className="adm-input">
              <option value="">No aparece</option>
              {XP_SHAPES.map((x) => (
                <option key={x.value} value={x.value}>
                  {x.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Nombre corto" hint="Solo el texto que se lee. No cambia el dibujo.">
            <input name="xp_short" maxLength={40} defaultValue={xp?.short ?? ""} className="adm-input" />
          </Field>
          <Field label="Tamaño en la caja">
            <select name="xp_size" defaultValue={String(xp?.size ?? 1)} className="adm-input">
              <option value="1">Normal</option>
              <option value="2">Grande (ocupa dos lugares)</option>
            </select>
          </Field>
          <Field label="Color principal">
            <input name="xp_color" type="color" defaultValue={xp?.color ?? "#5B2333"} className="h-10 w-full" />
          </Field>
          <Field label="Color de detalle">
            <input name="xp_detail" type="color" defaultValue={xp?.detail ?? "#E9D8B4"} className="h-10 w-full" />
          </Field>
        </div>
        <div className="mt-4">
          <Check
            name="xp_photo"
            label="Usar la foto de portada en el dibujo"
            defaultChecked={xp?.photo !== false}
          />
          <p className="mt-1 text-xs text-grey-50">
            Sale mejor con una foto de frente, del producto solo y con fondo blanco. En la botella infantil o térmica la
            foto cubre toda la botella; en la botella de vino, taza, vela, tableta, paquete, lata, libro, frasco y bolsa
            va como etiqueta. Las demás formas usan solo los colores.
          </p>
        </div>
        <fieldset className="mt-4">
          <legend className="mb-2 text-sm font-medium text-grey-70">Para quién</legend>
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            {XP_AUDIENCES.map((a) => (
              <Check
                key={a.value}
                name="xp_audience"
                value={a.value}
                label={a.label}
                defaultChecked={xp?.audience?.includes(a.value)}
              />
            ))}
          </div>
        </fieldset>
      </Card>
    </ActionForm>
  )
}
