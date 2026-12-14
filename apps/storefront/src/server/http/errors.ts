import { isAppError } from "../errors"

/** Mensaje para mostrar: el de un error de negocio, o uno general (el detalle queda en el log). */
export function errorMessage(error: unknown, fallback = "Algo salió mal. Probá de nuevo."): string {
  if (isAppError(error) && error.type !== "unexpected_state") {
    return error.message
  }
  if (isAppError(error)) {
    return error.message || fallback
  }
  console.error(error)
  return fallback
}
