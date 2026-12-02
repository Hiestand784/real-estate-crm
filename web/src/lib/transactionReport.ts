import { FIELDS } from './fields'
import type { FormValues } from './fields'
import type { Side } from '../types/db'

// The office's "Pending information sheet", filled from what the form already
// tracks so she can copy it over at a glance. Labels match the paper sheet.
// Left off on purpose: home warranty, transaction fee, new address, type of sale.

export interface ReportRow {
    label: string
    value: string
}

export interface ReportGroup {
    title: string
    rows: ReportRow[]
}

export interface ReportClient {
    full_name: string
    email: string | null
    phone: string | null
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

// '2026-11-20' -> '11/20/2026', the way it's written on the sheet.
// Built from numbers (local time), same as formatDate in dates.ts.
function sheetDate(raw: string | undefined): string {
    if (!raw) return BLANK
    const [y, m, d] = raw.split('-').map(Number)
    return new Date(y, m - 1, d).toLocaleDateString('en-US')
}

// Reuse the form's own calculation so the two can never disagree
function computed(key: string, v: FormValues): string {
    return FIELDS.find((f) => f.key === key)?.compute?.(v) ?? BLANK
}

const HELD_BY: Record<string, string> = {
    title_company: 'Title Co',
    listing_broker: 'LO',
    selling_broker: 'SO',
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

function concessions(v: FormValues): string {
    const value = v.seller_concessions_value
    if (!value) return BLANK
    return v.seller_concessions_type === 'percent' ? percent(value) : money(value)
}

export function transactionReportGroups(
    side: Side,
    v: FormValues,
    client: ReportClient | null,
): ReportGroup[] {
    const seller = side === 'seller'
    const clientWord = seller ? 'Seller' : 'Buyer'
    const otherWord = seller ? 'Buyer' : 'Seller'
    // Hidden fields keep whatever was typed before they were hidden,
    // so only trust referral details while Referral is "Yes"
    const referral = v.referral === 'true'

    const groups: ReportGroup[] = [
        {
            title: 'Property',
            rows: [
                { label: 'MLS #', value: plain(v.mls_number) },
                { label: 'BLC #', value: plain(v.blc_number) },
                { label: 'Property Address', value: plain(v.property_address) },
                { label: 'Zip', value: plain(v.zip_code) },
            ],
        },
        {
            // Her column of the sheet
            title: seller ? 'List side' : 'Sale side',
            rows: [
                ...(seller ? [{ label: 'List Date', value: sheetDate(v.list_date) }] : []),
                { label: 'List Price', value: money(v.list_price) },
                { label: 'Pending Date', value: sheetDate(v.pending_date) },
                { label: 'Close Date', value: sheetDate(v.closing) },
                { label: `${clientWord}(s) Name(s)`, value: plain(client?.full_name) },
                { label: 'Phone', value: plain(client?.phone) },
                { label: 'Email', value: plain(client?.email) },
                { label: 'Sale Price', value: money(v.sale_price) },
                ...(seller
                    ? [{ label: 'Commission Rate: Seller', value: percent(v.seller_commission_rate) }]
                    : []),
                { label: 'Commission Rate: Buyer', value: percent(v.buyer_commission_rate) },
                {
                    label: 'Commission $ Amount',
                    value: computed(seller ? 'seller_commission_amount' : 'buyer_commission_amount', v),
                },
                { label: 'Earnest Money $', value: money(v.earnest_money_amount) },
                { label: 'Held by', value: HELD_BY[v.earnest_money_holder ?? ''] ?? BLANK },
                { label: `${clientWord} Concessions`, value: concessions(v) },
                { label: 'Title Company', value: plain(v.title_company) },
                { label: 'Referral Comp', value: referral ? plain(v.referral_company) : BLANK },
                { label: 'Referral Fee', value: referral ? plain(v.referral_fee) : BLANK },
            ],
        },
        {
            // The other column: the other agent and the other party
            title: seller ? 'Sale side' : 'List side',
            rows: [
                { label: 'Agent Name', value: plain(v.other_agent_name) },
                { label: 'Agent Lic#', value: plain(v.other_agent_license) },
                { label: 'Company', value: plain(v.other_agent_company) },
                { label: 'Agent Email', value: plain(v.other_agent_email) },
                { label: `${otherWord}(s) Name(s)`, value: plain(v.other_party_name) },
                { label: 'Phone', value: plain(v.other_party_phone) },
                { label: 'Email', value: plain(v.other_party_email) },
            ],
        },
    ]

    // Lender and payment method are only tracked on buyer deals
    if (!seller) {
        groups.push({
            title: 'Lender',
            rows: [
                { label: 'Lender', value: plain(v.lender_name) },
                { label: 'Email', value: plain(v.lender_email) },
                { label: 'Phone', value: plain(v.lender_phone) },
                { label: 'How Sold', value: howSold(v) },
            ],
        })
    }

    return groups
}