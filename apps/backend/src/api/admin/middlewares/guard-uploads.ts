import type { MedusaNextFunction, MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MAX_UPLOAD_FILES, MAX_UPLOAD_REQUEST_BYTES, uploadProblem, UploadedFile } from "../../../lib/upload-guard"

const isUpload = (req: MedusaRequest) =>
  req.method === "POST" && req.originalUrl.split("?")[0].replace(/\/+$/, "") === "/admin/uploads"

/**
 * Antes de que Medusa lea el archivo (va registrado en "/admin*", que corre
 * primero): corta por el largo que declara el pedido. Node no deja que el
 * cuerpo pase de ese largo, asi que nunca entra a memoria algo mas grande.
 */
export function limitUploadSize(req: MedusaRequest, res: MedusaResponse, next: MedusaNextFunction) {
  if (!isUpload(req)) {
    return next()
  }
  const length = Number(req.headers["content-length"])
  if (!Number.isFinite(length) || length <= 0) {
    return res.status(411).json({ type: "invalid_data", message: "No se pudo leer el archivo. Probá de nuevo." })
  }
  if (length > MAX_UPLOAD_REQUEST_BYTES) {
    return res
      .status(413)
      .json({
        type: "invalid_data",
        message: `Las fotos pesan demasiado. Subí hasta ${MAX_UPLOAD_FILES} por vez, de 8 MB como máximo cada una.`,
      })
  }
  next()
}

/** Despues de que Medusa lee los archivos: cada uno tiene que ser una foto de verdad. */
export function checkUploadedImages(req: MedusaRequest, res: MedusaResponse, next: MedusaNextFunction) {
  const files = (req as MedusaRequest & { files?: UploadedFile[] }).files
  if (!Array.isArray(files) || !files.length) {
    return res.status(400).json({ type: "invalid_data", message: "Elegí al menos una foto." })
  }
  if (files.length > MAX_UPLOAD_FILES) {
    return res.status(400).json({ type: "invalid_data", message: `Subí hasta ${MAX_UPLOAD_FILES} fotos por vez.` })
  }
  const problem = files.map(uploadProblem).find(Boolean)
  if (problem) {
    return res.status(400).json({ type: "invalid_data", message: problem })
  }
  next()
}
