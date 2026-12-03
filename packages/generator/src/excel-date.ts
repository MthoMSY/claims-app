/** Excel's day-0 for the 1900 date system (with the Lotus leap-year quirk). */
const EXCEL_EPOCH_UTC = Date.UTC(1899, 11, 30)

/** Convert a calendar `YYYY-MM-DD` to an Excel serial date (local noon avoided; pure date). */
export function toExcelSerial(isoDate: string): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate)
  if (match === null) {
    throw new Error(`Invalid date: ${isoDate}`)
  }
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const utc = Date.UTC(year, month - 1, day)
  return Math.round((utc - EXCEL_EPOCH_UTC) / 86_400_000)
}

export function centsToNumber(cents: number): number {
  return cents / 100
}
