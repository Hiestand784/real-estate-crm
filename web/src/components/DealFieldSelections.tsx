import { FieldInput } from './FieldInput'
import { fieldsFor, groupBySection } from '../lib/fields'
import type { FormValues } from '../lib/fields'
import type { Side } from '../types/db'

interface Props {
    side: Side
    values: FormValues
    onChange: (key: string, value: string) => void
}

// The deal's fields, one collapsible group per form section.
export function DealFieldSections({ side, values, onChange }: Props) {
    const sections = groupBySection(fieldsFor(side, values))

    return (
        <>
            {Object.entries(sections).map(([name, fields], index) => (
                <details key={name} open={index === 0}>
                    <summary>{name}</summary>
                    {fields.map((f) => (
                        <FieldInput key={f.key} field={f} values={values} onChange={onChange} />
                    ))}
                </details>
            ))}
        </>
    )
}