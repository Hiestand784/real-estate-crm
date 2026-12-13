// A month as plain numbers. month is 1-12
export interface Month {
  year: number
  month: number
}

// Numbers -> 'YYYY-MM-DD', the same format Postgres sends
export function dateString(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

// Month -> '2026-12' for the URL
export function monthParam({ year, month }: Month): string {
  return `${year}-${String(month).padStart(2, '0')}`
}

// '2026-12' from the URL -> a Month. Missing or garbled -> today's month,
// so a hand-typed bad URL shows a calendar instead of an error.
export function parseMonth(param: string | null, today: string): Month {
  const match = param?.match(/^(\d{4})-(0[1-9]|1[0-2])$/)
  const [y, m] = match ? [match[1], match[2]] : today.split('-')
  return { year: Number(y), month: Number(m) }
}

// Step whole months. Counting months since year 0 makes December + 1
// roll into January of the next year with no special cases.
export function addMonths({ year, month }: Month, n: number): Month {
  const total = year * 12 + (month - 1) + n
  return { year: Math.floor(total / 12), month: (total % 12) + 1 }
}

// Month -> 'December 2026'. Built from numbers, so no UTC trap.
export function monthTitle({ year, month }: Month): string {
  return new Date(year, month - 1, 1).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  })
}
