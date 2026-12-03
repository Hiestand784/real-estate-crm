import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { fetchTransaction, rowToFormValues } from '../lib/transaction'
import { Pip } from '../components/Pip'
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
    return (
        <section>
            <h1>
                <Pip color={t.color} /> {t.property_address}
            </h1>
            <p>
                {t.client?.full_name ?? 'No client'} · {t.side === 'buyer' ? 'Buyer' : 'Seller'} side ·{' '}
                {t.status === 'active' ? 'Active' : 'Closed'}
            </p>
            <h2>Transaction report</h2>
            <TransactionReport groups={transactionReportGroups(t.side, rowToFormValues(t), t.client)} />
        </section>
    )
}