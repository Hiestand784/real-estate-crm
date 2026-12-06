import { FIELDS, fieldsFor, timeKey } from './fields'
import type { FieldDef, FormValues } from './fields'
import type { KeyDateKind, Side } from '../types/db'

export type ColumnValue = string | number | boolean | null

export interface KeyDateInput {
    kind: KeyDateKind
    due_date: string
    due_time: string | null
}

export type DealPayload =
    | { ok: true; transaction: Record<string, ColumnValue>; keyDates: KeyDateInput[] }
    | { ok: false; error: string }

// Turn text into JSON. Blank means "not answered": null.
export function columnValue(field: FieldDef, raw: string): ColumnValue {
    const v = raw.trim()
    if (v === '') return null
    switch (field.type) {
        case 'integer':
        case 'money':
        case 'percent':
            return Number(v)
        case 'yesno':
            return v === 'true'
        case 'checkbox':
            // Simple items save true; items with a type save 'included' or the type
            return field.options?.length ? v : true
        default:
            return v
    }
}

// Check the form and build the deal's columns and key dates.
export function buildDealPayload(side: Side, values: FormValues): DealPayload {
    const text = (key: string) => (values[key] ?? '').trim()
    const visible = fieldsFor(side, values)

    const missing = visible.find((f) => f.required && text(f.key) === '')
    if (missing) return { ok: false, error: `${missing.label} is required.` }

    // Every column on this side: visible ones get their value, hidden ones null
    // update_transaction only changes the keys it's sent
    const visibleKeys = new Set(visible.map((f) => f.key))
    const transaction: Record<string, ColumnValue> = {}
    for (const f of FIELDS) {
        if (f.store !== 'column' || !f.sides.includes(side)) continue
        transaction[f.key] = visibleKeys.has(f.key) ? columnValue(f, values[f.key] ?? '') : null
    }

    // Concession type and value go together
    const hasType = transaction.seller_concessions_type != null
    const hasValue = transaction.seller_concessions_value != null
    if (hasType !== hasValue) {
        return { ok: false, error: 'Enter both the concession type and its value, or neither.' }
    }

    // Key dates: visible ones only. The RPC removes any it isn't sent.
    const dateFields = visible.filter((f) => f.store === 'key_date')

    // A time with no date would be silently dropped, so stop and say so
    const timeOnly = dateFields.find(
        (f) => f.type === 'datetime' && text(timeKey(f.key)) !== '' && text(f.key) === '',
    )
    if (timeOnly) {
        return { ok: false, error: `${timeOnly.label}: enter a date to go with the time.` }
    }

    const keyDates: KeyDateInput[] = dateFields
        .filter((f) => text(f.key) !== '')
        .map((f) => ({
            // FieldDef says kind is optional, but every key_date field has one
            kind: f.kind as KeyDateKind,
            due_date: text(f.key),
            // Only datetime fields have a time; blank time is saved as null
            due_time: f.type === 'datetime' ? text(timeKey(f.key)) || null : null,
        }))

    return { ok: true, transaction, keyDates }
}