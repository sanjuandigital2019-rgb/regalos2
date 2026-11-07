import { defineLink } from "@medusajs/framework/utils"
import StockLocationModule from "@medusajs/medusa/stock-location"
import PartnerModule from "../modules/partner"

// Cada punto aliado es una stock location de Medusa: ahi vive su stock.
export default defineLink(
  PartnerModule.linkable.partnerPoint,
  StockLocationModule.linkable.stockLocation
)
