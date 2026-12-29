import { retrieveCart } from "@lib/data/cart"
import AppSignal from "@modules/common/components/app-signal"
import CartDropdown from "../cart-dropdown"

export default async function CartButton() {
  const cart = await retrieveCart().catch(() => null)

  const count = cart?.items?.reduce((sum, item) => sum + item.quantity, 0) ?? 0

  return (
    <>
      <AppSignal message={{ type: "cart", count }} />
      <CartDropdown cart={cart} />
    </>
  )
}
