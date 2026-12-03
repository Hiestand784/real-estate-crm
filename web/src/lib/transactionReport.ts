import { FIELDS } from './fields'
import type { FormValues } from './fields'
import type { Side } from '../types/db'

// The "transaction report": the office's Pending Information Sheet as one list,
// filled from what the form already tracks so she can copy it over at a glance.
// Labels follow the paper sheet. Anything this deal's side doesn't track shows
// "—" and she fills it in herself.

export interface ReportRow {
    label: string
    value: string
}

// One group per ruled-off block on the paper sheet
export type ReportGroup = ReportRow[]

export interface ReportClient {
    full_name: string
    email: string | null
    phone: string | null
}

interface Party {
    name: string | null | undefined
    phone: string | null | undefined
    email: string | null | undefined
}

const BLANK = '—'
const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })

function plain(raw: string | null | undefined): string {
    return raw?.trim() || BLANK
}

function money(raw: string | undefined): string {
    if (!raw) return BLANK
    const n = Number(raw)
    return Number.isNaN(n) ? raw : usd.format(n)
}

function percent(raw: string | undefined): string {
    return raw ? `${raw}%` : BLANK
}

function yesNo(raw: string | undefined): string {
    if (raw === 'true') return 'Yes'
    if (raw === 'false') return 'No'
    return BLANK
}

// '2026-11-20' -> '11/20/2026', the way it's written on the sheet.
// Built from numbers (local time), same as formatDate in dates.ts.
function reportDate(raw: string | undefined): string {
    if (!raw) return BLANK
    const [y, m, d] = raw.split('-').map(Number)
    return new Date(y, m - 1, d).toLocaleDateString('en-US')
}

// The form's own label for a dropdown value, so wording lives in one place
function optionLabel(key: string, raw: string | undefined): string {
    if (!raw) return BLANK
    return FIELDS.find((f) => f.key === key)?.options?.find((o) => o.value === raw)?.label ?? raw
}

// Reuse the form's own calculation so the two can never disagree
function computed(key: string, v: FormValues): string {
    return FIELDS.find((f) => f.key === key)?.compute?.(v) ?? BLANK
}

// "123 Main St, Frankfort 46041"
function propertyLine(v: FormValues): string {
    const cityZip = [v.city, v.zip_code].map((p) => p?.trim()).filter(Boolean).join(' ')
    return [v.property_address?.trim(), cityZip].filter(Boolean).join(', ') || BLANK
}

// "$5,000.00 / FOR: closing costs", like the sheet's "$____ / FOR: ____"
function concessions(v: FormValues): string {
    const value = v.seller_concessions_value
    const amount = !value
        ? BLANK
        : v.seller_concessions_type === 'percent'
            ? percent(value)
            : money(value)
    const reason = v.seller_concessions_for?.trim()
    return reason ? `${amount} / FOR: ${reason}` : amount
}

const HELD_BY: Record<string, string> = {
    title_company: 'Title Co',
    listing_broker: 'Listing Broker',
    selling_broker: 'Selling Broker',
}

const LOAN_TO_HOW_SOLD: Record<string, string> = {
    conventional: 'Conventional',
    insured_conventional: 'Conventional',
    fha: 'FHA',
    usda: 'USDA',
    va: 'VA',
}

// The sheet's "How Sold" boxes combine payment method and loan type
function howSold(v: FormValues): string {
    switch (v.payment_method) {
        case 'cash':
            return 'Cash'
        case 'conditional_sales_contract':
            return 'Contract'
        case 'new_mortgage':
            return LOAN_TO_HOW_SOLD[v.loan_type ?? ''] ?? 'Mortgage (loan type not set)'
        case 'assumption':
            return 'Other: assumption'
        case 'other':
            return 'Other'
        default:
            return BLANK
    }
}

export function transactionReportGroups(
    side: Side,
    v: FormValues,
    client: ReportClient | null,
): ReportGroup[] {
    // Her client is one party; "other party" is the other
    const herClient: Party = { name: client?.full_name, phone: client?.phone, email: client?.email }
    const otherParty: Party = {
        name: v.other_party_name,
        phone: v.other_party_phone,
        email: v.other_party_email,
    }
    const sellerParty = side === 'seller' ? herClient : otherParty
    const buyerParty = side === 'seller' ? otherParty : herClient

    // Hidden fields keep whatever was typed before they were hidden,
    // so only trust these while the question above them is "Yes"
    const referral = v.referral === 'true'
    const warranty = v.home_warranty === 'true'

    return [
        [
            { label: 'MLS #', value: plain(v.mls_number) },
            { label: 'BLC #', value: plain(v.blc_number) },
            { label: 'Property Address', value: propertyLine(v) },
        ],
        [
            { label: 'Agent Name', value: plain(v.other_agent_name) },
            { label: 'Agent Lic#', value: plain(v.other_agent_license) },
            { label: 'Company', value: plain(v.other_agent_company) },
            { label: 'Agent Email', value: plain(v.other_agent_email) },
        ],
        [
            { label: 'List Date', value: reportDate(v.list_date) },
            { label: 'List Price', value: money(v.list_price) },
            { label: 'Pending Date', value: reportDate(v.pending_date) },
            { label: 'Close Date', value: reportDate(v.closing) },
            { label: 'Seller(s) Name(s)', value: plain(sellerParty.name) },
            { label: 'Seller Phone', value: plain(sellerParty.phone) },
            { label: 'Seller Email', value: plain(sellerParty.email) },
            { label: 'Buyer(s) Name(s)', value: plain(buyerParty.name) },
            { label: 'Buyer Phone', value: plain(buyerParty.phone) },
            { label: 'Buyer Email', value: plain(buyerParty.email) },
        ],
        [
            { label: 'Sale Price', value: money(v.sale_price) },
            { label: 'Commission Rate: Buyer', value: percent(v.buyer_commission_rate) },
            { label: 'Commission Rate: Seller', value: percent(v.seller_commission_rate) },
            {
                label: 'Commission $ Amount', // her side's commission
                value: computed(
                    side === 'seller' ? 'seller_commission_amount' : 'buyer_commission_amount',
                    v,
                ),
            },
            { label: 'Earnest Money $', value: money(v.earnest_money_amount) },
            { label: 'Held by', value: HELD_BY[v.earnest_money_holder ?? ''] ?? BLANK },
            { label: 'Seller Concessions', value: concessions(v) },
        ],
        [
            { label: 'Title Company', value: plain(v.title_company) },
            { label: 'Referral Comp', value: referral ? plain(v.referral_company) : BLANK },
            { label: 'Referral Fee $', value: referral ? plain(v.referral_fee) : BLANK },
            {
                label: 'Referral Comp Add',
                value: referral ? plain(v.referral_company_address) : BLANK,
            },
        ],
        [
            { label: 'Home Warranty', value: yesNo(v.home_warranty) },
            {
                label: 'Home Warranty Paid By',
                value: warranty ? optionLabel('home_warranty_payer', v.home_warranty_payer) : BLANK,
            },
            { label: 'Lender', value: plain(v.lender_name) },
            { label: 'Lender Email', value: plain(v.lender_email) },
            { label: 'Lender Phone', value: plain(v.lender_phone) },
            { label: 'How Sold', value: howSold(v) },
            { label: 'Type of Sale', value: optionLabel('sale_type', v.sale_type) },
        ],
    ]
}