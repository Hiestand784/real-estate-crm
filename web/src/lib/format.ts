export const BLANK = '—'
const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })

export function money(raw: string | undefined): string {
    if (!raw) return BLANK
    const n = Number(raw)
    return Number.isNaN(n) ? raw : usd.format(n)
}

export function percent(raw: string | undefined): string {
    return raw ? `${raw}%` : BLANK
}

export function yesNo(raw: string | undefined): string {
    if (raw === 'true') return 'Yes'
    if (raw === 'false') return 'No'
    return BLANK
}