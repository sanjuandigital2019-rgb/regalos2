import { dueReminder, nextOccurrence, upcomingMonthDays } from "../reminders"

const base = { remind_days_before: 7, last_reminded_year: null }

describe("recordatorios de fechas", () => {
  it("calcula la proxima vez que cae la fecha", () => {
    expect(nextOccurrence(10, 20, "2026-10-11")).toBe("2026-10-20")
    expect(nextOccurrence(10, 11, "2026-10-11")).toBe("2026-10-11")
    expect(nextOccurrence(3, 5, "2026-10-11")).toBe("2027-03-05")
  })

  it("el 29 de febrero cae el 28 en anos comunes", () => {
    expect(nextOccurrence(2, 29, "2027-01-10")).toBe("2027-02-28")
    expect(nextOccurrence(2, 29, "2028-01-10")).toBe("2028-02-29")
  })

  it("avisa cuando falta la anticipacion o menos", () => {
    expect(dueReminder({ ...base, month: 10, day: 18 }, "2026-10-11")).toEqual({
      occurrence: "2026-10-18",
      days_until: 7,
    })
    expect(dueReminder({ ...base, month: 10, day: 12 }, "2026-10-11")?.days_until).toBe(1)
    expect(dueReminder({ ...base, month: 10, day: 11 }, "2026-10-11")?.days_until).toBe(0)
  })

  it("no avisa antes de tiempo ni dos veces por la misma ocurrencia", () => {
    expect(dueReminder({ ...base, month: 10, day: 19 }, "2026-10-11")).toBeNull()
    expect(dueReminder({ ...base, month: 10, day: 15, last_reminded_year: 2026 }, "2026-10-11")).toBeNull()
  })

  it("cruza el cambio de ano", () => {
    expect(dueReminder({ ...base, month: 1, day: 3 }, "2026-12-30")).toEqual({
      occurrence: "2027-01-03",
      days_until: 4,
    })
    // avisado en 2026 por el cumple de enero de 2027? no: el ano de la ocurrencia es 2027
    expect(dueReminder({ ...base, month: 1, day: 3, last_reminded_year: 2026 }, "2026-12-30")).not.toBeNull()
  })
})

describe("upcomingMonthDays", () => {
  it("cubre el rango y cruza el fin de anio", () => {
    expect(upcomingMonthDays("2026-12-30", 3)).toEqual([
      { month: 12, day: 30 },
      { month: 12, day: 31 },
      { month: 1, day: 1 },
      { month: 1, day: 2 },
    ])
  })

  it("en anios comunes el 28/2 incluye a los nacidos el 29/2", () => {
    expect(upcomingMonthDays("2027-02-28", 0)).toEqual([
      { month: 2, day: 28 },
      { month: 2, day: 29 },
    ])
    expect(upcomingMonthDays("2028-02-28", 0)).toEqual([{ month: 2, day: 28 }])
  })
})
