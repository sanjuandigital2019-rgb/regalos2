import { PRODUCT_INDEX_NAME, priceAttribute } from "@lib/search-client"

export const OPTION_VALUES_ATTRIBUTE = "option_values"
export const CATEGORY_ATTRIBUTE = "category"
// The index calls the product's tags "labels".
export const LABELS_ATTRIBUTE = "labels"
// true si el producto se puede comprar ahora
export const IN_STOCK_ATTRIBUTE = "in_stock"

export const getSortOptions = (currencyCode: string) => {
  const minPrice = priceAttribute("min_price", currencyCode)

  return [
    { value: PRODUCT_INDEX_NAME, label: "Relevancia" },
    {
      value: `${PRODUCT_INDEX_NAME}/sort/created_at:desc`,
      label: "Más nuevos",
    },
    {
      value: `${PRODUCT_INDEX_NAME}/sort/${minPrice}:asc`,
      label: "Menor precio",
    },
    {
      value: `${PRODUCT_INDEX_NAME}/sort/${minPrice}:desc`,
      label: "Mayor precio",
    },
    { value: `${PRODUCT_INDEX_NAME}/sort/title:asc`, label: "Nombre: A a Z" },
    { value: `${PRODUCT_INDEX_NAME}/sort/title:desc`, label: "Nombre: Z a A" },
  ]
}
