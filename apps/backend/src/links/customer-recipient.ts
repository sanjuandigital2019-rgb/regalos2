import { defineLink } from "@medusajs/framework/utils"
import CustomerModule from "@medusajs/medusa/customer"
import GiftingModule from "../modules/gifting"

// Personas importantes que guarda cada cliente registrado.
export default defineLink(CustomerModule.linkable.customer, {
  linkable: GiftingModule.linkable.recipient,
  isList: true,
})
