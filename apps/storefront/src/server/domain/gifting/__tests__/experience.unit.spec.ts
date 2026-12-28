import { readXp } from "../experience"

describe("readXp", () => {
  it("lee los datos validos", () => {
    expect(
      readXp({
        xp: {
          short: "Malbec",
          shape: "bottle",
          color: "#2a0f17",
          detail: "#fbf7f1",
          size: 2,
          audience: ["adultos", "hombre"],
        },
      })
    ).toEqual({
      short: "Malbec",
      shape: "bottle",
      color: "#2a0f17",
      detail: "#fbf7f1",
      size: 2,
      photo: true,
      audience: ["adultos", "hombre"],
    })
  })

  it("sin forma o sin publico, el producto no va a la Experiencia", () => {
    expect(readXp({ xp: { shape: "ovni", audience: ["adultos"] } })).toBeNull()
    expect(readXp({ xp: { shape: "mug", audience: ["marcianos"] } })).toBeNull()
    expect(readXp(null)).toBeNull()
  })

  it("completa lo que falta con valores seguros", () => {
    expect(readXp({ xp: { shape: "mug", audience: ["mujer"], color: "rojo", size: 7 } }, "Taza pintada")).toEqual({
      short: "Taza pintada",
      shape: "mug",
      color: "#4e023f",
      detail: "#fec203",
      size: 1,
      photo: true,
      audience: ["mujer"],
    })
    expect(readXp({ xp: { shape: "flask", audience: ["ninos"], photo: false } })?.photo).toBe(false)
  })
})
