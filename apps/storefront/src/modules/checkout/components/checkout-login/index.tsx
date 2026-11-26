import GoogleButton from "@modules/account/components/google-button"
import LoginTemplate from "@modules/account/templates/login-template"
import LocalizedClientLink from "@modules/common/components/localized-client-link"

type Props = {
  /** Con el ingreso con Google activo, es la única forma de ingresar para pagar */
  googleOnly: boolean
  /** A dónde volver después de ingresar */
  returnTo: string
}

/** Antes de pagar: se pide ingresar con la cuenta. El carrito se conserva al ingresar. */
const CheckoutLogin = ({ googleOnly, returnTo }: Props) => {
  return (
    <div className="content-container flex flex-col items-center py-12 gap-y-6" data-testid="checkout-login">
      <div className="max-w-md text-center flex flex-col gap-y-2">
        <h1 className="font-display text-3xl">Ingresá para terminar tu compra</h1>
        <p className="text-base-regular text-ui-fg-subtle">
          Tu carrito te espera. Con tu cuenta seguís tus pedidos y te avisamos cuando el regalo llega.
        </p>
      </div>
      {googleOnly ? (
        <div className="w-full max-w-sm">
          <GoogleButton returnTo={returnTo} only />
        </div>
      ) : (
        <LoginTemplate />
      )}
      <LocalizedClientLink href="/cart" className="text-small-regular text-ui-fg-interactive underline">
        Volver al carrito
      </LocalizedClientLink>
    </div>
  )
}

export default CheckoutLogin
