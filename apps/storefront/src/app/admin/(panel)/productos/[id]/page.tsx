import Link from "next/link"
import { notFound } from "next/navigation"

import { listCategories, listCollections, productForEdit } from "@server/admin/catalog"
import { db } from "@server/db"
import { ActionForm } from "../../../_components/action-form"
import { staffPage } from "../../../_components/guard"
import { PhotoUploader } from "../../../_components/photo-uploader"
import { ProductForm } from "../../../_components/product-form"
import { Card, PageTitle } from "../../../_components/ui"
import { deleteProduct, makeProductCover, removeProductPhoto } from "../../../actions"

export default async function EditProductPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ nuevo?: string }>
}) {
  await staffPage()
  const { id } = await params
  const [data, categories, collections] = await Promise.all([
    productForEdit(db(), id),
    listCategories(db()),
    listCollections(db()),
  ])
  if (!data) notFound()
  const created = (await searchParams).nuevo === "1"
  return (
    <>
      <PageTitle title={data.product.title}>
        {data.product.status === "published" && (
          <Link href={`/ar/products/${data.product.handle}`} target="_blank" className="adm-btn-light">
            Ver en la tienda
          </Link>
        )}
      </PageTitle>
      {created && (
        <p className="mb-4 rounded-rounded bg-green-50 p-3 text-sm text-green-800">
          Producto creado. Ahora sumale fotos.
        </p>
      )}
      <Card title="Fotos">
        <div className="mb-4 flex flex-wrap gap-3">
          {data.images.map((img, i) => (
            <div key={img.id} className="w-32">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={img.url} alt="" className="h-32 w-32 rounded-rounded border border-grey-20 object-cover" />
              <div className="mt-1 flex flex-col gap-1 text-xs">
                {i === 0 ? (
                  <span className="text-grey-50">Portada</span>
                ) : (
                  <ActionForm action={makeProductCover} submit="Hacer portada" compact>
                    <input type="hidden" name="product_id" value={id} />
                    <input type="hidden" name="image_id" value={img.id} />
                  </ActionForm>
                )}
                <ActionForm action={removeProductPhoto} submit="Quitar" confirm="¿Quitar esta foto?" compact danger>
                  <input type="hidden" name="product_id" value={id} />
                  <input type="hidden" name="image_id" value={img.id} />
                </ActionForm>
              </div>
            </div>
          ))}
        </div>
        <PhotoUploader productId={id} />
        <p className="mt-2 text-xs text-grey-50">
          JPG, PNG, WebP o AVIF. Las fotos grandes se achican solas antes de subir.
        </p>
      </Card>
      <ProductForm
        product={data.product}
        variant={data.variant}
        categoryIds={data.categoryIds}
        categories={categories}
        collections={collections}
      />
      <Card title="Borrar">
        <ActionForm
          action={deleteProduct}
          submit="Borrar producto"
          danger
          confirm="¿Borrar este producto? Si ya se vendió, queda como borrador."
        >
          <input type="hidden" name="id" value={id} />
        </ActionForm>
      </Card>
    </>
  )
}
