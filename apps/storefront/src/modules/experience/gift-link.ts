"use client"

/**
 * El link del QR del regalo: lleva la dedicatoria dentro de la dirección (comprimida), así la
 * página del destinatario funciona aunque el sistema todavía no esté en línea. Sin precios.
 */

export type GiftPayload = {
  t: string // para
  f: string // de
  m: string // mensaje
  ft: "pinyon" | "apple" | "fell"
  i: string[] // regalos (handles)
  b: string // caja
  fi: string // terminación
  r: string // cinta
  a?: number // segundos de audio (el audio en sí viaja cuando el sistema esté en línea)
}

const toB64Url = (bytes: Uint8Array) => {
  let s = ""
  bytes.forEach((b) => (s += String.fromCharCode(b)))
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")
}
const fromB64Url = (s: string) => {
  const b = atob(s.replace(/-/g, "+").replace(/_/g, "/"))
  return Uint8Array.from(b, (c) => c.charCodeAt(0))
}

async function pipe(bytes: Uint8Array, stream: CompressionStream | DecompressionStream) {
  const input = new Response(new Uint8Array(bytes).buffer as ArrayBuffer).body as unknown as { pipeThrough: (s: unknown) => BodyInit }
  return new Uint8Array(await new Response(input.pipeThrough(stream)).arrayBuffer())
}

export async function encodeGift(p: GiftPayload): Promise<string> {
  const raw = new TextEncoder().encode(JSON.stringify(p))
  if (typeof CompressionStream !== "undefined") {
    try {
      return "z" + toB64Url(await pipe(raw, new CompressionStream("deflate-raw")))
    } catch {}
  }
  return "j" + toB64Url(raw)
}

export async function decodeGift(d: string): Promise<GiftPayload | null> {
  try {
    const bytes = fromB64Url(d.slice(1))
    const raw = d[0] === "z" ? await pipe(bytes, new DecompressionStream("deflate-raw")) : bytes
    const p = JSON.parse(new TextDecoder().decode(raw)) as GiftPayload
    if (typeof p.m !== "string") return null
    return { ...p, i: Array.isArray(p.i) ? p.i.slice(0, 6) : [] }
  } catch {
    return null
  }
}

export async function giftUrl(p: GiftPayload, countryCode = "ar") {
  return `${window.location.origin}/${countryCode}/experiencia/abrir?d=${await encodeGift(p)}`
}

export async function qrDataUrl(text: string) {
  const QR = await import("qrcode")
  return QR.toDataURL(text, { margin: 1, errorCorrectionLevel: "L", width: 360, color: { dark: "#2b0a24", light: "#00000000" } })
}
