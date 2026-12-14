import { localNow } from "../local-time"

describe("localNow", () => {
  it("convierte a hora de Argentina (UTC-3) sin depender del servidor", () => {
    expect(localNow(undefined, new Date("2026-10-20T02:30:00Z"))).toEqual({
      date: "2026-10-19",
      time: "23:30",
    })
    expect(localNow(undefined, new Date("2026-10-20T15:05:00Z"))).toEqual({
      date: "2026-10-20",
      time: "12:05",
    })
  })
})
