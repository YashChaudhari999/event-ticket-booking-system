import { Router } from 'express';
import { UnauthorizedError } from '../errors/AppError';
import { asyncHandler, requireRole } from '../middleware/authMiddleware';
import type { BookingService } from '../services/bookingService';
import type { EventService } from '../services/eventService';
import {
  addSeatsSchema,
  bookTicketsSchema,
  createEventSchema,
  eventSearchQuerySchema,
  parseWithSchema,
  updateEventSchema,
} from '../validation/schemas';

export function createEventRouter(
  eventService: EventService,
  bookingService: BookingService
): Router {
  const router = Router();

  // Register /search before /:id routes to avoid parameter collision.
  router.get(
    '/search',
    asyncHandler(async (req, res) => {
      const filters = parseWithSchema(eventSearchQuerySchema, req.query);
      const events = await eventService.searchEvents(filters);
      res.status(200).json({ events });
    })
  );

  router.get(
    '/',
    asyncHandler(async (req, res) => {
      const includePast = req.query.includePast === 'true';
      const events = await eventService.listUpcomingEvents(includePast);
      res.status(200).json({ events });
    })
  );

  router.get(
    '/:id',
    asyncHandler(async (req, res) => {
      const event = await eventService.getEventById(String(req.params.id));
      res.status(200).json({ event });
    })
  );

  router.post(
    '/',
    requireRole('admin'),
    asyncHandler(async (req, res) => {
      const input = parseWithSchema(createEventSchema, req.body);
      const event = await eventService.createEvent(input);
      res.status(201).json({ event });
    })
  );

  router.put(
    '/:id',
    requireRole('admin'),
    asyncHandler(async (req, res) => {
      const eventId = String(req.params.id);
      const input = parseWithSchema(updateEventSchema, req.body);
      const event = await eventService.updateEvent(eventId, input);
      res.status(200).json({ event });
    })
  );

  router.delete(
    '/:id',
    requireRole('admin'),
    asyncHandler(async (req, res) => {
      const eventId = String(req.params.id);
      await eventService.deleteEvent(eventId);
      res.status(200).json({ message: 'Event deleted successfully', id: eventId });
    })
  );

  router.post(
    '/:id/book',
    asyncHandler(async (req, res) => {
      if (!req.auth) throw new UnauthorizedError();
      const eventId = String(req.params.id);
      const { tickets } = parseWithSchema(bookTicketsSchema, req.body);
      const outcome = await bookingService.bookTickets(req.auth.id, eventId, tickets);
      res.status(201).json(outcome);
    })
  );

  router.post(
    '/:id/add-seats',
    requireRole('admin'),
    asyncHandler(async (req, res) => {
      const eventId = String(req.params.id);
      const { seats } = parseWithSchema(addSeatsSchema, req.body);
      const event = await eventService.addSeats(eventId, seats);
      res.status(200).json({ event });
    })
  );

  return router;
}
