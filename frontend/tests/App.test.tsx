import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import App from '../src/App';
import { apiClient } from '../src/api/client';
import type { BookingItem, EventItem, User } from '../src/types';

vi.mock('../src/api/client', async () => {
  const actual = await vi.importActual<typeof import('../src/api/client')>('../src/api/client');
  return {
    ...actual,
    apiClient: {
      register: vi.fn(),
      login: vi.fn(),
      getUpcomingEvents: vi.fn(),
      searchEvents: vi.fn(),
      createEvent: vi.fn(),
      updateEvent: vi.fn(),
      deleteEvent: vi.fn(),
      addSeats: vi.fn(),
      bookTickets: vi.fn(),
      getMyBookings: vi.fn(),
      cancelBooking: vi.fn(),
    },
  };
});

const mockUser: User = {
  id: 1,
  name: 'Alex Rivera',
  email: 'alex@eventhub.com',
  role: 'user',
  createdAt: new Date().toISOString(),
};

const mockAdmin: User = {
  id: 2,
  name: 'Admin User',
  email: 'admin@eventhub.com',
  role: 'admin',
  createdAt: new Date().toISOString(),
};

const futureDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
const pastDate = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString();

const sampleEvents: EventItem[] = [
  {
    id: 10,
    eventCode: 'NEON-2027',
    name: 'Neon Horizon Electronic Festival',
    venue: 'Skyline Waterfront Arena',
    category: 'concert',
    dateTime: futureDate,
    ticketPrice: 89,
    seatsAvailable: 25,
    createdAt: futureDate,
    updatedAt: futureDate,
  },
  {
    id: 11,
    eventCode: 'JAZZ-SOLD',
    name: 'Blue Note Sold Out Night',
    venue: 'Velvet Jazz Club',
    category: 'concert',
    dateTime: futureDate,
    ticketPrice: 54,
    seatsAvailable: 0,
    createdAt: futureDate,
    updatedAt: futureDate,
  },
  {
    id: 12,
    eventCode: 'PAST-CONF',
    name: 'Already Started Tech Meetup',
    venue: 'Metro Hall',
    category: 'conference',
    dateTime: pastDate,
    ticketPrice: 40,
    seatsAvailable: 10,
    createdAt: pastDate,
    updatedAt: pastDate,
  },
];

const sampleBookings: BookingItem[] = [
  {
    id: 101,
    userId: 1,
    eventId: 10,
    tickets: 2,
    totalPrice: 178,
    bookedAt: new Date().toISOString(),
    status: 'confirmed',
    eventCode: 'NEON-2027',
    eventName: 'Neon Horizon Electronic Festival',
    venue: 'Skyline Waterfront Arena',
    category: 'concert',
    eventDateTime: futureDate,
    ticketPrice: 89,
  },
  {
    id: 102,
    userId: 1,
    eventId: 11,
    tickets: 1,
    totalPrice: 54,
    bookedAt: new Date().toISOString(),
    status: 'cancelled',
    eventCode: 'JAZZ-SOLD',
    eventName: 'Blue Note Sold Out Night',
    venue: 'Velvet Jazz Club',
    category: 'concert',
    eventDateTime: futureDate,
    ticketPrice: 54,
  },
];

