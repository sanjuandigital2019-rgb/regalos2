import { model } from "@medusajs/framework/utils"
import PartnerPoint from "./partner-point"

/**
 * Horario de atencion de un punto aliado. Un dia puede tener varios tramos
 * (por ejemplo 09:00-13:00 y 16:00-20:00).
 */
const OpeningHour = model.define("partner_point_opening_hour", {
  id: model.id({ prefix: "ppoh" }).primaryKey(),
  // 0 = domingo ... 6 = sabado
  weekday: model.number(),
  // Hora local "HH:MM"
  opens_at: model.text(),
  closes_at: model.text(),
  partner_point: model.belongsTo(() => PartnerPoint, {
    mappedBy: "opening_hours",
  }),
})

export default OpeningHour
