import type {
  CreateEventInput,
  EventRepository,
  EventSearchFilters,
  UpdateEventInput,
} from '../repositories/eventRepository';
import type { EventRecord } from '../types';
import { ConflictError, NotFoundError, ValidationError } from '../utils/errors';
import {
  parseNonNegativeInt,
  parseNonNegativeNumber,
  parsePositiveInt,
  parseValidIsoDate,
  requireNonEmptyString,
} from '../utils/validation';

/**
 * Coordinates business rules for event creation, search, updates, deletion, and seat replenishment.
 */
export class EventService {
  constructor(private readonly eventRepo: EventRepository) {}

  public createEvent(raw: Record<string, unknown>): EventRecord {
    const input: CreateEventInput = {
      eventCode: requireNonEmptyString(raw.eventCode, 'Event code'),
      name: requireNonEmptyString(raw.name, 'Event name'),
      venue: requireNonEmptyString(raw.venue, 'Venue'),
      category: requireNonEmptyString(raw.category, 'Category').toLowerCase(),
      dateTime: parseValidIsoDate(raw.dateTime, 'Date and time'),
      ticketPrice: parseNonNegativeNumber(raw.ticketPrice, 'Ticket price'),
      seatsAvailable: parseNonNegativeInt(raw.seatsAvailable, 'Seats available'),
    };

    const existing = this.eventRepo.findByCode(input.eventCode);
    if (existing) {
      throw new ConflictError(`An event with event code "${input.eventCode}" already exists`);
    }

    return this.eventRepo.create(input);
  }

  public getUpcomingEvents(): EventRecord[] {
    return this.eventRepo.findUpcoming(new Date().toISOString());
  }

  public searchEvents(query: Record<string, unknown>): EventRecord[] {
    const filters: EventSearchFilters = {};

    if (typeof query.name === 'string' && query.name.trim()) {
      filters.name = query.name.trim();
    }
    if (typeof query.venue === 'string' && query.venue.trim()) {
      filters.venue = query.venue.trim();
    }
    if (typeof query.category === 'string' && query.category.trim()) {
      filters.category = query.category.trim();
    }
    if (typeof query.startDate === 'string' && query.startDate.trim()) {
      filters.startDate = parseValidIsoDate(query.startDate, 'startDate');
    }
    if (typeof query.endDate === 'string' && query.endDate.trim()) {
      filters.endDate = parseValidIsoDate(query.endDate, 'endDate');
    }
    if (query.minPrice !== undefined && query.minPrice !== '') {
      const min = Number(query.minPrice);
      if (!Number.isFinite(min) || min < 0) {
        throw new ValidationError('minPrice must be a non-negative number');
      }
      filters.minPrice = min;
    }
    if (query.maxPrice !== undefined && query.maxPrice !== '') {
      const max = Number(query.maxPrice);
      if (!Number.isFinite(max) || max < 0) {
        throw new ValidationError('maxPrice must be a non-negative number');
      }
      filters.maxPrice = max;
    }
    if (query.includePast === 'true') {
      filters.includePast = true;
    }

    return this.eventRepo.search(filters, new Date().toISOString());
  }

  public updateEvent(id: number, raw: Record<string, unknown>): EventRecord {
    const existing = this.eventRepo.findById(id);
    if (!existing) {
      throw new NotFoundError('Event not found');
    }

    const updates: UpdateEventInput = {};

    if (raw.eventCode !== undefined) {
      const code = requireNonEmptyString(raw.eventCode, 'Event code');
      const codeOwner = this.eventRepo.findByCode(code);
      if (codeOwner && codeOwner.id !== id) {
        throw new ConflictError(`An event with event code "${code}" already exists`);
      }
      updates.eventCode = code;
    }
    if (raw.name !== undefined) {
      updates.name = requireNonEmptyString(raw.name, 'Event name');
    }
    if (raw.venue !== undefined) {
      updates.venue = requireNonEmptyString(raw.venue, 'Venue');
    }
    if (raw.category !== undefined) {
      updates.category = requireNonEmptyString(raw.category, 'Category').toLowerCase();
    }
    if (raw.dateTime !== undefined) {
      updates.dateTime = parseValidIsoDate(raw.dateTime, 'Date and time');
    }
    if (raw.ticketPrice !== undefined) {
      updates.ticketPrice = parseNonNegativeNumber(raw.ticketPrice, 'Ticket price');
    }
    if (raw.seatsAvailable !== undefined) {
      updates.seatsAvailable = parseNonNegativeInt(raw.seatsAvailable, 'Seats available');
    }

    return this.eventRepo.update(id, updates)!;
  }

  public deleteEvent(id: number): void {
    const deleted = this.eventRepo.delete(id);
    if (!deleted) {
      throw new NotFoundError('Event not found');
    }
  }

  public addSeats(id: number, seats: unknown): EventRecord {
    const seatsToAdd = parsePositiveInt(seats, 'Seats');
    const updated = this.eventRepo.addSeats(id, seatsToAdd);
    if (!updated) {
      throw new NotFoundError('Event not found');
    }
    return updated;
  }
}
