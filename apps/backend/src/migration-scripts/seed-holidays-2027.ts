import type { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { DELIVERY_MODULE } from "../modules/delivery"
import DeliveryModuleService from "../modules/delivery/service"

/**
 * Feriados nacionales 2027 (Ley 27.399). Los trasladables siguen la regla de la
 * ley: martes y miercoles pasan al lunes anterior; jueves y viernes, al lunes
 * siguiente. El 20 de noviembre cae sabado y su traslado lo define un decreto:
 * queda en su fecha y se ajusta desde el admin (Envios > Feriados) si cambia.
 *
 * Corre una sola vez con las migraciones y no duplica fechas ya cargadas.
 */
export const HOLIDAYS_2027 = [
  { date: "2027-01-01", label: "Año Nuevo" },
  { date: "2027-02-08", label: "Carnaval" },
  { date: "2027-02-09", label: "Carnaval" },
  { date: "2027-03-24", label: "Día Nacional de la Memoria por la Verdad y la Justicia" },
  { date: "2027-03-26", label: "Viernes Santo" },
  { date: "2027-04-02", label: "Día del Veterano y de los Caídos en la Guerra de Malvinas" },
  { date: "2027-05-01", label: "Día del Trabajador" },
  { date: "2027-05-25", label: "Día de la Revolución de Mayo" },
  { date: "2027-06-20", label: "Paso a la Inmortalidad del General Manuel Belgrano" },
  { date: "2027-06-21", label: "Paso a la Inmortalidad del General Martín Miguel de Güemes (trasladado)" },
  { date: "2027-07-09", label: "Día de la Independencia" },
  { date: "2027-08-16", label: "Paso a la Inmortalidad del General José de San Martín (trasladado)" },
  { date: "2027-10-11", label: "Día del Respeto a la Diversidad Cultural (trasladado)" },
  { date: "2027-11-20", label: "Día de la Soberanía Nacional" },
  { date: "2027-12-08", label: "Inmaculada Concepción de María" },
  { date: "2027-12-25", label: "Navidad" },
]

export default async function seed_holidays_2027({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const svc: DeliveryModuleService = container.resolve(DELIVERY_MODULE)
  const existing = await svc.listHolidays({ date: HOLIDAYS_2027.map((h) => h.date) }, { select: ["date"] })
  const loaded = new Set(existing.map((h) => h.date))
  const missing = HOLIDAYS_2027.filter((h) => !loaded.has(h.date))
  if (missing.length) {
    await svc.createHolidays(missing)
  }
  logger.info(`Feriados 2027: ${missing.length} nuevos, ${loaded.size} ya estaban.`)
}
