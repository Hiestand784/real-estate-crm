import { Link } from 'react-router-dom'
import { Pip } from './Pip'
import type { DashboardTransaction } from '../lib/dashboard'

// Which pip is which deal, for the deals on the calendar right now.
export function CalendarKey({ transactions }: { transactions: DashboardTransaction[] }) {
    return (
        <aside className="cal-key" aria-labelledby="cal-key-heading">
            <h3 id="cal-key-heading">Key</h3>
            {transactions.length === 0 ? (
                <p>No dates this month.</p>
            ) : (
                <ul>
                    {transactions.map((t) => (
                        <li key={t.id}>
                            <Link to={`/transactions/${t.id}`} title={t.property_address}>
                                <Pip color={t.color} /> {t.property_address}
                            </Link>
                        </li>
                    ))}
                </ul>
            )}
        </aside>
    )
}