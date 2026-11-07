import { defineWidgetConfig } from "@medusajs/admin-sdk"
import { AdminProduct, DetailWidgetProps } from "@medusajs/framework/types"
import { Badge, Button, Checkbox, Container, Drawer, Heading, Label, RadioGroup, Text, toast } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import {
  describeGiftTag,
  GIFT_KINDS,
  GIFT_TAG_GROUPS,
  GiftKind,
  giftTag,
} from "../../modules/gifting/vocabulary"
import { errorMessage, sdk } from "../lib/sdk"

type ProductGiftInfo = {
  id: string
  metadata: Record<string, unknown> | null
  tags: { id: string; value: string }[]
}

const useGiftInfo = (productId: string) =>
  useQuery({
    queryKey: ["gift-data", productId],
    queryFn: async () => {
      const { product } = await sdk.admin.product.retrieve(productId, { fields: "id,metadata,*tags" })
      return product as unknown as ProductGiftInfo
    },
  })

/** Asegura que existan las etiquetas y devuelve sus ids. */
async function ensureTags(values: string[]): Promise<string[]> {
  if (!values.length) {
    return []
  }
  const { product_tags } = await sdk.admin.productTag.list({ value: values, limit: values.length })
  const ids = product_tags.map((t) => t.id)
  const existing = new Set(product_tags.map((t) => t.value))
  for (const value of values.filter((v) => !existing.has(v))) {
    const { product_tag } = await sdk.admin.productTag.create({ value })
    ids.push(product_tag.id)
  }
  return ids
}

const EditDrawer = ({ info, onClose }: { info: ProductGiftInfo; onClose: () => void }) => {
  const [kind, setKind] = useState<GiftKind>((info.metadata?.gift_kind as GiftKind) ?? "product")
  const [selected, setSelected] = useState<Set<string>>(
    new Set(info.tags.map((t) => t.value).filter((v) => describeGiftTag(v)))
  )
  const queryClient = useQueryClient()

  const toggle = (value: string, checked: boolean) =>
    setSelected((prev) => {
      const next = new Set(prev)
      if (checked) {
        next.add(value)
      } else {
        next.delete(value)
      }
      return next
    })

  const mutation = useMutation({
    mutationFn: async () => {
      const giftTagIds = await ensureTags([...selected])
      const otherTagIds = info.tags.filter((t) => !describeGiftTag(t.value)).map((t) => t.id)
      await sdk.admin.product.update(info.id, {
        tags: [...otherTagIds, ...giftTagIds].map((id) => ({ id })),
        metadata: { ...(info.metadata ?? {}), gift_kind: kind },
      })
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["gift-data", info.id] })
      queryClient.invalidateQueries({ queryKey: ["products"] })
      toast.success("Datos de regalo guardados")
      onClose()
    },
    onError: (error) => toast.error("No se pudo guardar", { description: errorMessage(error) }),
  })

  return (
    <Drawer open onOpenChange={(open) => !open && onClose()}>
      <Drawer.Content className="max-w-lg">
        <Drawer.Header>
          <Drawer.Title>Datos de regalo</Drawer.Title>
        </Drawer.Header>
        <Drawer.Body className="flex flex-col gap-y-6 overflow-y-auto">
          <div className="flex flex-col gap-y-2">
            <Label>Tipo</Label>
            <RadioGroup value={kind} onValueChange={(v) => setKind(v as GiftKind)}>
              {GIFT_KINDS.map((k) => (
                <div key={k.value} className="flex items-start gap-x-2">
                  <RadioGroup.Item value={k.value} id={`kind-${k.value}`} />
                  <div>
                    <Label htmlFor={`kind-${k.value}`}>{k.label}</Label>
                    <Text size="xsmall" className="text-ui-fg-subtle">{k.description}</Text>
                  </div>
                </div>
              ))}
            </RadioGroup>
          </div>
          {GIFT_TAG_GROUPS.map((group) => (
            <div key={group.key} className="flex flex-col gap-y-2">
              <Label>{group.label}</Label>
              <div className="grid grid-cols-2 gap-2">
                {group.options.map((option) => {
                  const value = giftTag(group.key, option.value)
                  return (
                    <div key={value} className="flex items-center gap-x-2">
                      <Checkbox
                        id={value}
                        checked={selected.has(value)}
                        onCheckedChange={(checked) => toggle(value, checked === true)}
                      />
                      <Label htmlFor={value} className="txt-compact-small font-normal">{option.label}</Label>
                    </div>
                  )
                })}
              </div>
            </div>
          ))}
        </Drawer.Body>
        <Drawer.Footer>
          <Button variant="secondary" onClick={onClose}>Cancelar</Button>
          <Button isLoading={mutation.isPending} onClick={() => mutation.mutate()}>Guardar</Button>
        </Drawer.Footer>
      </Drawer.Content>
    </Drawer>
  )
}

/**
 * Datos que usan el asistente y los filtros de la tienda: si es producto,
 * extra, tarjeta o caja, y para que ocasiones, personas, gustos y edades sirve.
 */
const ProductGiftDataWidget = ({ data }: DetailWidgetProps<AdminProduct>) => {
  const { data: info } = useGiftInfo(data.id)
  const [editing, setEditing] = useState(false)
  const kind = GIFT_KINDS.find((k) => k.value === info?.metadata?.gift_kind)
  const tags = (info?.tags ?? []).map((t) => describeGiftTag(t.value)).filter(Boolean)

  return (
    <Container className="divide-y p-0">
      <div className="flex items-center justify-between px-6 py-4">
        <Heading level="h2">Datos de regalo</Heading>
        <Button size="small" variant="secondary" disabled={!info} onClick={() => setEditing(true)}>
          Editar
        </Button>
      </div>
      <div className="flex flex-col gap-y-3 px-6 py-4">
        <div className="flex items-center justify-between">
          <Text size="small" className="text-ui-fg-subtle">Tipo</Text>
          <Text size="small">{kind?.label ?? "Sin definir"}</Text>
        </div>
        {GIFT_TAG_GROUPS.map((group) => {
          const labels = tags.filter((t) => t!.group.key === group.key).map((t) => t!.option.label)
          return (
            <div key={group.key} className="flex flex-col gap-y-1">
              <Text size="small" className="text-ui-fg-subtle">{group.label}</Text>
              <div className="flex flex-wrap gap-1">
                {labels.length ? (
                  labels.map((label) => (
                    <Badge key={label} size="2xsmall">{label}</Badge>
                  ))
                ) : (
                  <Text size="small" className="text-ui-fg-muted">—</Text>
                )}
              </div>
            </div>
          )
        })}
      </div>
      {editing && info && <EditDrawer info={info} onClose={() => setEditing(false)} />}
    </Container>
  )
}

export const config = defineWidgetConfig({
  zone: "product.details.side.after",
})

export default ProductGiftDataWidget
