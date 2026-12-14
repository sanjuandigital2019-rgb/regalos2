import { ARGENTINA, HttpTypes } from "@lib/store-types"

/** Una sola region: Argentina, en pesos. */
export const listRegions = async (): Promise<HttpTypes.StoreRegion[]> => [ARGENTINA]

export const retrieveRegion = async (_id: string) => ARGENTINA

export const getRegion = async (countryCode: string): Promise<HttpTypes.StoreRegion | null> =>
  countryCode === "ar" ? ARGENTINA : null
