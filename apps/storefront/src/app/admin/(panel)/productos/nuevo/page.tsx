import { listCategories, listCollections } from "@server/admin/catalog"
import { db } from "@server/db"
import { staffPage } from "../../../_components/guard"
import { ProductForm } from "../../../_components/product-form"
import { PageTitle } from "../../../_components/ui"

export default async function NewProductPage() {
  await staffPage()
  const [categories, collections] = await Promise.all([listCategories(db()), listCollections(db())])
  return (
    <>
      <PageTitle title="Nuevo producto" />
      <p className="mb-4 text-sm text-grey-60">Las fotos se suben después de crearlo.</p>
      <ProductForm categories={categories} collections={collections} />
    </>
  )
}
