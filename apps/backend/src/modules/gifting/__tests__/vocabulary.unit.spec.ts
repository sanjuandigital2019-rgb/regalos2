import { readFileSync } from "fs"
import { join } from "path"
import { describeGiftTag, GIFT_TAG_GROUPS } from "../vocabulary"

describe("vocabulario de regalos", () => {
  it("describe una etiqueta con grupo y opcion legibles", () => {
    expect(describeGiftTag("ocasion:cumpleanos")).toMatchObject({
      group: { label: "Ocasión" },
      option: { label: "Cumpleaños" },
    })
    expect(describeGiftTag("ocasion:inexistente")).toBeNull()
    expect(describeGiftTag("sin-grupo")).toBeNull()
  })

  it("no repite valores dentro de un grupo", () => {
    for (const group of GIFT_TAG_GROUPS) {
      const values = group.options.map((o) => o.value)
      expect(new Set(values).size).toBe(values.length)
    }
  })

  it("cubre todas las etiquetas del catalogo de muestra", () => {
    const catalog: { tags: string[] }[] = JSON.parse(
      readFileSync(join(__dirname, "../../../migration-scripts/data/catalogo-muestra.json"), "utf8")
    )
    const unknown = catalog.flatMap((p) => p.tags).filter((t) => !describeGiftTag(t))
    expect(unknown).toEqual([])
  })
})
