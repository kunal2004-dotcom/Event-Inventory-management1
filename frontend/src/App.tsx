import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Sparkles } from 'lucide-react';
import { ApiError, apiClient } from './api/client';
import { AdminView } from './components/AdminView';
import { AuthView } from './components/AuthView';
import { BookModal } from './components/BookModal';
import { BookingsView } from './components/BookingsView';
import { EventCard } from './components/EventCard';
import { EventFilters } from './components/EventFilters';
import { Navbar, type ActiveTab } from './components/Navbar';
import type {
  AuthResponse,
  BookingItem,
  EventItem,
  EventPayload,
  EventSearchParams,
  User,
} from './types';

const TOKEN_KEY = 'eventhub_token';
const USER_KEY = 'eventhub_user';

export default function App() {
  const [token, setToken] = useState<string | null>(() => localStorage.getItem(TOKEN_KEY));
  const [user, setUser] = useState<User | null>(() => {
    const raw = localStorage.getItem(USER_KEY);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as User;
    } catch {
      return null;
    }
  });

  const [activeTab, setActiveTab] = useState<ActiveTab>('events');
  const [events, setEvents] = useState<EventItem[]>([]);
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [filters, setFilters] = useState<EventSearchParams>({});
  const [loadingEvents, setLoadingEvents] = useState(false);
  const [loadingBookings, setLoadingBookings] = useState(false);
  const [bookingTarget, setBookingTarget] = useState<EventItem | null>(null);
  const [cancellingId, setCancellingId] = useState<number | null>(null);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const showToast = useCallback((type: 'success' | 'error', message: string) => {
    setToast({ type, message });
    setTimeout(() => {
      setToast((current) => (current?.message === message ? null : current));
    }, 4000);
  }, []);

  const handleLogout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    setToken(null);
    setUser(null);
    setEvents([]);
    setBookings([]);
    setActiveTab('events');
  }, []);

  const loadUpcomingEvents = useCallback(
    async (authToken: string) => {
      setLoadingEvents(true);
      try {
        const list = await apiClient.getUpcomingEvents(authToken);
        setEvents(list);
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          handleLogout();
          return;
        }
        showToast('error', err instanceof Error ? err.message : 'Failed to load events');
      } finally {
        setLoadingEvents(false);
      }
    },
    [handleLogout, showToast]
  );

  const loadBookings = useCallback(
    async (authToken: string) => {
      setLoadingBookings(true);
      try {
        const list = await apiClient.getMyBookings(authToken);
        setBookings(list);
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          handleLogout();
          return;
        }
        showToast('error', err instanceof Error ? err.message : 'Failed to load bookings');
      } finally {
        setLoadingBookings(false);
      }
    },
    [handleLogout, showToast]
  );

  useEffect(() => {
    if (token) {
      loadUpcomingEvents(token);
    }
  }, [token, loadUpcomingEvents]);

  useEffect(() => {
    if (token && activeTab === 'bookings') {
      loadBookings(token);
    }
  }, [token, activeTab, loadBookings]);

  const handleAuthSuccess = (auth: AuthResponse) => {
    localStorage.setItem(TOKEN_KEY, auth.token);
    localStorage.setItem(USER_KEY, JSON.stringify(auth.user));
    setToken(auth.token);
    setUser(auth.user);
    showToast('success', `Welcome, ${auth.user.name}!`);
  };

  const handleSearch = async () => {
    if (!token) return;
    setLoadingEvents(true);
    try {
      const hasAnyFilter = Object.values(filters).some((v) => v && v.trim() !== '');
      const list = hasAnyFilter
        ? await apiClient.searchEvents(token, filters)
        : await apiClient.getUpcomingEvents(token);
      setEvents(list);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Search failed');
    } finally {
      setLoadingEvents(false);
    }
  };

  const handleResetFilters = () => {
    setFilters({});
    if (token) {
      loadUpcomingEvents(token);
    }
  };

  const handleConfirmBooking = async (eventId: number, tickets: number) => {
    if (!token) return;
    const booking = await apiClient.bookTickets(token, eventId, tickets);
    setBookingTarget(null);
    setEvents((prev) =>
      prev.map((ev) =>
        ev.id === eventId ? { ...ev, seatsAvailable: ev.seatsAvailable - tickets } : ev
      )
    );
    showToast('success', `Booked ${booking.tickets} ticket(s) for $${booking.totalPrice.toFixed(2)}!`);
  };

  const handleCancelBooking = async (bookingId: number) => {
    if (!token) return;
    setCancellingId(bookingId);
    try {
      const updated = await apiClient.cancelBooking(token, bookingId);
      setBookings((prev) =>
        prev.map((b) => (b.id === bookingId ? { ...b, status: updated.status } : b))
      );
      await loadUpcomingEvents(token);
      showToast('success', 'Booking cancelled and seats returned to inventory.');
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to cancel booking');
    } finally {
      setCancellingId(null);
    }
  };

  const handleCreateEvent = async (payload: EventPayload) => {
    if (!token) return;
    const created = await apiClient.createEvent(token, payload);
    setEvents((prev) => [...prev, created].sort((a, b) => a.dateTime.localeCompare(b.dateTime)));
    showToast('success', `Created event "${created.name}".`);
  };

  const handleUpdateEvent = async (id: number, payload: Partial<EventPayload>) => {
    if (!token) return;
    const updated = await apiClient.updateEvent(token, id, payload);
    setEvents((prev) =>
      prev
        .map((ev) => (ev.id === id ? updated : ev))
        .sort((a, b) => a.dateTime.localeCompare(b.dateTime))
    );
    showToast('success', `Updated event "${updated.name}".`);
  };

  const handleDeleteEvent = async (id: number) => {
    if (!token) return;
    try {
      await apiClient.deleteEvent(token, id);
      setEvents((prev) => prev.filter((ev) => ev.id !== id));
      showToast('success', 'Event deleted.');
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to delete event');
    }
  };

  const handleAddSeats = async (id: number, seats: number) => {
    if (!token) return;
    const updated = await apiClient.addSeats(token, id, seats);
    setEvents((prev) => prev.map((ev) => (ev.id === id ? updated : ev)));
    showToast('success', `Added ${seats} seats to "${updated.name}".`);
  };

  if (!token || !user) {
    return <AuthView onSuccess={handleAuthSuccess} />;
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <Navbar
        user={user}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onLogout={handleLogout}
      />

      {toast && (
        <div className="fixed bottom-5 right-5 z-50">
          <div
            role="status"
            className={`flex items-center gap-2.5 rounded-xl border px-4 py-3 text-sm font-semibold shadow-2xl ${
              toast.type === 'success'
                ? 'border-emerald-500/40 bg-emerald-950/90 text-emerald-200'
                : 'border-rose-500/40 bg-rose-950/90 text-rose-200'
            }`}
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{toast.message}</span>
          </div>
        </div>
      )}

      <main className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        {activeTab === 'events' && (
          <>
            <section className="relative overflow-hidden rounded-3xl border border-slate-800 bg-gradient-to-r from-indigo-950 via-slate-900 to-slate-900 p-6 sm:p-8 shadow-2xl">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div>
                  <div className="inline-flex items-center gap-2 rounded-full bg-indigo-500/15 border border-indigo-500/30 px-3 py-1 text-xs font-semibold text-indigo-300">
                    <Sparkles className="h-3.5 w-3.5" />
                    Live Box Office
                  </div>
                  <h1 className="mt-3 text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
                    Upcoming Events & Experiences
                  </h1>
                  <p className="mt-1.5 text-sm text-slate-300 max-w-2xl">
                    Discover concerts, conferences, championship sports, and live theatre. Lock in your seats instantly.
                  </p>
                </div>

                <div className="flex gap-4 shrink-0">
                  <div className="rounded-2xl border border-slate-800 bg-slate-950/60 px-5 py-3 text-center">
                    <div className="text-2xl font-extrabold text-white">{events.length}</div>
                    <div className="text-[11px] uppercase tracking-wider text-slate-400">
                      Events Shown
                    </div>
                  </div>
                  <div className="rounded-2xl border border-slate-800 bg-slate-950/60 px-5 py-3 text-center">
                    <div className="text-2xl font-extrabold text-indigo-400">
                      {events.reduce((sum, e) => sum + e.seatsAvailable, 0)}
                    </div>
                    <div className="text-[11px] uppercase tracking-wider text-slate-400">
                      Total Seats
                    </div>
                  </div>
                </div>
              </div>
            </section>

            <EventFilters
              filters={filters}
              onChange={setFilters}
              onSearch={handleSearch}
              onReset={handleResetFilters}
            />

            {loadingEvents ? (
              <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-12 text-center text-slate-400">
                Loading upcoming events...
              </div>
            ) : events.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-800 bg-slate-900/40 p-12 text-center">
                <h3 className="text-lg font-bold text-white">No matching events found</h3>
                <p className="mt-1 text-sm text-slate-400">
                  Try adjusting your search criteria or clearing active filters.
                </p>
              </div>
            ) : (
              <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {events.map((event) => (
                  <EventCard
                    key={event.id}
                    event={event}
                    onBookClick={(selected) => setBookingTarget(selected)}
                  />
                ))}
              </section>
            )}
          </>
        )}

        {activeTab === 'bookings' && (
          <section className="space-y-5">
            <div>
              <h1 className="text-2xl font-extrabold text-white">My Bookings</h1>
              <p className="text-sm text-slate-400">
                Review your ticket passes and cancel eligible reservations before showtime.
              </p>
            </div>
            <BookingsView
              bookings={bookings}
              loading={loadingBookings}
              cancellingId={cancellingId}
              onCancelBooking={handleCancelBooking}
            />
          </section>
        )}

        {activeTab === 'admin' && user.role === 'admin' && (
          <AdminView
            events={events}
            onCreateEvent={handleCreateEvent}
            onUpdateEvent={handleUpdateEvent}
            onDeleteEvent={handleDeleteEvent}
            onAddSeats={handleAddSeats}
          />
        )}
      </main>

      {bookingTarget && (
        <BookModal
          event={bookingTarget}
          onClose={() => setBookingTarget(null)}
          onConfirm={handleConfirmBooking}
        />
      )}
    </div>
  );
}
