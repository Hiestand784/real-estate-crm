import { useState } from 'react'

interface SecretInputProps {
    id: string
    name?: string
    label: string // what's hidden, for the button's screen-reader text
    value: string
    onChange: (value: string) => void
    autoComplete?: string
    required?: boolean
    noAutofill?: boolean
    startShown?: boolean // begin with the value visible; Hide is opt-in
}

// A text box that starts hidden (dots) with a Show/Hide button`
export function SecretInput({
    id,
    name,
    label,
    value,
    onChange,
    autoComplete,
    required,
    noAutofill = false,
    startShown = false,
}: SecretInputProps) {
    const [shown, setShown] = useState(startShown)
    return (
        <span>
            <input
                id={id}
                name={name}
                type={noAutofill || shown ? 'text' : 'password'}
                className={noAutofill && !shown ? 'masked' : undefined}
                value={value}
                onChange={(e) => onChange(e.target.value)}
                autoComplete={noAutofill ? 'off' : autoComplete}
                required={required}
                spellCheck={false}
                data-1p-ignore={noAutofill || undefined}
                data-lpignore={noAutofill ? 'true' : undefined}
                data-bwignore={noAutofill || undefined}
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