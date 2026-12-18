import { daysUntil, todayString, warningLevel } from './dates'
import type { WarningLevel } from './dates'
import type { DashboardTransaction } from './dashboard'
import type { CalendarColor, KeyDateKind } from '../types/db'

// A month as plain numbers. month is 1-12
export interface Month {
  year: number
  month: number
}

// Numbers -> 'YYYY-MM-DD', the same format Postgres sends
export function dateString(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

// The month a deal page opens on. Active: earliest unchecked date.
// Closed: latest date (usually closing). Nothing to show -> today's month.
// Sorting 'YYYY-MM-DD' strings sorts them by date, so [0] is the earliest.
export function openingMonth(
  keyDates: { due_date: string; completed_at: string | null }[],
  today: string,
  closed = false,
): Month {
  const dates = keyDates
    .filter((d) => closed || d.completed_at === null)
    .map((d) => d.due_date)
    .sort()
  const pick = closed ? dates[dates.length - 1] : dates[0]
  return parseMonth(pick ? pick.slice(0, 7) : null, today)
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

// Calendar wording. Shorter than the form's labels so they fit in a day cell.
// Record<...> over every kind except 'other' means a new kind added to
// KeyDateKind is a build error here until it gets a short label.
const SHORT_LABELS: Record<Exclude<KeyDateKind, 'other'>, string> = {
  buyer_agency_start: 'Agency starts',
  buyer_agency_end: 'Agency ends',
  listing_contract_start: 'Listing created',
  listing_contract_expires: 'Listing expires',
  list_date: 'Listed',
  purchase_agreement_created: 'PA created',
  pending_date: 'Pending',
  emd_deadline: 'EM due',
  inspection_deadline: 'Inspection',
  financing_deadline: 'Financing',
  appraisal_deadline: 'Appraisal',
  offer_expiration: 'Offer expires',
  walkthrough: 'Walkthrough',
  closing: 'Closing',
  hoa_due: 'HOA bylaws',
  buying_anniversary: 'Anniversary',
}

export interface CalendarEvent {
  keyDateId: string
  transactionId: string
  color: CalendarColor | null
  label: string
  address: string
  time: string | null // '14:30:00' as Postgres sends it, or null
  done: boolean
  gray: boolean // done, or the deal is closed
  level: WarningLevel | null // null = no warning (or already done)
  days: number // days until due; negative = overdue. For the warning words.
}

export interface EventOptions {
  hideDone?: boolean // dashboard: true. Deal page: false, done dates show gray.
  today?: string // for tests; normally today on her clock
  closed?: boolean // closed deal: every date gray, no warnings
}

// Every key date between first and last (inclusive), grouped by day.
// 'YYYY-MM-DD' strings sort the same as the dates they stand for, so plain
// string comparison (>=, <=, localeCompare) is a correct date comparison.
export function eventsByDay(
  transactions: DashboardTransaction[],
  first: string,
  last: string,
  { hideDone = false, today = todayString(), closed = false }: EventOptions = {},
): Map<string, CalendarEvent[]> {
  const byDay = new Map<string, CalendarEvent[]>()

  for (const t of transactions) {
    for (const d of t.key_dates) {
      if (d.due_date < first || d.due_date > last) continue
      if (hideDone && d.completed_at !== null) continue
      const event: CalendarEvent = {
        keyDateId: d.id,
        transactionId: t.id,
        color: t.color,
        label: d.kind === 'other' ? (d.label ?? 'Other') : SHORT_LABELS[d.kind],
        address: t.property_address,
        time: d.due_time,
        done: d.completed_at !== null,
        gray: closed || d.completed_at !== null,
        // Same rule as Coming up and the deal's date list, so they always agree
        level: closed ? null : warningLevel(d.kind, d.due_date, d.completed_at, today),
        days: daysUntil(d.due_date, today),
      }
      const list = byDay.get(d.due_date)
      if (list) list.push(event)
      else byDay.set(d.due_date, [event])
    }
  }

  // Within a day: untimed first, then by time, then by address so the order
  // doesn't shuffle between visits. '' sorts before any '09:00:00'.
  for (const list of byDay.values()) {
    list.sort(
      (a, b) => (a.time ?? '').localeCompare(b.time ?? '') || a.address.localeCompare(b.address),
    )
  }
  return byDay
}

// The worst warning among a day's events, for the day's border.
// Red beats yellow; no warnings at all -> null.
export function worstLevel(events: CalendarEvent[]): WarningLevel | null {
  if (events.some((e) => e.level === 'red')) return 'red'
  if (events.some((e) => e.level === 'yellow')) return 'yellow'
  return null
}

// Ids of the deals with at least one event on the visible grid, for the key.
export function dealIdsIn(events: Map<string, CalendarEvent[]>): Set<string> {
  const ids = new Set<string>()
  for (const list of events.values()) {
    for (const e of list) ids.add(e.transactionId)
  }
  return ids
}
