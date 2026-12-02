import { supabase } from './supabase'
import type { Client, KeyDate, Transaction } from '../types/db'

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