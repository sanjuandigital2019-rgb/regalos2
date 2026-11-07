import { defineLink } from "@medusajs/framework/utils"
import ProductModule from "@medusajs/medusa/product"
import GiftingModule from "../modules/gifting"

// La caja fisica que se vende para cada tamano.
export default defineLink(
  GiftingModule.linkable.giftBoxSize,
  ProductModule.linkable.productVariant
)
