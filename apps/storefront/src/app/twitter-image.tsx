import { renderShareImage } from "@lib/og-image"

export const alt = "Regalos: el regalo justo, sin vueltas"
export const size = { width: 1200, height: 630 }
export const contentType = "image/png"

export default function Image() {
  return renderShareImage()
}
