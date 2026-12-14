import { parseStockCsv } from "../csv"

describe("parseStockCsv", () => {
  it("lee planillas de Excel en espanol con punto y coma y modo opcional", () => {
    const csv = "﻿SKU;Punto;Cantidad;Modo\r\nCHOCO-PREMIUM;Punto Centro;10;\r\nVINO-MALBEC;Punto Sur;3;sumar\r\n"
    expect(parseStockCsv(csv)).toEqual({
      rows: [
        { line: 2, sku: "CHOCO-PREMIUM", location: "Punto Centro", quantity: 10, mode: "set" },
        { line: 3, sku: "VINO-MALBEC", location: "Punto Sur", quantity: 3, mode: "add" },
      ],
      errors: [],
    })
  })

  it("acepta coma, comillas y encabezados alternativos", () => {
    const csv = 'codigo,ubicación,stock\n"CAJA-M","Punto Norte, Belgrano",30\n'
    expect(parseStockCsv(csv).rows).toEqual([
      { line: 2, sku: "CAJA-M", location: "Punto Norte, Belgrano", quantity: 30, mode: "set" },
    ])
  })

  it("informa errores por linea sin frenar el resto", () => {
    const csv = "sku;punto;cantidad;modo\nA;Centro;1.000\nB;;5\nC;Norte;-2\nD;Sur;4;restar\nE;Sur;-1;sumar\n\n"
    const result = parseStockCsv(csv)
    expect(result.rows).toEqual([{ line: 6, sku: "E", location: "Sur", quantity: -1, mode: "add" }])
    expect(result.errors.map((e) => e.line)).toEqual([2, 3, 4, 5])
  })

  it("avisa si faltan columnas o la planilla esta vacia", () => {
    expect(parseStockCsv("sku;cantidad\nA;1").errors).toEqual([
      { line: 1, message: "Faltan columnas: punto." },
    ])
    expect(parseStockCsv("  \n").errors).toEqual([{ line: 1, message: "La planilla está vacía." }])
  })
})
