import { isEmpty } from "./isEmpty"

type ConvertToLocaleParams = {
  amount: number
  currency_code: string
  minimumFractionDigits?: number
  maximumFractionDigits?: number
  locale?: string
}

export const convertToLocale = ({
  amount,
  currency_code,
  minimumFractionDigits,
  maximumFractionDigits,
  locale = "es-AR",
}: ConvertToLocaleParams) => {
  if (!currency_code || isEmpty(currency_code)) {
    return amount.toString()
  }
  // En pesos los precios se muestran sin centavos: $ 4.500
  const wholeUnits = currency_code.toLowerCase() === "ars"
  const minDigits = minimumFractionDigits ?? (wholeUnits ? 0 : undefined)
  const maxDigits =
    maximumFractionDigits ?? (wholeUnits ? Math.max(0, minDigits ?? 0) : undefined)
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: currency_code,
    minimumFractionDigits: minDigits,
    maximumFractionDigits: maxDigits,
  }).format(amount)
}
