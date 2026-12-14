export const ARGENTINA_TIMEZONE = "America/Argentina/Buenos_Aires"

/** Fecha y hora local actuales ("YYYY-MM-DD", "HH:MM") en la zona indicada. */
export function localNow(
  timeZone = ARGENTINA_TIMEZONE,
  at: Date = new Date()
): { date: string; time: string } {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(at)
      .map((p) => [p.type, p.value])
  )
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    time: `${parts.hour}:${parts.minute}`,
  }
}
