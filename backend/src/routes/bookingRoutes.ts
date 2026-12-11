import { Router } from 'express';
import { UnauthorizedError } from '../errors/AppError';
import { asyncHandler } from '../middleware/authMiddleware';
import type { BookingService } from '../services/bookingService';

export function createBookingRouter(bookingService: BookingService): Router {
  const router = Router();

  router.get(
    '/me',
    asyncHandler(async (req, res) => {
      if (!req.auth) throw new UnauthorizedError();
      const bookings = await bookingService.listUserBookings(req.auth.id);
      res.status(200).json({ bookings });
    })
  );

  router.post(
    '/:id/cancel',
    asyncHandler(async (req, res) => {
      if (!req.auth) throw new UnauthorizedError();
      const bookingId = String(req.params.id);
      const outcome = await bookingService.cancelBooking(req.auth.id, bookingId);
      res.status(200).json(outcome);
    })
  );

  return router;
}
