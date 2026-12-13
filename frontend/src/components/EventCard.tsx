import { Calendar, MapPin, Ticket, Users } from 'lucide-react';
import type { EventItem } from '../types';
import { formatCurrency, formatEventDate, getCategoryBadgeClass } from '../utils/formatters';

interface EventCardProps {
  event: EventItem;
  onBookClick: (event: EventItem) => void;
}

export function EventCard({ event, onBookClick }: EventCardProps) {
  const hasStarted = new Date(event.dateTime).getTime() <= Date.now();
  const isSoldOut = event.seatsAvailable <= 0;
  const isDisabled = hasStarted || isSoldOut;

  let buttonLabel = 'Book Tickets';
  if (hasStarted) {
    buttonLabel = 'Event Started';
  } else if (isSoldOut) {
    buttonLabel = 'Sold Out';
  }

  return (
    <article
      data-testid={`event-card-${event.id}`}
      className="group flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900/80 p-5 shadow-lg hover:border-indigo-500/50 hover:shadow-indigo-500/10 transition"
    >
      <div>
        <div className="flex items-center justify-between gap-2">
          <span
            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize ${getCategoryBadgeClass(
              event.category
            )}`}
          >
            {event.category}
          </span>
          <span className="font-mono text-xs font-semibold text-slate-400 bg-slate-950 border border-slate-800 rounded-md px-2 py-0.5">
            {event.eventCode}
          </span>
        </div>

        <h3 className="mt-4 text-lg font-bold text-white group-hover:text-indigo-300 transition line-clamp-2">
          {event.name}
        </h3>

        <div className="mt-4 space-y-2 text-sm text-slate-300">
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 text-indigo-400 shrink-0" />
            <span className="truncate">{event.venue}</span>
          </div>
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-indigo-400 shrink-0" />
            <span>{formatEventDate(event.dateTime)}</span>
          </div>
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-indigo-400 shrink-0" />
            <span
              className={
                isSoldOut
                  ? 'text-rose-400 font-semibold'
                  : event.seatsAvailable <= 15
                    ? 'text-amber-300 font-semibold'
                    : 'text-emerald-300 font-medium'
              }
            >
              {isSoldOut ? '0 seats remaining' : `${event.seatsAvailable} seats available`}
            </span>
          </div>
        </div>
      </div>

      <div className="mt-6 pt-4 border-t border-slate-800 flex items-center justify-between gap-3">
        <div>
          <span className="block text-[11px] uppercase tracking-wider text-slate-400">
            Ticket Price
          </span>
          <span className="text-xl font-extrabold text-white">
            {formatCurrency(event.ticketPrice)}
          </span>
        </div>

        <button
          type="button"
          disabled={isDisabled}
          onClick={() => onBookClick(event)}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
            isDisabled
              ? 'bg-slate-800 text-slate-500 cursor-not-allowed border border-slate-700'
              : 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-md shadow-indigo-500/20'
          }`}
        >
          <Ticket className="h-4 w-4" />
          {buttonLabel}
        </button>
      </div>
    </article>
  );
}
