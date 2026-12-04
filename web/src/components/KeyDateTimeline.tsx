import { formatDate, formatTime, relativeDays, warningText } from '../lib/dates'
import type { TimelineItem } from '../lib/transaction'

interface KeyDateTimelineProps {
    items: TimelineItem[]
    busyId: string | null
    onSetDone: (keyDateId: string, done: boolean) => void
}

export function KeyDateTimeline({ items, busyId, onSetDone }: KeyDateTimelineProps) {
    if (items.length === 0) return <p>No dates entered yet.</p>

    return (
        <table>
            <thead>
                <tr>
                    <th scope="col">Status</th>
                    <th scope="col">Date</th>
                    <th scope="col">Due</th>
                    <th scope="col">
                        <span className="visually-hidden">Actions</span>
                    </th>
                </tr>
            </thead>
            <tbody>
                {items.map((item) => {
                    const busy = busyId === item.keyDateId
                    // A past date with no warning (like the list date) isn't "overdue", it's just past
                    const showRelative = !item.done && (item.days >= 0 || item.level !== null)
                    return (
                        <tr key={item.keyDateId} className={item.done ? 'timeline-done' : undefined}>
                            <td>
                                {item.done
                                    ? 'Done ✓'
                                    : item.level && (
                                        <span className={`badge badge-${item.level}`}>
                                            {warningText(item.level, item.days)}
                                        </span>
                                    )}
                            </td>
                            <td>{item.label}</td>
                            <td>
                                {formatDate(item.dueDate)}
                                {item.dueTime && ` · ${formatTime(item.dueTime)}`}
                                {showRelative && ` · ${relativeDays(item.days)}`}
                            </td>
                            <td>
                                <button
                                    type="button"
                                    disabled={busy}
                                    aria-label={`${item.done ? 'Undo' : 'Mark done'}: ${item.label}`}
                                    onClick={() => onSetDone(item.keyDateId, !item.done)}
                                >
                                    {busy ? 'Saving…' : item.done ? 'Undo' : 'Done'}
                                </button>
                            </td>
                        </tr>
                    )
                })}
            </tbody>
        </table>
    )
}