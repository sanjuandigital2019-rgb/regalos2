import { mkdir, writeFile } from "fs/promises"
import path from "path"

import { AppError } from "./errors"
import { newId } from "./ids"

/** Bucket publico de Supabase Storage con las fotos de productos. */
export const PRODUCT_BUCKET = process.env.SUPABASE_STORAGE_BUCKET || "productos"

const EXTENSIONS: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
}

/** Carpeta local para las fotos cuando no hay Supabase (solo desarrollo). */
export const LOCAL_UPLOADS = path.join(process.cwd(), ".uploads")

/**
 * Guarda una foto ya validada (ver upload-guard) y devuelve su URL publica.
 * En produccion va a Supabase Storage con la clave service_role; en
 * desarrollo sin Supabase queda en .uploads y la sirve /api/fotos.
 */
export async function storeProductImage(buffer: Buffer, mime: string): Promise<string> {
  const ext = EXTENSIONS[mime]
  if (!ext) throw new AppError(AppError.Types.INVALID_DATA, "Tipo de foto no permitido.")
  const name = `${newId("img").toLowerCase()}.${ext}`
  const url = process.env.SUPABASE_URL?.replace(/\/$/, "")
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY

  if (url && key) {
    const response = await fetch(`${url}/storage/v1/object/${PRODUCT_BUCKET}/${name}`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        apikey: key,
        "Content-Type": mime,
        "Cache-Control": "31536000",
        "x-upsert": "false",
      },
      body: new Uint8Array(buffer),
      signal: AbortSignal.timeout(30_000),
    })
    if (!response.ok) {
      console.error("Supabase Storage respondió", response.status, (await response.text()).slice(0, 300))
      throw new AppError(AppError.Types.UNEXPECTED_STATE, "No pudimos guardar la foto. Probá de nuevo.")
    }
    return `${url}/storage/v1/object/public/${PRODUCT_BUCKET}/${name}`
  }

  if (process.env.NODE_ENV === "production") {
    throw new AppError(
      AppError.Types.UNEXPECTED_STATE,
      "Falta configurar Supabase Storage (SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY)."
    )
  }
  await mkdir(LOCAL_UPLOADS, { recursive: true })
  await writeFile(path.join(LOCAL_UPLOADS, name), buffer)
  return `/api/fotos/${name}`
}
