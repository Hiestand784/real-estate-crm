import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { setKeyDateDone } from '../lib/dashboard'
import { fetchTransaction, rowToFormValues, timelineItems, withKeyDateDone } from '../lib/transaction'
import { KeyDateTimeline } from '../components/KeyDateTimeline'
import { Pip } from '../components/Pip'
import { TransactionDetails } from '../components/TransactionDetails'
import { transactionReportGroups } from '../lib/transactionReport'
import { TransactionReport } from '../components/TransactionReport'
import type { TransactionDetail } from '../lib/transaction'

// One state value that can only be in one shape at a time.
// Each result remembers which id it belongs to (see the loading check below).
type Loaded =
    | { id: string; status: 'not_found' }
    | { id: string; status: 'error' }
    | { id: string; status: 'ready'; transaction: TransactionDetail }

export function TransactionPage() {
    const { id = '' } = useParams<{ id: string }>()
    const [loaded, setLoaded] = useState<Loaded | null>(null)
    const [busyId, setBusyId] = useState<string | null>(null)
    const [saveError, setSaveError] = useState<string | null>(null)

    useEffect(() => {
        let cancelled = false
        fetchTransaction(id)
            .then((t) => {
                if (cancelled) return
                setLoaded(t ? { id, status: 'ready', transaction: t } : { id, status: 'not_found' })
            })
            .catch((e: { code?: string }) => {
                if (cancelled) return
                console.error('transaction load failed', e?.code)
                setLoaded({ id, status: 'error' })
            })
        return () => {
            cancelled = true
        }
    }, [id])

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
        setLoaded((prev) =>
            prev?.status === 'ready'
                ? { ...prev, transaction: withKeyDateDone(prev.transaction, keyDateId, done) }
                : prev,
        )
    }

    // No result yet, or the result is for a different id (she moved from one
    // deal to another): still loading. Worked out, not stored.
    if (!loaded || loaded.id !== id) return <p>Loading…</p>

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
    return (
        <section>
            <h1>
                <Pip color={t.color} /> {t.property_address}
            </h1>
            <p>
                {t.client?.full_name ?? 'No client'} · {t.side === 'buyer' ? 'Buyer' : 'Seller'} side ·{' '}
                {t.status === 'active' ? 'Active' : 'Closed'}
            </p>
            <p>
                <a href="#transaction-report">Jump to transaction report</a>
            </p>

            <h2>Key dates</h2>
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