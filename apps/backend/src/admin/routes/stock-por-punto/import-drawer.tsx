import { ArrowDownTray } from "@medusajs/icons"
import { Alert, Button, Drawer, Label, Text, Textarea, toast } from "@medusajs/ui"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { ChangeEvent, useState } from "react"
import { errorMessage, sdk } from "../../lib/sdk"
import { StockOverview } from "../../lib/types"

const downloadTemplate = (overview: StockOverview) => {
  const header = "sku;punto;cantidad;modo"
  const rows = overview.items
    .filter((i) => i.sku)
    .flatMap((i) => overview.locations.filter((l) => l.is_active).map((l) => `${i.sku};${l.name};${i.levels[l.id]?.stocked ?? 0};fijar`))
  const blob = new Blob([`﻿${[header, ...rows].join("\r\n")}\r\n`], { type: "text/csv;charset=utf-8" })
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = "stock-por-punto.csv"
  link.click()
  URL.revokeObjectURL(url)
}

/** Carga de stock desde una planilla de Excel o Google Sheets. */
export const ImportDrawer = ({ overview, onClose }: { overview: StockOverview; onClose: () => void }) => {
  const [csv, setCsv] = useState("")
  const [fileName, setFileName] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const queryClient = useQueryClient()

  const mutation = useMutation({
    mutationFn: () => sdk.client.fetch<{ rows: number }>("/admin/stock/import", { method: "POST", body: { csv } }),
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ["stock"] })
      toast.success(`Planilla cargada: ${result.rows} filas`)
      onClose()
    },
    onError: (e) => setError(errorMessage(e)),
  })

  const readFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) {
      return
    }
    setFileName(file.name)
    setError(null)
    setCsv(await file.text())
  }

  return (
    <Drawer open onOpenChange={(open) => !open && onClose()}>
      <Drawer.Content className="max-w-xl">
        <Drawer.Header>
          <Drawer.Title>Importar planilla de stock</Drawer.Title>
        </Drawer.Header>
        <Drawer.Body className="flex flex-col gap-y-6 overflow-y-auto">
          <div className="flex flex-col gap-y-2">
            <Text size="small">
              Columnas: <strong>sku</strong>, <strong>punto</strong> (el nombre, como figura en Puntos aliados),{" "}
              <strong>cantidad</strong> y opcionalmente <strong>modo</strong>: &quot;fijar&quot; deja esa cantidad,
              &quot;sumar&quot; la agrega. Se guarda como CSV desde Excel o Google Sheets.
            </Text>
            <div>
              <Button type="button" size="small" variant="secondary" onClick={() => downloadTemplate(overview)}>
                <ArrowDownTray /> Descargar planilla con el stock actual
              </Button>
            </div>
          </div>
          <div className="flex flex-col gap-y-1">
            <Label htmlFor="file">Archivo CSV</Label>
            <input id="file" type="file" accept=".csv,text/csv,text/plain" onChange={readFile} className="txt-compact-small" />
            {fileName && (
              <Text size="xsmall" className="text-ui-fg-subtle">
                {fileName}: {csv.split(/\r?\n/).filter((l) => l.trim()).length - 1} filas
              </Text>
            )}
          </div>
          <div className="flex flex-col gap-y-1">
            <Label htmlFor="csv">O pegá el contenido</Label>
            <Textarea id="csv" rows={8} className="font-mono" value={csv} onChange={(e) => setCsv(e.target.value)} placeholder={"sku;punto;cantidad;modo\nCHOCO-PREMIUM;Punto Centro;10;fijar"} />
          </div>
          {error && (
            <Alert variant="error" dismissible>
              {error}
            </Alert>
          )}
          <Text size="xsmall" className="text-ui-fg-subtle">
            Si alguna fila tiene un error no se aplica ninguna: corregís la planilla y la volvés a subir.
          </Text>
        </Drawer.Body>
        <Drawer.Footer>
          <Button type="button" variant="secondary" onClick={onClose}>Cancelar</Button>
          <Button type="button" disabled={!csv.trim()} isLoading={mutation.isPending} onClick={() => mutation.mutate()}>
            Importar
          </Button>
        </Drawer.Footer>
      </Drawer.Content>
    </Drawer>
  )
}
