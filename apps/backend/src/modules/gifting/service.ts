import { MedusaService } from "@medusajs/framework/utils"
import GiftBoxSize from "./models/box-size"
import Recipient from "./models/recipient"
import ImportantDate from "./models/important-date"
import GiftCombo from "./models/combo"

class GiftingModuleService extends MedusaService({
  GiftBoxSize,
  Recipient,
  ImportantDate,
  // Los combos se registran como "GiftBundle": con "Combo", los tipos de Medusa
  // pluralizan "Comboes" y el runtime "Combos", y los metodos no coinciden
  GiftBundle: GiftCombo,
}) {}

export default GiftingModuleService
