import type { MedusaContainer } from "@medusajs/framework/types"
import { createStep, createWorkflow, StepResponse, WorkflowResponse } from "@medusajs/framework/workflows-sdk"

/**
 * Altas, cambios y bajas de la configuracion que se edita desde el admin
 * (tarifas, recargos, franjas, feriados, tamaños de caja). Cada paso sabe
 * deshacerse: si algo falla despues, el dato vuelve a como estaba.
 *
 * Los servicios de Medusa exponen create<Plural>, update<Plural>,
 * softDelete<Plural>, restore<Plural> y retrieve<Singular>.
 */

type Row = Record<string, unknown> & { id: string }

export type RecordTarget = {
  /** Nombre con el que se registro el modulo en el contenedor */
  module: string
  /** Singular y plural de los metodos del servicio, ej. "Holiday" / "Holidays" */
  singular: string
  plural: string
}

type AnyService = Record<string, (...args: unknown[]) => Promise<unknown>>

/**
 * Reglas propias de cada tipo de dato. Lanzan un MedusaError si el cambio no
 * corresponde; reciben el servicio para consultar lo que ya hay cargado.
 */
export type RecordRules = {
  create?: (input: Record<string, unknown>, svc: AnyService, container: MedusaContainer) => Promise<void> | void
  /** next = como quedaria el dato despues del cambio */
  update?: (next: Row, svc: AnyService, container: MedusaContainer) => Promise<void> | void
  remove?: (current: Row, svc: AnyService, container: MedusaContainer) => Promise<void> | void
  /** Campos que hacen falta leer para aplicar las reglas de update y remove */
  fields?: string[]
}

const service = (container: MedusaContainer, target: RecordTarget) => container.resolve(target.module) as AnyService

/** Arma los workflows de alta, cambio y baja de un tipo de dato. */
export function recordWorkflows(name: string, target: RecordTarget, rules: RecordRules = {}) {
  const createRecord = createStep(
    `create-${name}`,
    async (input: Record<string, unknown>, { container }) => {
      const svc = service(container, target)
      await rules.create?.(input, svc, container)
      const created = (await svc[`create${target.plural}`](input)) as Row
      return new StepResponse(created, created.id)
    },
    async (id, { container }) => {
      if (id) await service(container, target)[`delete${target.plural}`]([id])
    }
  )

  const updateRecord = createStep(
    `update-${name}`,
    async (input: Record<string, unknown> & { id: string }, { container }) => {
      const svc = service(container, target)
      const fields = Object.keys(input).filter((k) => k !== "id")
      const ruleFields = rules.fields ?? []
      const current = (await svc[`retrieve${target.singular}`](input.id, {
        select: ["id", ...new Set([...fields, ...ruleFields])],
      })) as Row
      await rules.update?.({ ...current, ...input }, svc, container)
      const before = Object.fromEntries(Object.entries(current).filter(([k]) => k === "id" || fields.includes(k))) as Row
      const updated = (await svc[`update${target.plural}`](input)) as Row
      return new StepResponse(updated, before)
    },
    async (before, { container }) => {
      if (before) await service(container, target)[`update${target.plural}`](before)
    }
  )

  const deleteRecord = createStep(
    `delete-${name}`,
    async (input: { id: string }, { container }) => {
      const svc = service(container, target)
      // Confirma que existe: si no, el retrieve devuelve un 404 claro
      const current = (await svc[`retrieve${target.singular}`](input.id, {
        select: ["id", ...(rules.fields ?? [])],
      })) as Row
      await rules.remove?.(current, svc, container)
      await svc[`softDelete${target.plural}`]([input.id])
      return new StepResponse({ id: input.id, deleted: true }, input.id)
    },
    async (id, { container }) => {
      if (id) await service(container, target)[`restore${target.plural}`]([id])
    }
  )

  return {
    create: createWorkflow(`create-${name}`, (input: Record<string, unknown>) => new WorkflowResponse(createRecord(input))),
    update: createWorkflow(
      `update-${name}`,
      (input: Record<string, unknown> & { id: string }) => new WorkflowResponse(updateRecord(input))
    ),
    remove: createWorkflow(`delete-${name}`, (input: { id: string }) => new WorkflowResponse(deleteRecord(input))),
  }
}
