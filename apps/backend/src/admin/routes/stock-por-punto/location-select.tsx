import { Select } from "@medusajs/ui"
import { StockLocationSummary } from "../../lib/types"

type Props = {
  locations: StockLocationSummary[]
  value: string
  onChange: (value: string) => void
  placeholder?: string
  exclude?: string
}

export const LocationSelect = ({ locations, value, onChange, placeholder, exclude }: Props) => (
  <Select value={value} onValueChange={onChange}>
    <Select.Trigger>
      <Select.Value placeholder={placeholder ?? "Elegí un punto"} />
    </Select.Trigger>
    <Select.Content>
      {locations
        .filter((l) => l.id !== exclude)
        .map((l) => (
          <Select.Item key={l.id} value={l.id}>
            {l.name}
            {l.is_active ? "" : " (inactivo)"}
          </Select.Item>
        ))}
    </Select.Content>
  </Select>
)
