import type { ReportGroup } from '../lib/transactionReport'

// The "transaction report": the office's Pending Information Sheet, filled from
// what the form already tracks so she can copy it over at a glance.
// Labels match the paper sheet.
// Left off on purpose: home warranty, transaction fee, type of sale, new address
export function TransactionReport({ groups }: { groups: ReportGroup[] }) {
  return (
    <div className="report">
      {groups.map((g) => (
        <div key={g.title}>
          <h3>{g.title}</h3>
          <dl>
            {g.rows.map((r) => (
              <div key={r.label}>
                <dt>{r.label}</dt>
                <dd>{r.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      ))}
    </div>
  )
}