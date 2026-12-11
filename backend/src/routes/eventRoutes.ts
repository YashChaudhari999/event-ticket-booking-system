import { Router } from 'express';
import { asyncHandler, requireRole } from '../middleware/authMiddleware';
import type { EventService } from '../services/eventService';
import {
  createEventSchema,
  eventSearchQuerySchema,
  parseWithSchema,
  updateEventSchema,
} from '../validation/schemas';

export function createEventRouter(eventService: EventService): Router {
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

  return router;
}
