import { model } from "@medusajs/framework/utils"
import ImportantDate from "./important-date"

/**
 * Persona importante que guarda un cliente registrado, para recibir
 * recordatorios y sugerencias de regalo.
 */
const Recipient = model.define("recipient", {
  id: model.id({ prefix: "rcp" }).primaryKey(),
  name: model.text().searchable(),
  // Pareja, madre, amigo, companero de trabajo...
  relationship: model.text().nullable(),
  // Rango de edad aproximado, el mismo del filtro "edad" (vocabulary.ts): "0-2", "3-5", ..., "60+"
  age_range: model.text().nullable(),
  // Gustos como etiquetas: ["chocolate", "vinos", "plantas"]
  interests: model.array().default([]),
  usual_budget: model.bigNumber().nullable(),
  notes: model.text().nullable(),
  important_dates: model.hasMany(() => ImportantDate, {
    mappedBy: "recipient",
  }),
}).cascades({
  delete: ["important_dates"],
})

export default Recipient
