import type { Request, Response } from 'express';
import type { BookingService } from '../services/bookingService';
import { UnauthorizedError } from '../utils/errors';
import { parseRouteId } from '../utils/validation';

export class BookingController {
  constructor(private readonly bookingService: BookingService) {}

  private requireUserId(req: Request): number {
    if (!req.user) {
      throw new UnauthorizedError();
    }
    return req.user.userId;
  }

  public bookEvent = async (req: Request, res: Response): Promise<void> => {
    const userId = this.requireUserId(req);
    const eventId = parseRouteId(req.params.id, 'event');
    const booking = this.bookingService.bookTickets(userId, eventId, req.body?.tickets);
    res.status(201).json(booking);
  };

  public myBookings = async (req: Request, res: Response): Promise<void> => {
    const userId = this.requireUserId(req);
    const bookings = this.bookingService.getUserBookings(userId);
    res.status(200).json(bookings);
  };

  public cancel = async (req: Request, res: Response): Promise<void> => {
    const userId = this.requireUserId(req);
    const bookingId = parseRouteId(req.params.id, 'booking');
    const booking = this.bookingService.cancelBooking(userId, bookingId);
    res.status(200).json(booking);
  };
}
