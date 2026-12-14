import type { ReportGroup } from '../lib/transactionReport'

// Read-only reference for copying onto the office's pending information sheet
export function TransactionReport({ groups }: { groups: ReportGroup[] }) {
  return (
    <div className="report">
      {groups.map((rows, i) => (
        // The groups are a fixed list that never reorders, so the index is a safe key
        <dl key={i}>
          {rows.map((r) => (
            <div key={r.label}>
              <dt>{r.label}</dt>
              <dd>{r.value}</dd>
            </div>
          ))}
        </dl>
      ))}
    </div>
  )
}
