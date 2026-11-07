import { model } from "@medusajs/framework/utils"
import Recipient from "./recipient"

/**
 * Fecha importante de una persona (cumpleanos, aniversario...). Se repite
 * todos los anos y dispara un recordatorio unos dias antes.
 */
const ImportantDate = model.define("important_date", {
  id: model.id({ prefix: "idate" }).primaryKey(),
  kind: model.enum(["birthday", "anniversary", "other"]).default("other"),
  label: model.text(),
  month: model.number(),
  day: model.number(),
  // Ano de origen, opcional (para calcular edad o anos de aniversario)
  year: model.number().nullable(),
  remind_days_before: model.number().default(7),
  // Ultimo ano en que se envio el recordatorio, para no repetirlo
  last_reminded_year: model.number().nullable(),
  recipient: model.belongsTo(() => Recipient, {
    mappedBy: "important_dates",
  }),
}).indexes([{ on: ["month", "day"] }])

export default ImportantDate