describe('EventHub Frontend SPA', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('renders login/register forms when unauthenticated and logs in a user', async () => {
    const user = userEvent.setup();
    vi.mocked(apiClient.login).mockResolvedValue({ user: mockUser, token: 'jwt-user' });
    vi.mocked(apiClient.getUpcomingEvents).mockResolvedValue(sampleEvents);

    render(<App />);

    expect(screen.getByRole('heading', { name: /welcome back/i })).toBeInTheDocument();

    await user.type(screen.getByLabelText(/email address/i), 'alex@eventhub.com');
    await user.type(screen.getByLabelText(/password/i), 'User@123');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    await waitFor(() => {
      expect(screen.getByText('Neon Horizon Electronic Festival')).toBeInTheDocument();
    });

    expect(apiClient.login).toHaveBeenCalledWith({
      email: 'alex@eventhub.com',
      password: 'User@123',
    });
  });

  it('disables Book button when sold out or started, and books tickets via modal', async () => {
    const user = userEvent.setup();
    localStorage.setItem('eventhub_token', 'jwt-user');
    localStorage.setItem('eventhub_user', JSON.stringify(mockUser));

    vi.mocked(apiClient.getUpcomingEvents).mockResolvedValue(sampleEvents);
    vi.mocked(apiClient.bookTickets).mockResolvedValue({
      ...sampleBookings[0],
      tickets: 3,
      totalPrice: 267,
    });

    render(<App />);

    await waitFor(() => {
      expect(screen.getByText('Neon Horizon Electronic Festival')).toBeInTheDocument();
    });

    const soldOutCard = screen.getByTestId('event-card-11');
    expect(within(soldOutCard).getByRole('button', { name: /sold out/i })).toBeDisabled();

    const startedCard = screen.getByTestId('event-card-12');
    expect(within(startedCard).getByRole('button', { name: /started/i })).toBeDisabled();

    const activeCard = screen.getByTestId('event-card-10');
    await user.click(within(activeCard).getByRole('button', { name: /book tickets/i }));

    const dialog = screen.getByRole('dialog');
    const ticketInput = within(dialog).getByLabelText(/number of tickets/i);
    await user.clear(ticketInput);
    await user.type(ticketInput, '3');
    await user.click(within(dialog).getByRole('button', { name: /confirm booking/i }));

    await waitFor(() => {
      expect(apiClient.bookTickets).toHaveBeenCalledWith('jwt-user', 10, 3);
    });
  });

  it('navigates to My Bookings and cancels an eligible booking', async () => {
    const user = userEvent.setup();
    localStorage.setItem('eventhub_token', 'jwt-user');
    localStorage.setItem('eventhub_user', JSON.stringify(mockUser));

    vi.mocked(apiClient.getUpcomingEvents).mockResolvedValue(sampleEvents);
    vi.mocked(apiClient.getMyBookings).mockResolvedValue(sampleBookings);
    vi.mocked(apiClient.cancelBooking).mockResolvedValue({
      ...sampleBookings[0],
      status: 'cancelled',
    });

    render(<App />);

    await waitFor(() => {
      expect(screen.getByText('Neon Horizon Electronic Festival')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /my bookings/i }));

    await waitFor(() => {
      expect(screen.getByText(/\$178\.00/)).toBeInTheDocument();
    });

    const cancelButtons = screen.getAllByRole('button', { name: /cancel booking/i });
    expect(cancelButtons).toHaveLength(1);

    await user.click(cancelButtons[0]);

    await waitFor(() => {
      expect(apiClient.cancelBooking).toHaveBeenCalledWith('jwt-user', 101);
    });
  });

  it('shows Admin Studio controls only for admin users and allows adding seats/events', async () => {
    const user = userEvent.setup();
    localStorage.setItem('eventhub_token', 'jwt-admin');
    localStorage.setItem('eventhub_user', JSON.stringify(mockAdmin));

    vi.mocked(apiClient.getUpcomingEvents).mockResolvedValue(sampleEvents);
    vi.mocked(apiClient.addSeats).mockResolvedValue({
      ...sampleEvents[1],
      seatsAvailable: 50,
    });

    render(<App />);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /admin studio/i })).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /admin studio/i }));

    expect(screen.getByRole('button', { name: /create new event/i })).toBeInTheDocument();
    const addSeatsButtons = screen.getAllByRole('button', { name: /\+ seats/i });
    await user.click(addSeatsButtons[1]);

    const modal = screen.getByRole('dialog');
    const seatsInput = within(modal).getByLabelText(/seats to add/i);
    await user.clear(seatsInput);
    await user.type(seatsInput, '50');
    await user.click(within(modal).getByRole('button', { name: /add seats/i }));

    await waitFor(() => {
      expect(apiClient.addSeats).toHaveBeenCalledWith('jwt-admin', 11, 50);
    });
  });

  it('filters events using search criteria and resets back to upcoming events', async () => {
    const user = userEvent.setup();
    localStorage.setItem('eventhub_token', 'jwt-user');
    localStorage.setItem('eventhub_user', JSON.stringify(mockUser));

    vi.mocked(apiClient.getUpcomingEvents).mockResolvedValue(sampleEvents);
    vi.mocked(apiClient.searchEvents).mockResolvedValue([sampleEvents[0]]);

    render(<App />);

    await waitFor(() => {
      expect(screen.getByText('Neon Horizon Electronic Festival')).toBeInTheDocument();
    });

    await user.type(screen.getByLabelText(/search by event name/i), 'Neon');
    await user.selectOptions(screen.getByLabelText(/filter by category/i), 'concert');
    await user.click(screen.getByRole('button', { name: /apply filters/i }));

    await waitFor(() => {
      expect(apiClient.searchEvents).toHaveBeenCalledWith('jwt-user', {
        name: 'Neon',
        category: 'concert',
      });
    });

    await user.click(screen.getByRole('button', { name: /reset filters/i }));
    await waitFor(() => {
      expect(apiClient.getUpcomingEvents).toHaveBeenCalledTimes(2);
    });
  });
});
