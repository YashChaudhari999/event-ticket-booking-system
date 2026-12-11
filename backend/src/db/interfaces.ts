import type {
  Booking,
  BookingWithEvent,
  CreateBookingInput,
  CreateEventInput,
  CreateUserInput,
  Event,
  EventSearchFilters,
  UpdateEventInput,
  User,
} from '../types/domain';

export interface IUserRepository {
  create(input: CreateUserInput): Promise<User>;
  findByEmail(email: string): Promise<User | null>;
  findById(id: string): Promise<User | null>;
}

export interface IEventRepository {
  create(input: CreateEventInput): Promise<Event>;
  findById(id: string): Promise<Event | null>;
  findByCode(eventCode: string): Promise<Event | null>;
  findUpcoming(now: Date): Promise<Event[]>;
  findAll(): Promise<Event[]>;
  search(filters: EventSearchFilters, now: Date): Promise<Event[]>;
  update(id: string, input: UpdateEventInput): Promise<Event | null>;
  delete(id: string): Promise<boolean>;
  addSeats(id: string, seats: number): Promise<Event | null>;
  decrementSeatsIfAvailable(id: string, tickets: number): Promise<Event | null>;
}

export interface IBookingRepository {
  create(input: CreateBookingInput): Promise<Booking>;
  findById(id: string): Promise<Booking | null>;
  findByUserId(userId: string): Promise<BookingWithEvent[]>;
  markCancelled(id: string): Promise<Booking | null>;
}

export interface ITransactionContext {
  users: IUserRepository;
  events: IEventRepository;
  bookings: IBookingRepository;
}

export interface IDatabaseAdapter extends ITransactionContext {
  readonly dialect: 'sqlite' | 'postgresql';
  initialize(): Promise<void>;
  close(): Promise<void>;
  healthCheck(): Promise<boolean>;
  runInTransaction<T>(fn: (tx: ITransactionContext) => Promise<T>): Promise<T>;
}
