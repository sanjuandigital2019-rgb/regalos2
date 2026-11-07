import { MedusaService } from "@medusajs/framework/utils"
import GiftBoxSize from "./models/box-size"
import Recipient from "./models/recipient"
import ImportantDate from "./models/important-date"

class GiftingModuleService extends MedusaService({
  GiftBoxSize,
  Recipient,
  ImportantDate,
}) {}

export default GiftingModuleService
