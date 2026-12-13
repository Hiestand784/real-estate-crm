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

// The days on screen for a month: whole Sunday-to-Saturday weeks, padded with
// the end of the previous month and the start of the next.
// Returns weeks (rows) of 'YYYY-MM-DD' strings.
export function monthGrid({ year, month }: Month): string[][] {
  // new Date(y, m, d) with NUMBERS is local time, which is what we want.
  // getDay(): 0 = Sunday ... 6 = Saturday, which is also our column number.
  const firstWeekday = new Date(year, month - 1, 1).getDay()
  // Day 0 of the NEXT month is the last day of this one
  const daysInMonth = new Date(year, month, 0).getDate()
  const weekCount = Math.ceil((firstWeekday + daysInMonth) / 7)

  const weeks: string[][] = []
  for (let w = 0; w < weekCount; w++) {
    const week: string[] = []
    for (let col = 0; col < 7; col++) {
      // Day numbers below 1 or past the month's end are fine: Date rolls
      // them into the neighbouring month (day 0 = last day of last month).
      const d = new Date(year, month - 1, 1 - firstWeekday + w * 7 + col)
      week.push(dateString(d.getFullYear(), d.getMonth() + 1, d.getDate()))
    }
    weeks.push(week)
  }
  return weeks
}
