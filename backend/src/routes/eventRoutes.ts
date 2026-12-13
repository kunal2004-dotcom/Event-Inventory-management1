import { Router, type RequestHandler } from 'express';
import type { BookingController } from '../controllers/bookingController';
import type { EventController } from '../controllers/eventController';
import { asyncHandler } from '../utils/asyncHandler';

export interface EventRouterDependencies {
  controller: EventController;
  bookingController: BookingController;
  authenticate: RequestHandler;
  requireAdmin: RequestHandler;
}

export function createEventRouter({
  controller,
  bookingController,
  authenticate,
  requireAdmin,
}: EventRouterDependencies): Router {
  const router = Router();

  router.use(authenticate);

  router.get('/', asyncHandler(controller.listUpcoming));
  router.get('/search', asyncHandler(controller.search));
  router.post('/', requireAdmin, asyncHandler(controller.create));
  router.put('/:id', requireAdmin, asyncHandler(controller.update));
  router.delete('/:id', requireAdmin, asyncHandler(controller.remove));
  router.post('/:id/add-seats', requireAdmin, asyncHandler(controller.addSeats));
  router.post('/:id/book', asyncHandler(bookingController.bookEvent));

  return router;
}
