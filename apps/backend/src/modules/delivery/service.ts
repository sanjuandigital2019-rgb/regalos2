import { MedusaService } from "@medusajs/framework/utils"
import Delivery from "./models/delivery"
import DeliveryEvent from "./models/delivery-event"
import DeliveryRate from "./models/delivery-rate"
import RateSurcharge from "./models/rate-surcharge"
import DeliveryWindow from "./models/delivery-window"
import Holiday from "./models/holiday"

class DeliveryModuleService extends MedusaService({
  Delivery,
  DeliveryEvent,
  DeliveryRate,
  RateSurcharge,
  DeliveryWindow,
  Holiday,
}) {}

export default DeliveryModuleService
