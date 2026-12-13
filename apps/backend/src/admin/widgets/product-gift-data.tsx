import { defineWidgetConfig } from "@medusajs/admin-sdk"
import { AdminProduct, DetailWidgetProps } from "@medusajs/framework/types"
import { Badge, Button, Checkbox, Container, Drawer, Heading, Input, Label, RadioGroup, Select, Text, toast } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import {
  describeGiftTag,
  GIFT_KINDS,
  GIFT_TAG_GROUPS,
  GiftKind,
  giftTag,
} from "../../modules/gifting/vocabulary"
import { readXp, XP_AUDIENCES, XP_SHAPES, XpData } from "../../modules/gifting/experience"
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
  // Datos de la Experiencia (armado 3D): sin forma ni publico, el producto no aparece ahi
  const saved = readXp(info.metadata)
  const [xp, setXp] = useState<Partial<XpData>>(
    saved ?? { short: "", color: "#4e023f", detail: "#fec203", size: 1, audience: [] }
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
        metadata: {
          ...(info.metadata ?? {}),
          gift_kind: kind,
          xp: kind === "product" && xp.shape && xp.audience?.length ? xp : null,
        },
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
          {kind === "product" && (
            <div className="flex flex-col gap-y-3 rounded-md border p-3">
              <div>
                <Label>Experiencia (caja en 3D)</Label>
                <Text size="xsmall" className="text-ui-fg-subtle">
                  Con forma y público, el producto aparece en la Experiencia y se puede usar en combos.
                </Text>
              </div>
              <div className="flex flex-col gap-y-1">
                <Label htmlFor="xp-short">Nombre corto</Label>
                <Input id="xp-short" maxLength={40} value={xp.short ?? ""} onChange={(e) => setXp({ ...xp, short: e.target.value })} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-y-1">
                  <Label>Forma</Label>
                  <Select value={xp.shape ?? "none"} onValueChange={(v) => setXp({ ...xp, shape: v === "none" ? undefined : (v as XpData["shape"]) })}>
                    <Select.Trigger>
                      <Select.Value />
                    </Select.Trigger>
                    <Select.Content>
                      <Select.Item value="none">Sin forma (no va a la Experiencia)</Select.Item>
                      {XP_SHAPES.map((s) => (
                        <Select.Item key={s.value} value={s.value}>{s.label}</Select.Item>
                      ))}
                    </Select.Content>
                  </Select>
                </div>
                <div className="flex flex-col gap-y-1">
                  <Label>Lugar en la caja</Label>
                  <Select value={String(xp.size ?? 1)} onValueChange={(v) => setXp({ ...xp, size: v === "2" ? 2 : 1 })}>
                    <Select.Trigger>
                      <Select.Value />
                    </Select.Trigger>
                    <Select.Content>
                      <Select.Item value="1">Normal</Select.Item>
                      <Select.Item value="2">Grande (ocupa dos)</Select.Item>
                    </Select.Content>
                  </Select>
                </div>
                <div className="flex flex-col gap-y-1">
                  <Label htmlFor="xp-color">Color principal</Label>
                  <input id="xp-color" type="color" value={xp.color ?? "#4e023f"} onChange={(e) => setXp({ ...xp, color: e.target.value })} />
                </div>
                <div className="flex flex-col gap-y-1">
                  <Label htmlFor="xp-detail">Color del detalle</Label>
                  <input id="xp-detail" type="color" value={xp.detail ?? "#fec203"} onChange={(e) => setXp({ ...xp, detail: e.target.value })} />
                </div>
              </div>
              <div className="flex flex-col gap-y-1">
                <Label>Público</Label>
                <div className="grid grid-cols-2 gap-2">
                  {XP_AUDIENCES.map((a) => (
                    <div key={a.value} className="flex items-center gap-x-2">
                      <Checkbox
                        id={`xp-${a.value}`}
                        checked={xp.audience?.includes(a.value) ?? false}
                        onCheckedChange={(c) =>
                          setXp({
                            ...xp,
                            audience: c === true ? [...(xp.audience ?? []), a.value] : (xp.audience ?? []).filter((x) => x !== a.value),
                          })
                        }
                      />
                      <Label htmlFor={`xp-${a.value}`} className="txt-compact-small font-normal">{a.label}</Label>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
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
