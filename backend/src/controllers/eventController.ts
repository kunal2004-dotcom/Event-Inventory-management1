import type { Request, Response } from 'express';
import type { EventService } from '../services/eventService';
import { parseRouteId } from '../utils/validation';

export class EventController {
  constructor(private readonly eventService: EventService) {}

  public create = async (req: Request, res: Response): Promise<void> => {
    const event = this.eventService.createEvent((req.body ?? {}) as Record<string, unknown>);
    res.status(201).json(event);
  };

  public listUpcoming = async (_req: Request, res: Response): Promise<void> => {
    const events = this.eventService.getUpcomingEvents();
    res.status(200).json(events);
  };

  public search = async (req: Request, res: Response): Promise<void> => {
    const events = this.eventService.searchEvents(req.query as Record<string, unknown>);
    res.status(200).json(events);
  };

  public update = async (req: Request, res: Response): Promise<void> => {
    const id = parseRouteId(req.params.id, 'event');
    const updated = this.eventService.updateEvent(id, (req.body ?? {}) as Record<string, unknown>);
    res.status(200).json(updated);
  };

  public remove = async (req: Request, res: Response): Promise<void> => {
    const id = parseRouteId(req.params.id, 'event');
    this.eventService.deleteEvent(id);
    res.status(200).json({ message: 'Event deleted successfully' });
  };

  public addSeats = async (req: Request, res: Response): Promise<void> => {
    const id = parseRouteId(req.params.id, 'event');
    const updated = this.eventService.addSeats(id, req.body?.seats);
    res.status(200).json(updated);
  };
}
