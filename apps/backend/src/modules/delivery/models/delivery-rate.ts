import { model } from "@medusajs/framework/utils"
import RateSurcharge from "./rate-surcharge"

/**
 * Tarifa de envio que usa el cotizador:
 * envio = (base + km x por_km) x factor de franja x factor de demanda
 * Todos los valores se editan desde el admin, sin programar.
 */
const DeliveryRate = model.define("delivery_rate", {
  id: model.id({ prefix: "drate" }).primaryKey(),
  name: model.text(),
  currency_code: model.text(),
  base_amount: model.bigNumber(),
  per_km_amount: model.bigNumber(),
  // Recargo fijo cuando el pedido se divide entre dos puntos
  split_surcharge_amount: model.bigNumber().default(0),
  // Distancia maxima de entrega en km por calle
  max_distance_km: model.float().default(25),
  // Coeficiente para pasar de distancia en linea recta a distancia por calle
  road_factor: model.float().default(1.3),
  // Velocidad promedio de la mensajeria, para estimar tiempos
  average_speed_kmh: model.float().default(25),
  // Ocupacion de la franja (0 a 1) a partir de la cual sube el precio
  demand_threshold: model.float().default(0.8),
  demand_factor: model.float().default(1.2),
  // Redondeo del precio final (por ejemplo, a 10 pesos)
  round_to: model.number().default(10),
  is_active: model.boolean().default(true),
  surcharges: model.hasMany(() => RateSurcharge, { mappedBy: "rate" }),
}).cascades({
  delete: ["surcharges"],
})

export default DeliveryRate
