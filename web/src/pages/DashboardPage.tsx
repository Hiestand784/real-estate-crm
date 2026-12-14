import { useEffect, useState } from 'react'
import { comingUp, fetchTransactions, setKeyDateDone } from '../lib/dashboard'
import { ComingUpList } from '../components/ComingUpList'
import { TransactionsTable } from '../components/TransactionsTable'
import { MonthCalendar } from '../components/MonthCalendar'
import { CalendarKey } from '../components/CalendarKey'
import { dealIdsIn, eventsByDay, monthGrid, parseMonth } from '../lib/calendar'
import { todayString } from '../lib/dates'
import { Link, useSearchParams } from 'react-router-dom'

import type { DashboardTransaction } from '../lib/dashboard'

export function DashboardPage() {
  // null = still loading the first time
  const [transactions, setTransactions] = useState<DashboardTransaction[] | null>(null)
  const [loadError, setLoadError] = useState(false)
  // Bumping this number re-runs the load effect (see reload below)
  const [version, setVersion] = useState(0)
  const [recentlyDone, setRecentlyDone] = useState<Set<string>>(() => new Set())
  const [busyId, setBusyId] = useState<string | null>(null)
  const [saveError, setSaveError] = useState<string | null>(null)
  // The calendar's month lives in the URL (/?month=2026-12), like on any page
  const [searchParams] = useSearchParams()

  useEffect(() => {
    let cancelled = false
    fetchTransactions('active')
      .then((rows) => {
        if (cancelled) return
        setTransactions(rows)
        setLoadError(false)
      })
      .catch((e: { code?: string }) => {
        if (cancelled) return
        console.error('dashboard load failed', e?.code)
        setLoadError(true)
      })
    return () => {
      cancelled = true
    }
  }, [version])

  const reload = () => setVersion((v) => v + 1)

  async function handleSetDone(keyDateId: string, done: boolean) {
    setBusyId(keyDateId)
    setSaveError(null)
    const ok = await setKeyDateDone(keyDateId, done)
    setBusyId(null)

    if (!ok) {
      setSaveError('Could not save that change. Nothing was changed, so you can try again.')
      return
    }

    // A NEW Set, not .add() on the old one: React only re-renders when the
    // state value is a different object.
    setRecentlyDone((prev) => {
      const next = new Set(prev)
      if (done) next.add(keyDateId)
      else next.delete(keyDateId)
      return next
    })
    reload()
  }

  if (loadError) return <p role="alert">Could not load the dashboard. Try refreshing the page.</p>
  if (!transactions) return <p>Loading…</p>

  // Worked out on every render from the data, never stored separately
  const items = comingUp(transactions, recentlyDone)
  // Calendar: the visible weeks, then only the dates that fall on them
  const today = todayString()
  const month = parseMonth(searchParams.get('month'), today)
  const weeks = monthGrid(month)
  const events = eventsByDay(transactions, weeks[0][0], weeks[weeks.length - 1][6], {
    hideDone: true,
    today,
  })
  // Already in address order from fetchTransactions, so the key is too
  const keyIds = dealIdsIn(events)
  const keyDeals = transactions.filter((t) => keyIds.has(t.id))

  return (
    <section>
      <h1>Dashboard</h1>
      <div className="cal-layout">
        <MonthCalendar month={month} weeks={weeks} events={events} today={today} showDeal />
        <CalendarKey transactions={keyDeals} />
      </div>
      <h2>Coming up</h2>
      {saveError && <p role="alert">{saveError}</p>}
      <ComingUpList items={items} busyId={busyId} onSetDone={handleSetDone} />

      <h2>Current transactions</h2>
      <TransactionsTable
        transactions={transactions}
        emptyMessage={
          <>
            No active transactions. <Link to="/transactions/new">Add one</Link>
          </>
        }
      />
    </section>
  )
}
