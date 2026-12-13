import { useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import type { EventItem } from '../types';
import { formatCurrency, formatEventDate } from '../utils/formatters';

interface BookModalProps {
  event: EventItem;
  onClose: () => void;
  onConfirm: (eventId: number, tickets: number) => Promise<void>;
}

export function BookModal({ event, onClose, onConfirm }: BookModalProps) {
  const [tickets, setTickets] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const totalPrice = event.ticketPrice * (Number.isFinite(tickets) ? tickets : 0);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!Number.isInteger(tickets) || tickets < 1 || tickets > event.seatsAvailable) {
      setError(`Please choose between 1 and ${event.seatsAvailable} tickets.`);
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      await onConfirm(event.id, tickets);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Booking failed');
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="book-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-700 bg-slate-900 p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <span className="font-mono text-xs text-indigo-400">{event.eventCode}</span>
            <h2 id="book-modal-title" className="mt-1 text-xl font-bold text-white">
              {event.name}
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              {event.venue} • {formatEventDate(event.dateTime)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close booking dialog"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-sm text-rose-200"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="ticket-count-input"
              className="block text-xs font-semibold uppercase tracking-wider text-slate-300"
            >
              Number of tickets ({event.seatsAvailable} available)
            </label>
            <input
              id="ticket-count-input"
              type="number"
              min={1}
              max={event.seatsAvailable}
              step={1}
              value={tickets}
              onChange={(e) => setTickets(Number(e.target.value))}
              className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-base font-semibold text-white focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div className="rounded-xl bg-slate-950/90 border border-slate-800 p-4 flex items-center justify-between">
            <div>
              <span className="text-xs text-slate-400 block">Total Price</span>
              <span className="text-xs text-slate-500">
                {tickets || 0} × {formatCurrency(event.ticketPrice)}
              </span>
            </div>
            <span className="text-2xl font-extrabold text-indigo-400">
              {formatCurrency(totalPrice)}
            </span>
          </div>

          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 rounded-xl border border-slate-700 bg-slate-800 hover:bg-slate-700 py-2.5 text-sm font-semibold text-slate-200 transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 py-2.5 text-sm font-semibold text-white shadow-lg shadow-indigo-500/20 transition"
            >
              {submitting ? 'Booking...' : 'Confirm Booking'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
