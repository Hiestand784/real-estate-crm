import { useState } from 'react'

// A read-only secret: dots until Show is pressed. While hidden, the real
// value isn't in the page at all, so it can't be copied or seen by accident.
// Fixed-length dots don't give away how long the code is.
export function SecretValue({ label, value }: { label: string; value: string }) {
    const [shown, setShown] = useState(false)
    if (!value) return <>—</>

    return (
        <span>
            {shown ? value : '••••••'}{' '}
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