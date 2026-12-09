import { supabase } from './supabase'
import { daysUntil, todayString, warningLevel } from './dates'
import { FIELDS, timeKey } from './fields'
import { keyDateLabel } from './dashboard'
import type { Client, KeyDate, Transaction, TransactionStatus } from '../types/db'
import type { FormValues } from './fields'
import type { WarningLevel } from './dates'

// Same Pick<> idea as dashboard.ts, but this page uses every column of the
// transaction, so it gets the whole Transaction type.
export type DetailKeyDate = Pick<
    KeyDate,
    'id' | 'kind' | 'label' | 'due_date' | 'due_time' | 'completed_at'
>

export type TransactionDetail = Transaction & {
    client: Pick<Client, 'full_name' | 'email' | 'phone'> | null
    key_dates: DetailKeyDate[]
}

// 8-4-4-4-12 hex characters. Anything else can't be a real id.
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// One deal with its client and key dates.
// Returns null when it doesn't exist OR row-level security hides it;
// the page treats both as "not found" on purpose.
export async function fetchTransaction(id: string): Promise<TransactionDetail | null> {
    if (!UUID.test(id)) return null // don't send a request that can't succeed

    const { data, error } = await supabase
        .from('transactions')
        .select(
            '*, client:clients(full_name, email, phone), key_dates(id, kind, label, due_date, due_time, completed_at)',
        )
        .eq('id', id)
        .maybeSingle() // 0 rows -> null instead of an error

    if (error) throw error
    // Same promise as in dashboard.ts: this cast must match the select string.
    return data as unknown as TransactionDetail | null
}

// Close or reopen a deal. Returns false if it failed.
// Same .select('id') check as setKeyDateDone: if row-level security hid the
// row, Postgres updates 0 rows WITHOUT an error, and this is how we notice.
export async function setTransactionStatus(
    id: string,
    status: TransactionStatus,
): Promise<boolean> {
    const { data, error } = await supabase
        .from('transactions')
        .update({ status })
        .eq('id', id)
        .select('id')

    if (error) {
        // Only the code: error details can contain client data.
        console.error('setTransactionStatus failed', error.code)
        return false
    }
    return data?.length === 1
}

// The reverse of columnValue in NewTransactionPage: a saved deal back into
// the strings the form holds. Used by the report now and the edit form later.
export function rowToFormValues(t: TransactionDetail): FormValues {
    const values: FormValues = {}

    for (const f of FIELDS) {
        if (f.store === 'column') {
            // FieldDef.key is a plain string, so tell TypeScript it names a column
            const saved = t[f.key as keyof Transaction]
            // Numbers, booleans and option strings all come back with String();
            // only "not answered" (null) needs to become ''
            values[f.key] = saved == null ? '' : String(saved)
        } else if (f.store === 'key_date') {
            const d = t.key_dates.find((k) => k.kind === f.kind)
            values[f.key] = d?.due_date ?? ''
            if (f.type === 'datetime') {
                // Postgres sends '14:30:00'; <input type="time"> wants '14:30'
                values[timeKey(f.key)] = d?.due_time?.slice(0, 5) ?? ''
            }
        }
        // store 'none' (headings, computed) has nothing saved
    }

    return values
}

export interface TimelineItem {
    keyDateId: string
    label: string
    dueDate: string
    dueTime: string | null
    days: number
    level: WarningLevel | null // null = no warning (or already done)
    done: boolean
}

// Every key date on the deal, done or not, in date order.
export function timelineItems(t: TransactionDetail, today: string = todayString()): TimelineItem[] {
    return t.key_dates
        .map((d) => ({
            keyDateId: d.id,
            // 'other' dates carry their own name; the rest use the form's label
            label: d.kind === 'other' ? (d.label ?? 'Other date') : keyDateLabel(d.kind),
            dueDate: d.due_date,
            dueTime: d.due_time,
            days: daysUntil(d.due_date, today),
            level: warningLevel(d.kind, d.due_date, d.completed_at, today),
            done: d.completed_at !== null,
        }))
        .sort(
            (a, b) =>
                // By date; on the same day, untimed first, then by time
                a.dueDate.localeCompare(b.dueDate) || (a.dueTime ?? '').localeCompare(b.dueTime ?? ''),
        )
}

// A copy of the deal with one key date marked done or not done.
// A copy, never a change to the original: React only re-renders on a new object.
export function withKeyDateDone(
    t: TransactionDetail,
    keyDateId: string,
    done: boolean,
): TransactionDetail {
    return {
        ...t,
        key_dates: t.key_dates.map((d) =>
            d.id === keyDateId ? { ...d, completed_at: done ? new Date().toISOString() : null } : d,
        ),
    }
}