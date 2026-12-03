/** The pilot's calendar day (Asia/Jakarta) until the API's clock is read (backend extensions §1). */
export function pilotDay(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}
