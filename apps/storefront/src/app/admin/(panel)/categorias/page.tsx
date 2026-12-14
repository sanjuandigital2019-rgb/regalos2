import { listCategories, listCollections } from "@server/admin/catalog"
import { db } from "@server/db"
import { ActionForm } from "../../_components/action-form"
import { staffPage } from "../../_components/guard"
import { Card, Check, Field, PageTitle } from "../../_components/ui"
import { deleteCategory, deleteCollection, saveCategory, saveCollection } from "../../actions"

export default async function CategoriesPage() {
  await staffPage()
  const [categories, collections] = await Promise.all([listCategories(db()), listCollections(db())])
  return (
    <>
      <PageTitle title="Categorías y colecciones" />
      <Card title="Categorías">
        <div className="flex flex-col gap-4">
          {categories.map((c) => (
            <div key={c.id} className="flex flex-wrap items-end gap-3 border-b border-grey-10 pb-4">
              <ActionForm action={saveCategory} submit="Guardar" className="flex flex-wrap items-end gap-3">
                <input type="hidden" name="id" value={c.id} />
                <Field label="Nombre">
                  <input name="name" defaultValue={c.name} required className="adm-input" />
                </Field>
                <Field label="Descripción">
                  <input name="description" defaultValue={c.description ?? ""} className="adm-input" />
                </Field>
                <Field label="Orden">
                  <input name="sort_order" defaultValue={c.sortOrder} inputMode="numeric" className="adm-input w-20" />
                </Field>
                <Check name="is_active" label="Visible" defaultChecked={c.isActive} />
              </ActionForm>
              <ActionForm
                action={deleteCategory}
                submit="Borrar"
                danger
                compact
                confirm={`¿Borrar la categoría ${c.name}? Los productos quedan, sin esa categoría.`}
              >
                <input type="hidden" name="id" value={c.id} />
              </ActionForm>
            </div>
          ))}
        </div>
        <h3 className="mb-3 mt-6 text-sm font-semibold">Nueva categoría</h3>
        <ActionForm action={saveCategory} submit="Agregar" resetOnOk className="flex flex-wrap items-end gap-3">
          <Field label="Nombre">
            <input name="name" required className="adm-input" />
          </Field>
          <Field label="Descripción">
            <input name="description" className="adm-input" />
          </Field>
          <Field label="Orden">
            <input name="sort_order" inputMode="numeric" className="adm-input w-20" />
          </Field>
          <Check name="is_active" label="Visible" defaultChecked />
        </ActionForm>
      </Card>
      <Card title="Colecciones">
        <div className="flex flex-col gap-3">
          {collections.map((c) => (
            <div key={c.id} className="flex flex-wrap items-end gap-3">
              <ActionForm action={saveCollection} submit="Guardar" className="flex flex-wrap items-end gap-3">
                <input type="hidden" name="id" value={c.id} />
                <input name="title" defaultValue={c.title} required className="adm-input" />
              </ActionForm>
              <ActionForm
                action={deleteCollection}
                submit="Borrar"
                danger
                compact
                confirm={`¿Borrar la colección ${c.title}?`}
              >
                <input type="hidden" name="id" value={c.id} />
              </ActionForm>
            </div>
          ))}
        </div>
        <h3 className="mb-3 mt-6 text-sm font-semibold">Nueva colección</h3>
        <ActionForm action={saveCollection} submit="Agregar" resetOnOk className="flex flex-wrap items-end gap-3">
          <input name="title" required placeholder="Nombre" className="adm-input max-w-xs" />
        </ActionForm>
      </Card>
    </>
  )
}
