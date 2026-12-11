import type {
  Booking,
  BookingStatus,
  BookingWithEvent,
  Event,
  UpdateEventInput,
  User,
  UserRole,
} from '../types/domain';

export interface UserRow {
  id: string;
  name: string;
  email: string;
  password_hash: string;
  role: string;
  created_at: string | Date;
  updated_at: string | Date;
}

export interface EventRow {
  id: string;
  event_code: string;
  name: string;
  venue: string;
  category: string;
  date_time: string | Date;
  ticket_price: number | string;
  seats_available: number | string;
  created_at: string | Date;
  updated_at: string | Date;
}

export interface BookingRow {
  id: string;
  user_id: string;
  event_id: string;
  tickets: number | string;
  total_price: number | string;
  booked_at: string | Date;
  status: string;
  created_at: string | Date;
  updated_at: string | Date;
}

export interface BookingWithEventRow extends BookingRow {
  event_code: string | null;
  event_name: string | null;
  event_venue: string | null;
  event_category: string | null;
  event_date_time: string | Date | null;
  event_ticket_price: number | string | null;
}

export function roundCurrency(amount: number): number {
  return Math.round(amount * 100) / 100;
}

export function toDate(value: string | Date): Date {
  return value instanceof Date ? value : new Date(value);
}

export function mapUserRow(row: UserRow): User {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    passwordHash: row.password_hash,
    role: row.role as UserRole,
    createdAt: toDate(row.created_at),
    updatedAt: toDate(row.updated_at),
  };
}

export function mapEventRow(row: EventRow): Event {
  return {
    id: row.id,
    eventCode: row.event_code,
    name: row.name,
    venue: row.venue,
    category: row.category,
    dateTime: toDate(row.date_time),
    ticketPrice: roundCurrency(Number(row.ticket_price)),
    seatsAvailable: Number(row.seats_available),
    createdAt: toDate(row.created_at),
    updatedAt: toDate(row.updated_at),
  };
}

export function mapBookingRow(row: BookingRow): Booking {
  return {
    id: row.id,
    userId: row.user_id,
    eventId: row.event_id,
    tickets: Number(row.tickets),
    totalPrice: roundCurrency(Number(row.total_price)),
    bookedAt: toDate(row.booked_at),
    status: row.status as BookingStatus,
    createdAt: toDate(row.created_at),
    updatedAt: toDate(row.updated_at),
  };
}

export function mapBookingWithEventRow(row: BookingWithEventRow): BookingWithEvent {
  const base = mapBookingRow(row);
  const event =
    row.event_name !== null &&
    row.event_code !== null &&
    row.event_venue !== null &&
    row.event_category !== null &&
    row.event_date_time !== null &&
    row.event_ticket_price !== null
      ? {
          id: row.event_id,
          eventCode: row.event_code,
          name: row.event_name,
          venue: row.event_venue,
          category: row.event_category,
          dateTime: toDate(row.event_date_time),
          ticketPrice: roundCurrency(Number(row.event_ticket_price)),
        }
      : null;

  return {
    ...base,
    event,
  };
}

export function isUniqueConstraintError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const err = error as { code?: string; message?: string };
  if (err.code === '23505' || err.code === 'SQLITE_CONSTRAINT_UNIQUE' || err.code === 'SQLITE_CONSTRAINT_PRIMARYKEY') {
    return true;
  }
  if (typeof err.message === 'string' && err.message.toLowerCase().includes('unique constraint')) {
    return true;
  }
  return false;
}

export interface ResolvedEventUpdate {
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  dateTime: Date;
  ticketPrice: number;
  seatsAvailable: number;
}

/**
 * Merges partial event update fields onto an existing database row uniformly across dialects.
 */
export function resolveEventUpdateValues(
  existing: EventRow,
  input: UpdateEventInput
): ResolvedEventUpdate {
  return {
    eventCode: input.eventCode !== undefined ? input.eventCode.trim() : existing.event_code,
    name: input.name !== undefined ? input.name.trim() : existing.name,
    venue: input.venue !== undefined ? input.venue.trim() : existing.venue,
    category: input.category !== undefined ? input.category.trim() : existing.category,
    dateTime: input.dateTime !== undefined ? input.dateTime : toDate(existing.date_time),
    ticketPrice:
      input.ticketPrice !== undefined
        ? roundCurrency(input.ticketPrice)
        : roundCurrency(Number(existing.ticket_price)),
    seatsAvailable:
      input.seatsAvailable !== undefined
        ? input.seatsAvailable
        : Number(existing.seats_available),
  };
}
