import { HttpTypes } from "@lib/store-types"
import { Text } from "@modules/common/components/ui"

type OrderDetailsProps = {
  order: HttpTypes.StoreOrder
  showStatus?: boolean
}

const OrderDetails = ({ order, showStatus }: OrderDetailsProps) => {
  const STATUS: Record<string, string> = {
    not_fulfilled: "Preparando",
    partially_fulfilled: "Preparado en parte",
    fulfilled: "Preparado",
    partially_shipped: "Enviado en parte",
    shipped: "Enviado",
    partially_delivered: "Entregado en parte",
    delivered: "Entregado",
    canceled: "Cancelado",
    not_paid: "Sin pagar",
    awaiting: "Esperando el pago",
    authorized: "Autorizado",
    partially_captured: "Cobrado en parte",
    captured: "Pagado",
    partially_refunded: "Devuelto en parte",
    refunded: "Devuelto",
    requires_action: "Requiere acción",
    scheduled: "Programado",
    received: "Pedido recibido",
    preparing: "Preparando",
    ready_for_pickup: "Listo para salir",
    problem: "Con un problema",
    cancelled: "Cancelado",
    expired: "Vencido sin pagar",
  }
  const formatStatus = (str: string) => {
    const formatted = str.split("_").join(" ")

    return STATUS[str] ?? formatted.slice(0, 1).toUpperCase() + formatted.slice(1)
  }

  return (
    <div>
      <Text>
        Registramos tu pedido con el email{" "}
        <span
          className="text-ui-fg-medium-plus font-semibold"
          data-testid="order-email"
        >
          {order.email}
        </span>
        .
      </Text>
      <Text className="mt-2">
        Fecha:{" "}
        <span data-testid="order-date">
          {new Intl.DateTimeFormat("es-AR", { dateStyle: "long" }).format(new Date(order.created_at))}
        </span>
      </Text>
      <Text className="mt-2 text-ui-fg-interactive">
        Pedido número: <span data-testid="order-id">{order.display_id}</span>
      </Text>

      <div className="flex items-center text-compact-small gap-x-4 mt-4">
        {showStatus && (
          <>
            <Text>
              Estado del pedido:{" "}
              <span className="text-ui-fg-subtle " data-testid="order-status">
                {formatStatus(order.fulfillment_status)}
              </span>
            </Text>
            <Text>
              Estado del pago:{" "}
              <span
                className="text-ui-fg-subtle "
                sata-testid="order-payment-status"
              >
                {formatStatus(order.payment_status)}
              </span>
            </Text>
          </>
        )}
      </div>
    </div>
  )
}

export default OrderDetails
