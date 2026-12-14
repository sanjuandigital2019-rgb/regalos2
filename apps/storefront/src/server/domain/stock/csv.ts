import { QuantityMode } from "./types"

export type StockCsvRow = {
  line: number
  sku: string
  location: string
  quantity: number
  mode: QuantityMode
}

export type StockCsvResult = {
  rows: StockCsvRow[]
  errors: { line: number; message: string }[]
}

const HEADER_ALIASES: Record<string, "sku" | "location" | "quantity" | "mode"> = {
  sku: "sku",
  codigo: "sku",
  punto: "location",
  ubicacion: "location",
  cantidad: "quantity",
  stock: "quantity",
  modo: "mode",
}

const normalize = (value: string) =>
  value
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")

function detectDelimiter(headerLine: string): string {
  const counts = [";", ",", "\t"].map((d) => [d, headerLine.split(d).length] as const)
  counts.sort((a, b) => b[1] - a[1])
  return counts[0][1] > 1 ? counts[0][0] : ","
}

function splitLine(line: string, delimiter: string): string[] {
  const cells: string[] = []
  let cell = ""
  let quoted = false
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (quoted) {
      if (ch === '"' && line[i + 1] === '"') {
        cell += '"'
        i++
      } else if (ch === '"') {
        quoted = false
      } else {
        cell += ch
      }
    } else if (ch === '"') {
      quoted = true
    } else if (ch === delimiter) {
      cells.push(cell)
      cell = ""
    } else {
      cell += ch
    }
  }
  cells.push(cell)
  return cells.map((c) => c.trim())
}

function parseMode(value: string | undefined): QuantityMode | null {
  const v = normalize(value ?? "")
  if (!v || v === "fijar" || v === "set") {
    return "set"
  }
  if (v === "sumar" || v === "add") {
    return "add"
  }
  return null
}

/**
 * Lee una planilla de stock exportada de Excel o Google Sheets.
 * Columnas: sku, punto, cantidad y opcionalmente modo ("fijar" o "sumar").
 * Acepta separador ";" (Excel en espanol), "," o tabulador.
 */
export function parseStockCsv(text: string): StockCsvResult {
  const lines = text.replace(/^﻿/, "").split(/\r?\n/)
  const headerIndex = lines.findIndex((l) => l.trim() !== "")
  if (headerIndex === -1) {
    return { rows: [], errors: [{ line: 1, message: "La planilla está vacía." }] }
  }

  const delimiter = detectDelimiter(lines[headerIndex])
  const headers = splitLine(lines[headerIndex], delimiter).map((h) => HEADER_ALIASES[normalize(h)])
  const col = (name: "sku" | "location" | "quantity" | "mode") => headers.indexOf(name)
  const missing = (["sku", "location", "quantity"] as const).filter((c) => col(c) === -1)
  if (missing.length) {
    const names = { sku: "sku", location: "punto", quantity: "cantidad" }
    return {
      rows: [],
      errors: [
        {
          line: headerIndex + 1,
          message: `Faltan columnas: ${missing.map((m) => names[m]).join(", ")}.`,
        },
      ],
    }
  }

  const rows: StockCsvRow[] = []
  const errors: StockCsvResult["errors"] = []
  for (let i = headerIndex + 1; i < lines.length; i++) {
    if (lines[i].trim() === "") {
      continue
    }
    const line = i + 1
    const cells = splitLine(lines[i], delimiter)
    const sku = cells[col("sku")] ?? ""
    const location = cells[col("location")] ?? ""
    const rawQuantity = (cells[col("quantity")] ?? "").replace(/\s/g, "")
    const mode = parseMode(col("mode") === -1 ? undefined : cells[col("mode")])

    if (!sku || !location) {
      errors.push({ line, message: "Falta el sku o el punto." })
      continue
    }
    if (!/^-?\d+$/.test(rawQuantity)) {
      errors.push({ line, message: `Cantidad inválida: "${rawQuantity}". Usá números enteros sin separadores.` })
      continue
    }
    if (!mode) {
      errors.push({ line, message: 'El modo tiene que ser "fijar" o "sumar".' })
      continue
    }
    const quantity = Number(rawQuantity)
    if (mode === "set" && quantity < 0) {
      errors.push({ line, message: "Para fijar el stock la cantidad no puede ser negativa." })
      continue
    }
    rows.push({ line, sku, location, quantity, mode })
  }
  return { rows, errors }
}
