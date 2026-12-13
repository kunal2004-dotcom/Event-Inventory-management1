import type {
  AuthResponse,
  BookingItem,
  EventItem,
  EventPayload,
  EventSearchParams,
} from '../types';

const API_BASE = import.meta.env.VITE_API_URL ?? '/api';

export class ApiError extends Error {
  public readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function requestJson<T>(
  path: string,
  options: RequestInit = {},
  token?: string | null
): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new ApiError(data.error || 'Request failed', response.status);
  }
  return data as T;
}

export const apiClient = {
  register(payload: { name: string; email: string; password: string }): Promise<AuthResponse> {
    return requestJson<AuthResponse>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  login(payload: { email: string; password: string }): Promise<AuthResponse> {
    return requestJson<AuthResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  getUpcomingEvents(token: string): Promise<EventItem[]> {
    return requestJson<EventItem[]>('/events', {}, token);
  },

  searchEvents(token: string, params: EventSearchParams): Promise<EventItem[]> {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value === undefined || String(value).trim() === '') return;
      const trimmed = String(value).trim();
      if (key === 'startDate' && /^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
        query.set(key, `${trimmed}T00:00:00.000Z`);
      } else if (key === 'endDate' && /^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
        query.set(key, `${trimmed}T23:59:59.999Z`);
      } else {
        query.set(key, trimmed);
      }
    });
    const qs = query.toString();
    return requestJson<EventItem[]>(`/events/search${qs ? `?${qs}` : ''}`, {}, token);
  },

  createEvent(token: string, payload: EventPayload): Promise<EventItem> {
    return requestJson<EventItem>(
      '/events',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    );
  },

  updateEvent(token: string, id: number, payload: Partial<EventPayload>): Promise<EventItem> {
    return requestJson<EventItem>(
      `/events/${id}`,
      { method: 'PUT', body: JSON.stringify(payload) },
      token
    );
  },

  deleteEvent(token: string, id: number): Promise<{ message: string }> {
    return requestJson<{ message: string }>(`/events/${id}`, { method: 'DELETE' }, token);
  },

  addSeats(token: string, id: number, seats: number): Promise<EventItem> {
    return requestJson<EventItem>(
      `/events/${id}/add-seats`,
      { method: 'POST', body: JSON.stringify({ seats }) },
      token
    );
  },

  bookTickets(token: string, eventId: number, tickets: number): Promise<BookingItem> {
    return requestJson<BookingItem>(
      `/events/${eventId}/book`,
      { method: 'POST', body: JSON.stringify({ tickets }) },
      token
    );
  },

  getMyBookings(token: string): Promise<BookingItem[]> {
    return requestJson<BookingItem[]>('/bookings/me', {}, token);
  },

  cancelBooking(token: string, bookingId: number): Promise<BookingItem> {
    return requestJson<BookingItem>(`/bookings/${bookingId}/cancel`, { method: 'POST' }, token);
  },
};
