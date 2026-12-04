import { fieldsFor, groupBySection } from '../lib/fields'
import type { FieldDef, FormValues } from '../lib/fields'
import { BLANK, money, percent, yesNo } from '../lib/format'
import type { Side } from '../types/db'
import { SecretValue } from './SecretValue'

// A saved value as she should read it
function displayValue(field: FieldDef, values: FormValues): string {
    const raw = values[field.key] ?? ''
    switch (field.type) {
        case 'money':
            return money(raw)
        case 'percent':
            return percent(raw)
        case 'yesno':
            return yesNo(raw)
        case 'computed':
            return field.compute?.(values) || BLANK
        case 'select':
            return raw ? (field.options?.find((o) => o.value === raw)?.label ?? raw) : BLANK
        case 'checkbox': {
            if (raw === '') return 'No'
            if (raw === 'true' || raw === 'included') return 'Yes'
            const type = field.options?.find((o) => o.value === raw)?.label ?? raw
            return `Yes (${type})` // e.g. "Yes (Gas)"
        }
        default:
            return raw.trim() || BLANK
    }
}

// Split a section at its sub-headings ("Lender", "Items included"...)
// so each part gets its own list under its own heading
function splitAtHeadings(fields: FieldDef[]) {
    const parts: { heading: string | null; fields: FieldDef[] }[] = [{ heading: null, fields: [] }]
    for (const f of fields) {
        if (f.type === 'heading') parts.push({ heading: f.label, fields: [] })
        else parts[parts.length - 1].fields.push(f)
    }
    return parts.filter((p) => p.fields.length > 0)
}

interface TransactionDetailsProps {
    side: Side
    values: FormValues
}

export function TransactionDetails({ side, values }: TransactionDetailsProps) {
    // Key dates are left out: the timeline already shows them
    const fields = fieldsFor(side, values).filter((f) => f.store !== 'key_date')

    return (
        <>
            {Object.entries(groupBySection(fields)).map(([section, sectionFields]) => (
                <section key={section}>
                    <h3>{section}</h3>
                    {splitAtHeadings(sectionFields).map((part, i) => (
                        // Parts never reorder, so the index is a safe key
                        <div key={i}>
                            {part.heading && <h4>{part.heading}</h4>}
                            <dl className="details">
                                {part.fields.map((f) => (
                                    <div key={f.key}>
                                        <dt>{f.label}</dt>
                                        <dd>
                                            {f.type === 'secret' ? (
                                                <SecretValue label={f.label} value={values[f.key] ?? ''} />
                                            ) : (
                                                displayValue(f, values)
                                            )}
                                        </dd>
                                    </div>
                                ))}
                            </dl>
                        </div>
                    ))}
                </section>
            ))}
        </>
    )
}