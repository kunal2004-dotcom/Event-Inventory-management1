import type { AppDatabase } from '../db/database';
import type { BookingRepository } from '../repositories/bookingRepository';
import type { EventRepository } from '../repositories/eventRepository';
import type { BookingRecord, BookingWithEvent } from '../types';
import { ForbiddenError, NotFoundError, ValidationError } from '../utils/errors';
import { parsePositiveInt } from '../utils/validation';

/**
 * Encapsulates booking and cancellation business rules using atomic SQLite transactions.
 */
export class BookingService {
  constructor(
    private readonly db: AppDatabase,
    private readonly bookingRepo: BookingRepository,
    private readonly eventRepo: EventRepository
  ) {}

  public bookTickets(userId: number, eventId: number, rawTickets: unknown): BookingRecord {
    const tickets = parsePositiveInt(rawTickets, 'Number of tickets');

    return this.db.transaction(() => {
      const event = this.eventRepo.findById(eventId);
      if (!event) {
        throw new NotFoundError('Event not found');
      }

      if (new Date(event.dateTime).getTime() <= Date.now()) {
        throw new ValidationError('Past events or events that have already started cannot be booked');
      }

      if (tickets > event.seatsAvailable) {
        throw new ValidationError(
          `Only ${event.seatsAvailable} seat(s) available for this event`
        );
      }

      const decremented = this.eventRepo.decrementSeats(eventId, tickets);
      if (!decremented) {
        throw new ValidationError('Insufficient seats available');
      }

      const totalPrice = Math.round(event.ticketPrice * tickets * 100) / 100;

      return this.bookingRepo.create({
        userId,
        eventId,
        tickets,
        totalPrice,
        bookedAt: new Date().toISOString(),
      });
    });
  }

  public getUserBookings(userId: number): BookingWithEvent[] {
    return this.bookingRepo.findByUserId(userId);
  }

  public cancelBooking(userId: number, bookingId: number): BookingRecord {
    return this.db.transaction(() => {
      const booking = this.bookingRepo.findById(bookingId);
      if (!booking) {
        throw new NotFoundError('Booking not found');
      }

      if (booking.userId !== userId) {
        throw new ForbiddenError('Only the user who made this booking can cancel it');
      }

      if (booking.status === 'cancelled') {
        throw new ValidationError('This booking has already been cancelled');
      }

      const event = this.eventRepo.findById(booking.eventId);
      if (!event) {
        throw new NotFoundError('Associated event not found');
      }

      if (new Date(event.dateTime).getTime() <= Date.now()) {
        throw new ValidationError('Cannot cancel a booking after the event has started');
      }

      const cancelled = this.bookingRepo.markCancelled(bookingId)!;
      this.eventRepo.addSeats(event.id, booking.tickets);
      return cancelled;
    });
  }
}
