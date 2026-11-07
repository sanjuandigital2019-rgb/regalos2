import { model } from "@medusajs/framework/utils"

/**
 * Feriado: los recargos marcados como "solo feriados" aplican en estas fechas.
 */
const Holiday = model.define("delivery_holiday", {
  id: model.id({ prefix: "dhol" }).primaryKey(),
  // Fecha local "YYYY-MM-DD"
  date: model.text().unique(),
  label: model.text(),
})

export default Holiday
