/**
 * Puente con la app de Android (apps/android). La app muestra esta misma web y
 * agrega el objeto RegalarIAApp; en un navegador comun no existe y no pasa nada.
 */

export type AppMessage =
  | { type: "cart"; count: number }
  | { type: "staff"; role: "admin" | "guardian" }
  | { type: "print"; title: string; html: string }

declare global {
  interface Window {
    RegalarIAApp?: { postMessage: (message: string) => void }
  }
}

/** Le avisa algo a la app. Devuelve false si se esta en un navegador. */
export function sendToApp(message: AppMessage): boolean {
  if (typeof window === "undefined" || !window.RegalarIAApp) return false
  window.RegalarIAApp.postMessage(JSON.stringify(message))
  return true
}
