import { useState } from 'react'
import type { SyntheticEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { DealFieldSections } from '../components/DealFieldSections'
import { Pip } from '../components/Pip'
import { TransactionReport } from '../components/TransactionReport'
import { useTransaction } from '../hooks/useTransaction'
import { buildDealPayload } from '../lib/payload'
import { supabase } from '../lib/supabase'
import { rowToFormValues } from '../lib/transaction'
import { transactionReportGroups } from '../lib/transactionReport'
import type { FormValues } from '../lib/fields'
import type { TransactionDetail } from '../lib/transaction'

export function EditTransactionPage() {
    const { id = '' } = useParams<{ id: string }>()
    const { loaded } = useTransaction(id)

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

    // key: a different deal gets a brand-new form, so no values carry over
    return <EditForm key={loaded.transaction.id} transaction={loaded.transaction} />
}

function EditForm({ transaction: t }: { transaction: TransactionDetail }) {
    const navigate = useNavigate()
    // The function runs once, on the first render. After that the form owns the values.
    const [values, setValues] = useState<FormValues>(() => rowToFormValues(t))
    const [error, setError] = useState<string | null>(null)
    const [saving, setSaving] = useState(false)

    function handleChange(key: string, value: string) {
        setValues((prev) => ({ ...prev, [key]: value }))
    }

    async function handleSubmit(e: SyntheticEvent<HTMLFormElement>) {
        e.preventDefault()
        setError(null)

        const result = buildDealPayload(t.side, values)
        if (!result.ok) {
            setError(result.error)
            return
        }

        setSaving(true)
        const { error: rpcError } = await supabase.rpc('update_transaction', {
            p_id: t.id,
            payload: { transaction: result.transaction, key_dates: result.keyDates },
        })
        setSaving(false)

        if (rpcError) {
            // Log only the code: database error details can contain client data.
            console.error('update_transaction failed', rpcError.code)
            setError('Could not save. Nothing was changed, so you can try again.')
            return
        }

        // Back to the deal page, which loads it fresh. The RPC can remove dates and
        // clear "done", so reloading beats guessing what changed.
        navigate(`/transactions/${t.id}`)
    }

    return (
        <section>
            <h1>
                <Pip color={t.color} /> Edit {t.property_address}
            </h1>
            <p>
                {t.client?.full_name ?? 'No client'} · {t.side === 'buyer' ? 'Buyer' : 'Seller'} side
            </p>

            <form onSubmit={handleSubmit}>
                <DealFieldSections side={t.side} values={values} onChange={handleChange} />

                <details>
                    <summary>Transaction report</summary>
                    <TransactionReport groups={transactionReportGroups(t.side, values, t.client)} />
                </details>

                <button type="submit" disabled={saving}>
                    {saving ? 'Saving…' : 'Save changes'}
                </button>{' '}
                <Link to={`/transactions/${t.id}`}>Cancel</Link>
                {error && <p role="alert">{error}</p>}
            </form>
        </section>
    )
}