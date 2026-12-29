const NOTICES: Record<string, string> = {
  payment_failed: "El pago no se completó. Podés probar de nuevo o usar otro medio de pago.",
  payment_pending:
    "Estamos confirmando tu pago con Mercado Pago. No vuelvas a pagar: en unos minutos vas a ver el pedido en tu cuenta.",
  payment_unknown:
    "Si terminaste el pago, tu pedido se confirma solo: miralo en Mi cuenta, en Pedidos. No hace falta que pagues de nuevo.",
  payment_closed:
    "Cerraste la ventana de pago. Si ya pagaste, no vuelvas a pagar: tu pedido se confirma solo en unos minutos. Si no, podés pagar ahora.",
  payment_refunded:
    "El pago entró, pero el pedido ya había vencido o se había pagado antes. Te devolvemos el dinero por Mercado Pago.",
}

/** Resultado del pago al volver de Mercado Pago. Solo muestra textos propios, nunca lo que venga en la URL. */
const PaymentNotice = ({ code }: { code?: string | string[] }) => {
  const text = typeof code === "string" && Object.hasOwn(NOTICES, code) ? NOTICES[code] : null
  if (!text) return null
  return (
    <div
      role="alert"
      className={`mb-8 rounded-rounded border p-4 text-sm ${
        code === "payment_failed"
          ? "border-red-200 bg-red-50 text-red-800"
          : "border-amber-200 bg-amber-50 text-amber-900"
      }`}
      data-testid="payment-notice"
    >
      {text}
    </div>
  )
}

export default PaymentNotice
