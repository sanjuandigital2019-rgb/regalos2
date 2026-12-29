"use client"

import { useEffect } from "react"

import { type AppMessage, sendToApp } from "@lib/app"

/** Mantiene al dia la barra de la app (carrito, rol del equipo). No dibuja nada. */
export default function AppSignal({ message }: { message: AppMessage }) {
  const text = JSON.stringify(message)
  useEffect(() => {
    sendToApp(JSON.parse(text) as AppMessage)
  }, [text])
  return null
}
