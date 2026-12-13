import {
  CalculatedShippingOptionPrice,
  CalculateShippingOptionPriceContext,
  CreateFulfillmentResult,
  FulfillmentOption,
  ValidateFulfillmentDataContext,
} from "@medusajs/framework/types"
import { AbstractFulfillmentProviderService, MedusaError } from "@medusajs/framework/utils"

import { readQuote } from "../../lib/delivery-quote-token"

export const ENVIO_OPTION_ID = "envio-a-domicilio"

/**
 * Envio propio de RegalarIA. El precio sale del motor logistico: el backend lo
 * calcula (punto, distancia, franja, demanda, feriados), lo firma y lo guarda
 * en el metodo de envio. Este proveedor solo acepta metodos con una cotizacion
 * firmada para ese carrito y ese punto, y devuelve ese precio.
 *
 * La entrega la coordina el Guardian desde la ficha de Entregas, asi que crear
 * o cancelar el envio no llama a ningun servicio externo.
 */
class EnvioProviderService extends AbstractFulfillmentProviderService {
  static identifier = "envio"

  async getFulfillmentOptions(): Promise<FulfillmentOption[]> {
    return [{ id: ENVIO_OPTION_ID, name: "Envío a domicilio" }]
  }

  async validateOption(data: Record<string, unknown>): Promise<boolean> {
    return data.id === ENVIO_OPTION_ID
  }

  async canCalculate(): Promise<boolean> {
    return true
  }

  private quoteFor(
    data: Record<string, unknown> | undefined,
    cartId: unknown,
    locationId: unknown,
    checkExpiry: boolean
  ) {
    const quote = readQuote(data?.quote, checkExpiry ? Date.now() : null)
    if (!quote || quote.cart_id !== cartId || (locationId && quote.location_id !== locationId)) {
      return null
    }
    return quote
  }

  async validateFulfillmentData(
    _optionData: Record<string, unknown>,
    data: Record<string, unknown>,
    context: ValidateFulfillmentDataContext
  ): Promise<Record<string, unknown>> {
    const quote = this.quoteFor(data, context.id, context.from_location?.id, true)
    if (!quote) {
      throw new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        "El envío se calcula al confirmar la dirección y la fecha de entrega."
      )
    }
    return { quote: data.quote, location_id: quote.location_id, amount: quote.amount }
  }

  async calculatePrice(
    _optionData: Record<string, unknown>,
    data: Record<string, unknown>,
    context: CalculateShippingOptionPriceContext
  ): Promise<CalculatedShippingOptionPrice> {
    // Sin mirar el vencimiento: Medusa recalcula al cambiar el carrito y un error
    // ahi trabaria la compra. El vencimiento se controla al pagar (validate-delivery).
    const quote = this.quoteFor(data, context.id, context.from_location?.id, false)
    if (!quote) {
      // Pasa al listar las opciones sin cotizar: Medusa la muestra sin precio
      throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "El envío se calcula con la dirección de entrega.")
    }
    return { calculated_amount: quote.amount, is_calculated_price_tax_inclusive: true }
  }

  async createFulfillment(): Promise<CreateFulfillmentResult> {
    return { data: {}, labels: [] }
  }

  async cancelFulfillment(): Promise<Record<string, unknown>> {
    return {}
  }

  async createReturnFulfillment(): Promise<CreateFulfillmentResult> {
    return { data: {}, labels: [] }
  }
}

export default EnvioProviderService
