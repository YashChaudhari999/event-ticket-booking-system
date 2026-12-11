import type { IEventRepository } from '../db/interfaces';
import { ConflictError, NotFoundError, ValidationError } from '../errors/AppError';
import type {
  CreateEventInput,
  Event,
  EventSearchFilters,
  UpdateEventInput,
} from '../types/domain';

/**
 * Encapsulates event catalog business rules: unique event codes, upcoming filtering,
 * search validation, and seat inventory management.
 */
export class EventService {
  constructor(
    private readonly events: IEventRepository,
    private readonly now: () => Date = () => new Date()
  ) {}

  public async createEvent(input: CreateEventInput): Promise<Event> {
    const existing = await this.events.findByCode(input.eventCode);
    if (existing) {
      throw new ConflictError(`Event code '${input.eventCode.trim()}' already exists`);
    }
    return this.events.create(input);
  }

  public async listUpcomingEvents(includePast = false): Promise<Event[]> {
    if (includePast) {
      return this.events.findAll();
    }
    return this.events.findUpcoming(this.now());
  }

  public async getEventById(id: string): Promise<Event> {
    const event = await this.events.findById(id);
    if (!event) {
      throw new NotFoundError('Event not found');
    }
    return event;
  }

  public async searchEvents(filters: EventSearchFilters): Promise<Event[]> {
    if (
      filters.minPrice !== undefined &&
      filters.maxPrice !== undefined &&
      filters.minPrice > filters.maxPrice
    ) {
      throw new ValidationError('minPrice cannot exceed maxPrice');
    }

    if (
      filters.startDate !== undefined &&
      filters.endDate !== undefined &&
      filters.startDate.getTime() > filters.endDate.getTime()
    ) {
      throw new ValidationError('startDate cannot be after endDate');
    }

    return this.events.search(filters, this.now());
  }

  public async updateEvent(id: string, input: UpdateEventInput): Promise<Event> {
    const existing = await this.events.findById(id);
    if (!existing) {
      throw new NotFoundError('Event not found');
    }

    if (input.eventCode !== undefined) {
      const normalizedNewCode = input.eventCode.trim();
      if (normalizedNewCode !== existing.eventCode) {
        const collision = await this.events.findByCode(normalizedNewCode);
        if (collision && collision.id !== id) {
          throw new ConflictError(`Event code '${normalizedNewCode}' already exists`);
        }
      }
    }

    const updated = await this.events.update(id, input);
    if (!updated) {
      throw new NotFoundError('Event not found');
    }
    return updated;
  }

  public async deleteEvent(id: string): Promise<void> {
    const deleted = await this.events.delete(id);
    if (!deleted) {
      throw new NotFoundError('Event not found');
    }
  }

  public async addSeats(id: string, seats: number): Promise<Event> {
    if (!Number.isInteger(seats) || seats < 1) {
      throw new ValidationError('seats must be a whole number of at least 1');
    }

    const updated = await this.events.addSeats(id, seats);
    if (!updated) {
      throw new NotFoundError('Event not found');
    }
    return updated;
  }
}
