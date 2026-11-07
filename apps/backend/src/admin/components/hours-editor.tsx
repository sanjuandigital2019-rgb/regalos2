import { Plus, Trash } from "@medusajs/icons"
import { Button, IconButton, Input, Switch, Text } from "@medusajs/ui"
import { WEEK_ORDER, WEEKDAY_NAMES } from "../lib/hours"
import { OpeningHour } from "../lib/types"

type Props = {
  value: OpeningHour[]
  onChange: (hours: OpeningHour[]) => void
}

/** Horarios por dia: abierto o cerrado, con uno o mas tramos. */
export const HoursEditor = ({ value, onChange }: Props) => {
  const intervals = (day: number) => value.filter((h) => h.weekday === day)
  const replaceDay = (day: number, next: OpeningHour[]) =>
    onChange([...value.filter((h) => h.weekday !== day), ...next])

  const copyMondayToWeekdays = () => {
    const monday = intervals(1)
    onChange([
      ...value.filter((h) => h.weekday === 0 || h.weekday === 1 || h.weekday === 6),
      ...[2, 3, 4, 5].flatMap((day) => monday.map((h) => ({ ...h, id: undefined, weekday: day }))),
    ])
  }

  return (
    <div className="flex flex-col gap-y-3">
      {WEEK_ORDER.map((day) => {
        const dayIntervals = intervals(day)
        const open = dayIntervals.length > 0
        return (
          <div key={day} className="flex items-start gap-x-4">
            <div className="flex w-32 items-center gap-x-2 pt-1.5">
              <Switch
                checked={open}
                onCheckedChange={(checked) =>
                  replaceDay(day, checked ? [{ weekday: day, opens_at: "09:00", closes_at: "18:00" }] : [])
                }
                aria-label={`Abre el ${WEEKDAY_NAMES[day]}`}
              />
              <Text size="small" weight="plus">
                {WEEKDAY_NAMES[day]}
              </Text>
            </div>
            <div className="flex flex-1 flex-col gap-y-2">
              {!open && (
                <Text size="small" className="text-ui-fg-muted pt-1.5">
                  Cerrado
                </Text>
              )}
              {dayIntervals.map((interval, index) => (
                <div key={index} className="flex items-center gap-x-2">
                  <Input
                    type="time"
                    size="small"
                    value={interval.opens_at}
                    aria-label="Abre"
                    onChange={(e) =>
                      replaceDay(
                        day,
                        dayIntervals.map((h, i) => (i === index ? { ...h, opens_at: e.target.value } : h))
                      )
                    }
                  />
                  <Text size="small" className="text-ui-fg-subtle">
                    a
                  </Text>
                  <Input
                    type="time"
                    size="small"
                    value={interval.closes_at}
                    aria-label="Cierra"
                    onChange={(e) =>
                      replaceDay(
                        day,
                        dayIntervals.map((h, i) => (i === index ? { ...h, closes_at: e.target.value } : h))
                      )
                    }
                  />
                  <IconButton
                    type="button"
                    size="small"
                    variant="transparent"
                    aria-label="Quitar tramo"
                    onClick={() => replaceDay(day, dayIntervals.filter((_, i) => i !== index))}
                  >
                    <Trash />
                  </IconButton>
                  {index === dayIntervals.length - 1 && (
                    <IconButton
                      type="button"
                      size="small"
                      variant="transparent"
                      aria-label="Agregar tramo"
                      onClick={() =>
                        replaceDay(day, [
                          ...dayIntervals,
                          { weekday: day, opens_at: "16:00", closes_at: "20:00" },
                        ])
                      }
                    >
                      <Plus />
                    </IconButton>
                  )}
                </div>
              ))}
            </div>
          </div>
        )
      })}
      <div>
        <Button type="button" size="small" variant="secondary" onClick={copyMondayToWeekdays}>
          Copiar el lunes a martes–viernes
        </Button>
      </div>
    </div>
  )
}
