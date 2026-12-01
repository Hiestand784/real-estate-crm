import { useState } from 'react'

interface SecretInputProps {
    id: string
    name?: string
    label: string // what's hidden, for the button's screen-reader text
    value: string
    onChange: (value: string) => void
    autoComplete?: string
    required?: boolean
}

// A text box that starts hidden (dots) with a Show/Hide button next to it.
export function SecretInput({ id, name, label, value, onChange, autoComplete, required }: SecretInputProps) {
    const [shown, setShown] = useState(false)
    return (
        <span>
            <input
                id={id}
                name={name}
                type={shown ? 'text' : 'password'}
                value={value}
                onChange={(e) => onChange(e.target.value)}
                autoComplete={autoComplete}
                required={required}
                spellCheck={false}
            />{' '}
            <button
                type="button"
                onClick={() => setShown((s) => !s)}
                aria-pressed={shown}
                aria-label={`${shown ? 'Hide' : 'Show'} ${label}`}
            >
                {shown ? 'Hide' : 'Show'}
            </button>
        </span>
    )
}