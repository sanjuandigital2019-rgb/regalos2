import { defineRouteConfig } from "@medusajs/admin-sdk"
import { PencilSquare, Plus, SquaresPlus, Trash } from "@medusajs/icons"
import { Button, Container, Heading, IconButton, StatusBadge, Table, Text } from "@medusajs/ui"
import { useQuery } from "@tanstack/react-query"
import { useState } from "react"
import { XP_AUDIENCES } from "../../../modules/gifting/experience"
import { FieldSpec, RecordDrawer, useDeleteRecord } from "../../components/record-drawer"
import { sdk } from "../../lib/sdk"

type Combo = {
  id: string
  code: string
  name: string
  audience: string
  description: string | null
  badge: string | null
  box_size_code: string
  finish: string
  items: string[]
  sort_order: number
  is_active: boolean
}
type Product = { id: string; handle: string; title: string; metadata: Record<string, unknown> | null }

const KEY = "combos"
const audienceLabel = (value: string) => XP_AUDIENCES.find((a) => a.value === value)?.label ?? value

const CombosPage = () => {
  const [editing, setEditing] = useState<Combo | "new" | null>(null)
  const remove = useDeleteRecord([KEY])
  const { data, isLoading } = useQuery({
    queryKey: [KEY],
    queryFn: () => sdk.client.fetch<{ combos: Combo[] }>("/admin/combos"),
  })
  const { data: products } = useQuery({
    queryKey: [KEY, "products"],
    queryFn: () =>
      sdk.client.fetch<{ products: Product[] }>("/admin/products", {
        query: { limit: 500, fields: "id,handle,title,metadata" },
      }),
  })
  const { data: sizes } = useQuery({
    queryKey: [KEY, "sizes"],
    queryFn: () => sdk.client.fetch<{ box_sizes: { code: string; name: string }[] }>("/admin/box-sizes"),
  })
  // Solo los productos con datos de la Experiencia (forma y publico) pueden ir en un combo
  const giftable = (products?.products ?? []).filter((p) => p.metadata?.xp)
  const titleOf = (handle: string) => products?.products.find((p) => p.handle === handle)?.title ?? handle
  const combos = data?.combos ?? []

  const fields: FieldSpec[] = [
    {
      key: "code",
      label: "Código",
      type: "text",
      required: true,
      hint: "En minúsculas y con guiones, por ejemplo mujer-spa.",
    },
    { key: "name", label: "Nombre", type: "text", required: true },
    {
      key: "audience",
      label: "Público",
      type: "select",
      required: true,
      options: XP_AUDIENCES.map((a) => ({ value: a.value, label: a.label })),
    },
    { key: "description", label: "Descripción", type: "text" },
    { key: "badge", label: "Etiqueta", type: "text", hint: "Opcional, por ejemplo: El más pedido." },
    {
      key: "box_size_code",
      label: "Caja",
      type: "select",
      required: true,
      options: (sizes?.box_sizes ?? []).map((s) => ({ value: s.code, label: `${s.name} (${s.code})` })),
    },
    {
      key: "finish",
      label: "Terminación",
      type: "select",
      options: [
        { value: "ciruela", label: "Ciruela" },
        { value: "marfil", label: "Marfil" },
      ],
    },
    {
      key: "items",
      label: "Productos",
      type: "multiselect",
      hint: "Si no aparece un producto, cargale forma y público en sus Datos de regalo.",
      options: giftable.map((p) => ({ value: p.handle, label: p.title })),
    },
    { key: "sort_order", label: "Orden", type: "number" },
    { key: "is_active", label: "Se ofrece en la tienda", type: "switch" },
  ]

  return (
    <Container className="divide-y p-0">
      <div className="flex items-center justify-between px-6 py-4">
        <div>
          <Heading level="h1">Combos</Heading>
          <Text size="small" className="text-ui-fg-subtle">
            Regalos armados que la Experiencia ofrece por público. El precio es la suma de los productos y la caja; si a
            alguno le falta stock, el combo no se muestra.
          </Text>
        </div>
        <Button size="small" variant="secondary" onClick={() => setEditing("new")}>
          <Plus /> Nuevo combo
        </Button>
      </div>
      <Table>
        <Table.Header>
          <Table.Row>
            <Table.HeaderCell>Combo</Table.HeaderCell>
            <Table.HeaderCell>Público</Table.HeaderCell>
            <Table.HeaderCell>Productos</Table.HeaderCell>
            <Table.HeaderCell>Caja</Table.HeaderCell>
            <Table.HeaderCell>Estado</Table.HeaderCell>
            <Table.HeaderCell />
          </Table.Row>
        </Table.Header>
        <Table.Body>
          {combos.map((c) => (
            <Table.Row key={c.id}>
              <Table.Cell className="font-medium">
                {c.name} {c.badge && <span className="text-ui-fg-subtle">· {c.badge}</span>}
              </Table.Cell>
              <Table.Cell>{audienceLabel(c.audience)}</Table.Cell>
              <Table.Cell className="max-w-xs truncate">{c.items.map(titleOf).join(", ")}</Table.Cell>
              <Table.Cell>
                {c.box_size_code} · {c.finish}
              </Table.Cell>
              <Table.Cell>
                <StatusBadge color={c.is_active ? "green" : "grey"}>
                  {c.is_active ? "Se ofrece" : "Pausado"}
                </StatusBadge>
              </Table.Cell>
              <Table.Cell>
                <div className="flex justify-end gap-1">
                  <IconButton
                    size="small"
                    variant="transparent"
                    aria-label={`Editar ${c.name}`}
                    onClick={() => setEditing(c)}
                  >
                    <PencilSquare />
                  </IconButton>
                  <IconButton
                    size="small"
                    variant="transparent"
                    aria-label={`Borrar ${c.name}`}
                    onClick={() =>
                      window.confirm(`¿Borrar el combo ${c.name}?`) && remove.mutate(`/admin/combos/${c.id}`)
                    }
                  >
                    <Trash />
                  </IconButton>
                </div>
              </Table.Cell>
            </Table.Row>
          ))}
        </Table.Body>
      </Table>
      {(isLoading || !combos.length) && (
        <div className="px-6 py-4">
          <Text size="small" className="text-ui-fg-subtle">
            {isLoading ? "Cargando…" : "Todavía no hay combos."}
          </Text>
        </div>
      )}
      {editing && (
        <RecordDrawer
          key={editing === "new" ? "new" : editing.id}
          title={editing === "new" ? "Nuevo combo" : `Editar ${editing.name}`}
          fields={fields}
          record={editing === "new" ? null : editing}
          defaults={{ is_active: true, finish: "ciruela", items: [] }}
          createPath="/admin/combos"
          updatePath={(id) => `/admin/combos/${id}`}
          invalidate={[KEY]}
          open
          onOpenChange={(open) => !open && setEditing(null)}
        />
      )}
    </Container>
  )
}

export const config = defineRouteConfig({
  label: "Combos",
  icon: SquaresPlus,
})

export default CombosPage
