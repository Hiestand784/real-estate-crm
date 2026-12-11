import { useEffect, useState } from 'react'
import { fetchTransactions, sortByClosingDesc } from '../lib/dashboard'
import { TransactionsTable } from '../components/TransactionsTable'
import type { DashboardTransaction } from '../lib/dashboard'

export function ClosedDealsPage() {
    // null = still loading
    const [transactions, setTransactions] = useState<DashboardTransaction[] | null>(null)
    const [loadError, setLoadError] = useState(false)

    useEffect(() => {
        let cancelled = false
        fetchTransactions('closed')
            .then((rows) => {
                if (!cancelled) setTransactions(rows)
            })
            .catch((e: { code?: string }) => {
                if (cancelled) return
                console.error('closed deals load failed', e?.code)
                setLoadError(true)
            })
        return () => {
            cancelled = true
        }
    }, [])

    if (loadError) return <p role="alert">Could not load closed deals. Try refreshing the page.</p>
    if (!transactions) return <p>Loading…</p>

    return (
        <section>
            <h1>Closed deals</h1>
            <TransactionsTable
                transactions={sortByClosingDesc(transactions)}
                emptyMessage="No closed deals yet. Close one from its deal page."
            />
        </section>
    )
}