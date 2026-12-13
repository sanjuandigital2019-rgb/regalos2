import { defineRouteConfig } from "@medusajs/admin-sdk"
import { Gift, PencilSquare, Plus, Trash } from "@medusajs/icons"
import { Button, Container, Heading, IconButton, StatusBadge, Table, Text } from "@medusajs/ui"
import { useQuery } from "@tanstack/react-query"
import { useState } from "react"
import { FieldSpec, RecordDrawer, useDeleteRecord } from "../../components/record-drawer"
import { sdk } from "../../lib/sdk"

type BoxSize = {
  id: string
  code: string
  name: string
  description: string | null
  max_items: number
  max_extras: number
  max_message_length: number
  sort_order: number
  is_active: boolean
  product_variant: { id: string; title: string; sku: string | null; product: { title: string } | null } | null
}
type Variant = { id: string; title: string; sku: string | null; product: { title: string; metadata: Record<string, unknown> | null } | null }

const KEY = "box-sizes"

const CajasPage = () => {
  const [editing, setEditing] = useState<BoxSize | "new" | null>(null)
  const remove = useDeleteRecord([KEY])
  const { data, isLoading } = useQuery({
    queryKey: [KEY],
    queryFn: () => sdk.client.fetch<{ box_sizes: BoxSize[] }>("/admin/box-sizes"),
  })
  // Productos marcados como caja (metadata gift_kind = box), para elegir cual se vende
  const { data: variants } = useQuery({
    queryKey: [KEY, "variants"],
    queryFn: () =>
      sdk.client.fetch<{ variants: Variant[] }>("/admin/product-variants", {
        query: { limit: 200, fields: "id,title,sku,product.title,product.metadata" },
      }),
  })
  const boxVariants = (variants?.variants ?? []).filter((v) => v.product?.metadata?.gift_kind === "box")
  const sizes = data?.box_sizes ?? []

  const fields: FieldSpec[] = [
    { key: "code", label: "Código", type: "text", required: true, hint: "Corto y sin espacios, por ejemplo S, M o L." },
    { key: "name", label: "Nombre", type: "text", required: true },
    { key: "description", label: "Descripción", type: "text" },
    {
      key: "variant_id",
      label: "Caja que se vende",
      type: "select",
      required: true,
      hint: "Producto de tipo caja (metadata gift_kind = box): define precio y stock.",
      options: boxVariants.map((v) => ({ value: v.id, label: `${v.product?.title ?? v.title}${v.sku ? ` (${v.sku})` : ""}` })),
    },
    { key: "max_items", label: "Productos máximos", type: "number", required: true },
    { key: "max_extras", label: "Extras máximos", type: "number" },
    { key: "max_message_length", label: "Largo máximo de la tarjeta", type: "number" },
    { key: "sort_order", label: "Orden", type: "number" },
    { key: "is_active", label: "Se ofrece en la tienda", type: "switch" },
  ]

  return (
    <Container className="divide-y p-0">
      <div className="flex items-center justify-between px-6 py-4">
        <div>
          <Heading level="h1">Tamaños de caja</Heading>
          <Text size="small" className="text-ui-fg-subtle">
            Lo que el cliente elige en el armador: cuántos productos y extras entran y qué caja se cobra.
          </Text>
        </div>
        <Button size="small" variant="secondary" onClick={() => setEditing("new")}>
          <Plus /> Nuevo tamaño
        </Button>
      </div>
      <Table>
        <Table.Header>
          <Table.Row>
            <Table.HeaderCell>Tamaño</Table.HeaderCell>
            <Table.HeaderCell>Caja que se vende</Table.HeaderCell>
            <Table.HeaderCell className="text-right">Productos</Table.HeaderCell>
            <Table.HeaderCell className="text-right">Extras</Table.HeaderCell>
            <Table.HeaderCell>Estado</Table.HeaderCell>
            <Table.HeaderCell />
          </Table.Row>
        </Table.Header>
        <Table.Body>
          {sizes.map((s) => (
            <Table.Row key={s.id}>
              <Table.Cell className="font-medium">
                {s.name} <span className="text-ui-fg-subtle">({s.code})</span>
              </Table.Cell>
              <Table.Cell>{s.product_variant?.product?.title ?? "Sin caja: no se ofrece"}</Table.Cell>
              <Table.Cell className="text-right">{s.max_items}</Table.Cell>
              <Table.Cell className="text-right">{s.max_extras}</Table.Cell>
              <Table.Cell>
                <StatusBadge color={s.is_active ? "green" : "grey"}>{s.is_active ? "Se ofrece" : "Pausado"}</StatusBadge>
              </Table.Cell>
              <Table.Cell>
                <div className="flex justify-end gap-1">
                  <IconButton size="small" variant="transparent" aria-label={`Editar ${s.name}`} onClick={() => setEditing(s)}>
                    <PencilSquare />
                  </IconButton>
                  <IconButton
                    size="small"
                    variant="transparent"
                    aria-label={`Borrar ${s.name}`}
                    onClick={() => window.confirm(`¿Borrar el tamaño ${s.name}?`) && remove.mutate(`/admin/box-sizes/${s.id}`)}
                  >
                    <Trash />
                  </IconButton>
                </div>
              </Table.Cell>
            </Table.Row>
          ))}
        </Table.Body>
      </Table>
      {(isLoading || !sizes.length) && (
        <div className="px-6 py-4">
          <Text size="small" className="text-ui-fg-subtle">
            {isLoading ? "Cargando…" : "Todavía no hay tamaños de caja."}
          </Text>
        </div>
      )}
      {editing && (
        <RecordDrawer
          key={editing === "new" ? "new" : editing.id}
          title={editing === "new" ? "Nuevo tamaño" : `Editar ${editing.name}`}
          fields={fields}
          record={editing === "new" ? null : { ...editing, variant_id: editing.product_variant?.id ?? "" }}
          defaults={{ is_active: true, max_extras: 3, max_message_length: 300 }}
          createPath="/admin/box-sizes"
          updatePath={(id) => `/admin/box-sizes/${id}`}
          invalidate={[KEY]}
          open
          onOpenChange={(open) => !open && setEditing(null)}
        />
      )}
    </Container>
  )
}

export const config = defineRouteConfig({
  label: "Cajas",
  icon: Gift,
})

export default CajasPage
