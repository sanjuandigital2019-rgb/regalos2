import { randomBytes } from "crypto"

const ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ"

/**
 * Id con prefijo y orden aproximado por tiempo (estilo ULID): 10 caracteres de
 * tiempo y 16 al azar. Ejemplo: order_01JF3Z8K2QH7M4X9RT6VNB5CWD.
 */
export function newId(prefix: string, now = Date.now()): string {
  let time = ""
  let t = now
  for (let i = 0; i < 10; i++) {
    time = ALPHABET[t % 32] + time
    t = Math.floor(t / 32)
  }
  const bytes = randomBytes(16)
  let rand = ""
  for (const b of bytes) {
    rand += ALPHABET[b % 32]
  }
  return `${prefix}_${time}${rand}`
}
