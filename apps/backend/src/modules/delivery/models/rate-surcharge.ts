import { model } from "@medusajs/framework/utils"
import DeliveryRate from "./delivery-rate"

/**
 * Factor de franja: multiplica el envio en ciertos dias u horarios
 * (domingos, feriados, de noche). Si aplican varios, se usa el mayor.
 */
const RateSurcharge = model.define("delivery_rate_surcharge", {
  id: model.id({ prefix: "drsur" }).primaryKey(),
  label: model.text(),
  // 0 = domingo ... 6 = sabado; vacio = todos los dias
  weekday: model.number().nullable(),
  // Si es verdadero, aplica solo en feriados cargados
  holidays_only: model.boolean().default(false),
  // Tramo horario local "HH:MM"; vacio = todo el dia
  starts_at: model.text().nullable(),
  ends_at: model.text().nullable(),
  factor: model.float(),
  rate: model.belongsTo(() => DeliveryRate, { mappedBy: "surcharges" }),
})

export default RateSurcharge
