import type { IDatabaseAdapter } from '../db/interfaces';
import { roundCurrency } from '../db/mappers';
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from '../errors/AppError';
import type { Booking, BookingWithEvent } from '../types/domain';

export interface BookingOutcome {
  booking: Booking;
  seatsAvailable: number;
}

/**
 * Coordinates transactional ticket booking, historical price snapshotting, and cancellations.
 */
export class BookingService {
  constructor(
    private readonly db: IDatabaseAdapter,
    private readonly now: () => Date = () => new Date()
  ) {}

  public async bookTickets(
    userId: string,
    eventId: string,
    tickets: number
  ): Promise<BookingOutcome> {
    if (!Number.isInteger(tickets) || tickets < 1) {
      throw new ValidationError('tickets must be a whole number of at least 1');
    }

    return this.db.runInTransaction(async (tx) => {
      const event = await tx.events.findById(eventId);
      if (!event) {
        throw new NotFoundError('Event not found');
      }

      if (event.dateTime.getTime() <= this.now().getTime()) {
        throw new ValidationError(
          'Cannot book tickets for an event that has already started or passed'
        );
      }

      const updatedEvent = await tx.events.decrementSeatsIfAvailable(eventId, tickets);
      if (!updatedEvent) {
        throw new ConflictError(
          event.seatsAvailable === 0
            ? 'This event is sold out'
            : `Insufficient seats available: requested ${tickets}, available ${event.seatsAvailable}`
        );
      }

      const totalPrice = roundCurrency(event.ticketPrice * tickets);
      const booking = await tx.bookings.create({
        userId,
        eventId,
        tickets,
        totalPrice,
      });

      return {
        booking,
        seatsAvailable: updatedEvent.seatsAvailable,
      };
    });
  }

  public async listUserBookings(userId: string): Promise<BookingWithEvent[]> {
    return this.db.bookings.findByUserId(userId);
  }

  public async cancelBooking(userId: string, bookingId: string): Promise<BookingOutcome> {
    return this.db.runInTransaction(async (tx) => {
      const booking = await tx.bookings.findById(bookingId);
      if (!booking) {
        throw new NotFoundError('Booking not found');
      }

      if (booking.userId !== userId) {
        throw new ForbiddenError('Only the user who made this booking can cancel it');
      }

      if (booking.status === 'cancelled') {
        throw new ConflictError('Booking has already been cancelled');
      }

      const event = await tx.events.findById(booking.eventId);
      if (!event) {
        throw new NotFoundError('Associated event not found');
      }

      if (event.dateTime.getTime() <= this.now().getTime()) {
        throw new ValidationError('Cannot cancel a booking after the event has started');
      }

      const cancelledBooking = await tx.bookings.markCancelled(bookingId);
      if (!cancelledBooking) {
        throw new ConflictError('Booking has already been cancelled');
      }

      const updatedEvent = await tx.events.addSeats(booking.eventId, booking.tickets);
      return {
        booking: cancelledBooking,
        seatsAvailable: updatedEvent?.seatsAvailable ?? 0,
      };
    });
  }
}
