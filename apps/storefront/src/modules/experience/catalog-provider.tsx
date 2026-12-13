"use client"

import { useState } from "react"

import { ExperienceCatalog, registerCatalog } from "./catalog"

/**
 * Registra el catálogo real (traído en el servidor) antes de mostrar la
 * Experiencia o los combos, para que todo lo lea del mismo lugar.
 */
export default function CatalogProvider({ catalog, children }: { catalog: ExperienceCatalog; children: React.ReactNode }) {
  useState(() => {
    registerCatalog(catalog)
    return true
  })
  return <>{children}</>
}
