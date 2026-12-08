import { useEffect, useState } from 'react'
import { fetchTransaction } from '../lib/transaction'
import type { TransactionDetail } from '../lib/transaction'

// One state value that can only be in one shape at a time.
// Each result remembers which id it belongs to (see `current` below).
export type Loaded =
    | { id: string; status: 'not_found' }
    | { id: string; status: 'error' }
    | { id: string; status: 'ready'; transaction: TransactionDetail }

// Loads one deal. Shared by the deal page and the edit page.
export function useTransaction(id: string) {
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

    // A different resulting id counts as still loading, callers only ever see null or this deal's result
    const current = loaded?.id === id ? loaded : null

    // Change the loaded deal in place, e.g. after marking a date done.
    function update(change: (t: TransactionDetail) => TransactionDetail) {
        setLoaded((prev) =>
            prev?.status === 'ready' ? { ...prev, transaction: change(prev.transaction) } : prev,
        )
    }

    return { loaded: current, update }
}