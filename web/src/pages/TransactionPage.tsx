import { useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { setKeyDateDone } from '../lib/dashboard'
import {
  rowToFormValues,
  setTransactionStatus,
  timelineItems,
  withKeyDateDone,
} from '../lib/transaction'
import { eventsByDay, openingMonth, monthGrid, parseMonth } from '../lib/calendar'
import { todayString } from '../lib/dates'
import { MonthCalendar } from '../components/MonthCalendar'
import { KeyDateTimeline } from '../components/KeyDateTimeline'
import { Pip } from '../components/Pip'
import { TransactionDetails } from '../components/TransactionDetails'
import { transactionReportGroups } from '../lib/transactionReport'
import { TransactionReport } from '../components/TransactionReport'
import { useTransaction } from '../hooks/useTransaction'
import type { TransactionStatus } from '../types/db'

// One state value that can only be in one shape at a time.
// Each result remembers which id it belongs to (see the loading check below).

export function TransactionPage() {
  const { id = '' } = useParams<{ id: string }>()
  const [busyId, setBusyId] = useState<string | null>(null)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [statusBusy, setStatusBusy] = useState(false)
  const [statusError, setStatusError] = useState<string | null>(null)
  const { loaded, update } = useTransaction(id)
  const [searchParams] = useSearchParams()

  async function handleSetDone(keyDateId: string, done: boolean) {
    setBusyId(keyDateId)
    setSaveError(null)
    const ok = await setKeyDateDone(keyDateId, done)
    setBusyId(null)

    if (!ok) {
      setSaveError('Could not save that change. Nothing was changed, so you can try again.')
      return
    }

    // Saved: change our copy instead of loading the whole deal again
    update((t) => withKeyDateDone(t, keyDateId, done))
  }

  async function handleSetStatus(status: TransactionStatus) {
    if (statusBusy) return // a second click while saving does nothing
    // Remember which deal this save is for: by the time it finishes she
    // may have moved to another deal, and that one must not change.
    const dealId = id
    setStatusBusy(true)
    setStatusError(null)
    const ok = await setTransactionStatus(dealId, status)
    setStatusBusy(false)

    if (!ok) {
      setStatusError('Could not save that change. Nothing was changed, so you can try again.')
      return
    }

    update((t) => (t.id === dealId ? { ...t, status } : t))
  }

  // No result yet, or the result is for a different id (she moved from one
  // deal to another): still loading. Worked out, not stored.
  if (!loaded) return <p>Loading…</p>

  if (loaded.status === 'not_found') {
    return (
      <section>
        <h1>Transaction not found</h1>
        <p>
          <Link to="/">Back to the dashboard</Link>
        </p>
      </section>
    )
  }

  if (loaded.status === 'error') {
    return <p role="alert">Could not load this transaction. Try refreshing the page.</p>
  }

  const t = loaded.transaction
  const values = rowToFormValues(t)
  const closed = t.status === 'closed'
  const today = todayString()
  const monthInUrl = searchParams.get('month')
  const month = monthInUrl
    ? parseMonth(monthInUrl, today)
    : openingMonth(t.key_dates, today, closed)
  const weeks = monthGrid(month)
  const events = eventsByDay([t], weeks[0][0], weeks[weeks.length - 1][6], { today, closed })
  return (
    <section>
      <h1>
        <Pip color={t.color} /> {t.property_address}
      </h1>
      <p>
        {t.client?.full_name ?? 'No client'} · {t.side === 'buyer' ? 'Buyer' : 'Seller'} side ·{' '}
        {t.status === 'active' ? 'Active' : 'Closed'}
      </p>
      {t.status === 'closed' && (
        <p role="status">This deal is closed. It's hidden from the dashboard.</p>
      )}
      <p>
        <Link to={`/transactions/${t.id}/edit`}>Edit</Link> ·{' '}
        <a href="#transaction-report">Jump to transaction report</a> ·{' '}
        <button
          type="button"
          aria-disabled={statusBusy}
          onClick={() => handleSetStatus(t.status === 'active' ? 'closed' : 'active')}
        >
          {t.status === 'active' ? 'Mark closed' : 'Reopen'}
        </button>
      </p>
      {statusError && <p role="alert">{statusError}</p>}
      <MonthCalendar month={month} weeks={weeks} events={events} today={today} showDeal={false} />
      <h2>Key dates</h2>
      {saveError && <p role="alert">{saveError}</p>}
      <KeyDateTimeline items={timelineItems(t)} busyId={busyId} onSetDone={handleSetDone} />

      <h2>Details</h2>
      <TransactionDetails side={t.side} values={values} />

      <h2 id="transaction-report">Transaction report</h2>
      <TransactionReport groups={transactionReportGroups(t.side, values, t.client)} />
    </section>
  )
}
