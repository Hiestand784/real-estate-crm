import { Link } from 'react-router-dom'
import { formatTime, warningText } from '../lib/dates'
import { addMonths, monthParam, monthTitle, worstLevel } from '../lib/calendar'
import { Pip } from './Pip'
import type { CalendarEvent, Month } from '../lib/calendar'

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

interface MonthCalendarProps {
  month: Month
  weeks: string[][] // from monthGrid(month)
  events: Map<string, CalendarEvent[]> // from eventsByDay
  today: string
  // Dashboard: true (pip, links to each deal). Deal page: false (one deal,
  // so a pip, address and link would all be the deal she's already on).
  showDeal: boolean
}

// Display only: the page works out the grid and events and passes them in,
// so this component has no state, no data loading and no date math.
export function MonthCalendar({ month, weeks, events, today, showDeal }: MonthCalendarProps) {
  // 'YYYY-MM-DD'.startsWith('2026-12') = "is this day in the shown month?"
  const shownMonth = monthParam(month)

  return (
    <div>
      <div className="cal-toolbar">
        {/* A link starting with ? keeps the current page and changes only the month */}
        <Link to={`?month=${monthParam(addMonths(month, -1))}`}>‹ Prev</Link>
        <Link to={`?month=${monthParam(addMonths(month, 1))}`}>Next ›</Link>
        <Link to={`?month=${today.slice(0, 7)}`}>Today</Link>
        <h2>{monthTitle(month)}</h2>
      </div>
      <div className="cal-scroll">
        <table className="calendar">
          <thead>
            <tr>
              {WEEKDAYS.map((day) => (
                <th key={day} scope="col">
                  {day}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {weeks.map((week) => (
              <tr key={week[0]}>
                {week.map((day) => {
                  const dayEvents = events.get(day) ?? []
                  const worst = worstLevel(dayEvents)
                  const isToday = day === today
                  const classes = [
                    'cal-day',
                    !day.startsWith(shownMonth) && 'cal-outside',
                    isToday && 'cal-today',
                    worst && `cal-border-${worst}`,
                  ]
                  return (
                    <td
                      key={day}
                      className={classes.filter(Boolean).join(' ')}
                      aria-current={isToday ? 'date' : undefined}
                    >
                      <div className="cal-day-number">{Number(day.slice(8))}</div>
                      <ul className="cal-events">
                        {dayEvents.map((e) => (
                          <li key={e.keyDateId} className={eventClass(e)}>
                            {showDeal ? (
                              <Link to={`/transactions/${e.transactionId}`} title={e.address}>
                                <Pip color={e.color} /> <EventText event={e} />
                              </Link>
                            ) : (
                              <EventText event={e} />
                            )}
                          </li>
                        ))}
                      </ul>
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function eventClass(e: CalendarEvent): string | undefined {
  if (e.done) return 'cal-event-done'
  if (e.level) return `cal-event-${e.level}`
  return undefined
}

// The words of one event. The ! marks are for sighted users at a glance;
// the hidden text says the same thing to a screen reader.
function EventText({ event: e }: { event: CalendarEvent }) {
  return (
    <>
      {e.level && (
        <>
          <span aria-hidden="true">{e.level === 'red' ? '!! ' : '! '}</span>
          <span className="visually-hidden">{warningText(e.level, e.days)}: </span>
        </>
      )}
      {e.label}
      {e.time && ` ${formatTime(e.time)}`}
      {e.done && <span className="visually-hidden"> (done)</span>}
    </>
  )
}
