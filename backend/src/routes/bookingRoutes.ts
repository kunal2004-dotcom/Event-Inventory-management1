import { Router, type RequestHandler } from 'express';
import type { BookingController } from '../controllers/bookingController';
import { asyncHandler } from '../utils/asyncHandler';

export interface BookingRouterDependencies {
  controller: BookingController;
  authenticate: RequestHandler;
}

export function createBookingRouter({
  controller,
  authenticate,
}: BookingRouterDependencies): Router {
  const router = Router();
  router.use(authenticate);

  router.get('/me', asyncHandler(controller.myBookings));
  router.post('/:id/cancel', asyncHandler(controller.cancel));

  return router;
}
