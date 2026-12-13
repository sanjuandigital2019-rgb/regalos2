import { Button, Checkbox, Drawer, Input, Label, Select, Switch, Text, toast } from "@medusajs/ui"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { FormEvent, useState } from "react"
import { errorMessage, sdk } from "../lib/sdk"

export type FieldSpec = {
  key: string
  label: string
  type: "text" | "number" | "time" | "date" | "weekday" | "switch" | "select" | "multiselect"
  hint?: string
  required?: boolean
  /** Para type "select" y "multiselect" (en multiselect el valor es la lista elegida, en orden) */
  options?: { value: string; label: string }[]
  /** Solo al crear (por ejemplo, la fecha de un feriado) */
  createOnly?: boolean
  step?: string
}

export const WEEKDAYS = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"]

type Props = {
  title: string
  fields: FieldSpec[]
  /** Valores actuales; null para un alta */
  record: Record<string, unknown> | null
  defaults?: Record<string, unknown>
  /** Ruta del alta y de la edicion */
  createPath: string
  updatePath: (id: string) => string
  /** Claves de las consultas a refrescar al guardar */
  invalidate: string[]
  open: boolean
  onOpenChange: (open: boolean) => void
}

const toText = (v: unknown) => (v === null || v === undefined ? "" : String(v))

/** Alta y edicion de un registro de configuracion a partir de la lista de campos. */
export const RecordDrawer = ({ title, fields, record, defaults, createPath, updatePath, invalidate, open, onOpenChange }: Props) => {
  const queryClient = useQueryClient()
  const [values, setValues] = useState<Record<string, unknown>>(() => ({ ...defaults, ...record }))
  const set = (key: string, value: unknown) => setValues((v) => ({ ...v, [key]: value }))
  const visible = fields.filter((f) => !(record && f.createOnly))

  const mutation = useMutation({
    mutationFn: () => {
      const body: Record<string, unknown> = {}
      for (const f of visible) {
        const raw = values[f.key]
        if (f.type === "switch") {
          body[f.key] = Boolean(raw)
        } else if (f.type === "multiselect") {
          body[f.key] = Array.isArray(raw) ? raw : []
        } else if (f.type === "number") {
          if (toText(raw).trim() !== "") body[f.key] = Number(raw)
        } else if (f.type === "weekday") {
          body[f.key] = toText(raw) === "" ? null : Number(raw)
        } else {
          const text = toText(raw).trim()
          if (text !== "") body[f.key] = text
          else if (!f.required && record) body[f.key] = null
        }
      }
      return sdk.client.fetch(record ? updatePath(String(record.id)) : createPath, { method: "POST", body })
    },
    onSuccess: () => {
      toast.success("Guardado")
      invalidate.forEach((key) => queryClient.invalidateQueries({ queryKey: [key] }))
      onOpenChange(false)
    },
    onError: (e) => toast.error(errorMessage(e)),
  })

  const submit = (e: FormEvent) => {
    e.preventDefault()
    mutation.mutate()
  }

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <Drawer.Content>
        <form onSubmit={submit} className="flex h-full flex-col">
          <Drawer.Header>
            <Drawer.Title>{title}</Drawer.Title>
          </Drawer.Header>
          <Drawer.Body className="flex flex-col gap-4 overflow-y-auto">
            {visible.map((f) => (
              <div key={f.key} className="flex flex-col gap-1">
                {f.type === "switch" ? (
                  <div className="flex items-center gap-2">
                    <Switch id={f.key} checked={Boolean(values[f.key])} onCheckedChange={(v) => set(f.key, v)} />
                    <Label htmlFor={f.key}>{f.label}</Label>
                  </div>
                ) : f.type === "multiselect" ? (
                  <>
                    <Label>{f.label}</Label>
                    <div className="grid grid-cols-2 gap-2">
                      {(f.options ?? []).map((o) => {
                        const list = Array.isArray(values[f.key]) ? (values[f.key] as string[]) : []
                        const id = `${f.key}-${o.value}`
                        return (
                          <div key={o.value} className="flex items-center gap-2">
                            <Checkbox
                              id={id}
                              checked={list.includes(o.value)}
                              onCheckedChange={(c) =>
                                set(f.key, c === true ? [...list, o.value] : list.filter((x) => x !== o.value))
                              }
                            />
                            <Label htmlFor={id} className="txt-compact-small font-normal">
                              {o.label}
                            </Label>
                          </div>
                        )
                      })}
                    </div>
                  </>
                ) : f.type === "weekday" || f.type === "select" ? (
                  <>
                    <Label>{f.label}</Label>
                    <Select
                      value={toText(values[f.key]) || "none"}
                      onValueChange={(v) => set(f.key, v === "none" ? "" : v)}
                    >
                      <Select.Trigger>
                        <Select.Value />
                      </Select.Trigger>
                      <Select.Content>
                        {f.type === "weekday" && <Select.Item value="none">Todos los días</Select.Item>}
                        {(f.type === "weekday"
                          ? WEEKDAYS.map((d, i) => ({ value: String(i), label: d }))
                          : f.options ?? []
                        ).map((o) => (
                          <Select.Item key={o.value} value={o.value}>
                            {o.label}
                          </Select.Item>
                        ))}
                      </Select.Content>
                    </Select>
                  </>
                ) : (
                  <>
                    <Label htmlFor={f.key}>{f.label}</Label>
                    <Input
                      id={f.key}
                      type={f.type}
                      step={f.step}
                      required={f.required}
                      value={toText(values[f.key])}
                      onChange={(e) => set(f.key, e.target.value)}
                    />
                  </>
                )}
                {f.hint && (
                  <Text size="small" className="text-ui-fg-subtle">
                    {f.hint}
                  </Text>
                )}
              </div>
            ))}
          </Drawer.Body>
          <Drawer.Footer>
            <Drawer.Close asChild>
              <Button variant="secondary" type="button">
                Cancelar
              </Button>
            </Drawer.Close>
            <Button type="submit" isLoading={mutation.isPending}>
              Guardar
            </Button>
          </Drawer.Footer>
        </form>
      </Drawer.Content>
    </Drawer>
  )
}

/** Boton de borrar con confirmacion del navegador. */
export function useDeleteRecord(invalidate: string[]) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (path: string) => sdk.client.fetch(path, { method: "DELETE" }),
    onSuccess: () => {
      toast.success("Borrado")
      invalidate.forEach((key) => queryClient.invalidateQueries({ queryKey: [key] }))
    },
    onError: (e) => toast.error(errorMessage(e)),
  })
}
