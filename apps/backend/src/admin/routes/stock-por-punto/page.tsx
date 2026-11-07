import { defineRouteConfig } from "@medusajs/admin-sdk"
import { ArrowUpTray, ArchiveBox, Plus } from "@medusajs/icons"
import { Button, Container, Heading, Tabs, Text } from "@medusajs/ui"
import { useState } from "react"
import { ReplenishmentLine, StockItemRow } from "../../lib/types"
import { AdjustDrawer, AdjustPreset } from "./adjust-drawer"
import { ImportDrawer } from "./import-drawer"
import { MovementsTab } from "./movements-tab"
import { ReplenishmentTab } from "./replenishment-tab"
import { StockTab } from "./stock-tab"
import { ThresholdDrawer } from "./threshold-drawer"
import { TransferDrawer } from "./transfer-drawer"
import { useStockOverview } from "./use-stock"

type Open =
  | { kind: "adjust"; preset?: AdjustPreset }
  | { kind: "transfer" }
  | { kind: "import" }
  | { kind: "threshold"; item: StockItemRow }
  | null

const StockPorPuntoPage = () => {
  const [open, setOpen] = useState<Open>(null)
  const [tab, setTab] = useState("stock")
  const { data: overview } = useStockOverview()
  const close = () => setOpen(null)

  const registerFromReplenishment = (line: ReplenishmentLine) =>
    setOpen({
      kind: "adjust",
      preset: {
        location_id: line.location_id,
        lines: [{ inventory_item_id: line.inventory_item_id, quantity: String(line.suggested), mode: "add" }],
      },
    })

  return (
    <Container className="divide-y p-0">
      <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4">
        <div>
          <Heading level="h1">Stock por punto</Heading>
          <Text size="small" className="text-ui-fg-subtle">
            Cuánto hay de cada producto en cada punto aliado, sus movimientos y qué reponer.
          </Text>
        </div>
        <div className="flex gap-x-2">
          <Button size="small" variant="secondary" disabled={!overview} onClick={() => setOpen({ kind: "import" })}>
            <ArrowUpTray /> Importar planilla
          </Button>
          <Button size="small" variant="secondary" disabled={!overview} onClick={() => setOpen({ kind: "transfer" })}>
            Transferir
          </Button>
          <Button size="small" disabled={!overview} onClick={() => setOpen({ kind: "adjust" })}>
            <Plus /> Ingresar o ajustar
          </Button>
        </div>
      </div>
      <Tabs value={tab} onValueChange={setTab}>
        <div className="px-6 pt-3">
          <Tabs.List>
            <Tabs.Trigger value="stock">Stock</Tabs.Trigger>
            <Tabs.Trigger value="replenishment">Reposición</Tabs.Trigger>
            <Tabs.Trigger value="movements">Movimientos</Tabs.Trigger>
          </Tabs.List>
        </div>
        <Tabs.Content value="stock">
          <StockTab onThreshold={(item) => setOpen({ kind: "threshold", item })} />
        </Tabs.Content>
        <Tabs.Content value="replenishment">
          <ReplenishmentTab onRegister={registerFromReplenishment} />
        </Tabs.Content>
        <Tabs.Content value="movements">
          <MovementsTab locations={overview?.locations ?? []} />
        </Tabs.Content>
      </Tabs>

      {overview && open?.kind === "adjust" && <AdjustDrawer overview={overview} preset={open.preset} onClose={close} />}
      {overview && open?.kind === "transfer" && <TransferDrawer overview={overview} onClose={close} />}
      {overview && open?.kind === "import" && <ImportDrawer overview={overview} onClose={close} />}
      {overview && open?.kind === "threshold" && (
        <ThresholdDrawer overview={overview} item={open.item} onClose={close} />
      )}
    </Container>
  )
}

export const config = defineRouteConfig({
  label: "Stock por punto",
  icon: ArchiveBox,
})

export default StockPorPuntoPage
