import { Calendar, MapPin, Ticket, XCircle } from 'lucide-react';
import type { BookingItem } from '../types';
import { formatCurrency, formatEventDate, getCategoryBadgeClass } from '../utils/formatters';

interface BookingsViewProps {
  bookings: BookingItem[];
  loading: boolean;
  cancellingId: number | null;
  onCancelBooking: (bookingId: number) => void;
}

export function BookingsView({
  bookings,
  loading,
  cancellingId,
  onCancelBooking,
}: BookingsViewProps) {
  if (loading) {
    return (
      <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-12 text-center text-slate-400">
        Loading your bookings...
      </div>
    );
  }

  if (bookings.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-800 bg-slate-900/50 p-12 text-center">
        <Ticket className="h-10 w-10 text-slate-500 mx-auto" />
        <h3 className="mt-4 text-lg font-bold text-white">No bookings yet</h3>
        <p className="mt-1 text-sm text-slate-400">
          Explore upcoming events and reserve your first ticket pass.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {bookings.map((booking) => {
        const isConfirmed = booking.status === 'confirmed';
        const isFutureEvent = new Date(booking.eventDateTime).getTime() > Date.now();
        const canCancel = isConfirmed && isFutureEvent;

        return (
          <div
            key={booking.id}
            className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-5 shadow-lg"
          >
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2.5">
                <span
                  className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize ${getCategoryBadgeClass(
                    booking.category
                  )}`}
                >
                  {booking.category}
                </span>
                <span className="font-mono text-xs text-slate-400 bg-slate-950 border border-slate-800 rounded px-2 py-0.5">
                  {booking.eventCode}
                </span>
                <span
                  className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold uppercase ${
                    isConfirmed
                      ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                      : 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
                  }`}
                >
                  {booking.status}
                </span>
              </div>

              <h3 className="text-lg font-bold text-white">{booking.eventName}</h3>

              <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-slate-300">
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-4 w-4 text-indigo-400" />
                  {booking.venue}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="h-4 w-4 text-indigo-400" />
                  {formatEventDate(booking.eventDateTime)}
                </span>
              </div>

              <p className="text-xs text-slate-500">
                Booked on {formatEventDate(booking.bookedAt)}
              </p>
            </div>

            <div className="flex sm:flex-row md:flex-col items-start sm:items-center md:items-end justify-between gap-3 border-t md:border-t-0 border-slate-800 pt-4 md:pt-0">
              <div className="md:text-right">
                <div className="text-xs text-slate-400">
                  {booking.tickets} {booking.tickets === 1 ? 'ticket' : 'tickets'}
                </div>
                <div className="text-xl font-extrabold text-white">
                  {formatCurrency(booking.totalPrice)}
                </div>
              </div>

              {canCancel && (
                <button
                  type="button"
                  disabled={cancellingId === booking.id}
                  onClick={() => onCancelBooking(booking.id)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/10 hover:bg-rose-500/20 disabled:opacity-60 px-3.5 py-2 text-xs font-semibold text-rose-200 transition"
                >
                  <XCircle className="h-4 w-4" />
                  {cancellingId === booking.id ? 'Cancelling...' : 'Cancel Booking'}
                </button>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
