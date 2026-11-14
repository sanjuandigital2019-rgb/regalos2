import { renderShareImage } from "@lib/og-image"

export const alt = "RegalarIA: regalar bien, sin complicaciones"
export const size = { width: 1200, height: 630 }
export const contentType = "image/png"

export default async function Image() {
  return renderShareImage()
}
