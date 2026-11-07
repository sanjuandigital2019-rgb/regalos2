import { MedusaService } from "@medusajs/framework/utils"
import PartnerPoint from "./models/partner-point"
import OpeningHour from "./models/opening-hour"
import StockMovement from "./models/stock-movement"
import StockThreshold from "./models/stock-threshold"

class PartnerModuleService extends MedusaService({
  PartnerPoint,
  OpeningHour,
  StockMovement,
  StockThreshold,
}) {}

export default PartnerModuleService
