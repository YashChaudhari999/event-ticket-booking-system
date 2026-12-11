import { z } from 'zod';
import { ValidationError } from '../errors/AppError';

const validDateSchema = z
  .union([z.string().trim().min(1), z.date()])
  .transform((val) => (val instanceof Date ? val : new Date(val)))
  .refine((date) => !Number.isNaN(date.getTime()), {
    message: 'Please provide a valid ISO date and time',
  });

const optionalQueryNumber = z
  .union([z.string(), z.number()])
  .optional()
  .transform((val, ctx) => {
    if (val === undefined || val === '') return undefined;
    const parsed = Number(val);
    if (!Number.isFinite(parsed) || parsed < 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Price filter must be a non-negative finite number',
      });
      return z.NEVER;
    }
    return parsed;
  });

const optionalQueryDate = z
  .string()
  .trim()
  .optional()
  .transform((val, ctx) => {
    if (!val) return undefined;
    const parsed = new Date(val);
    if (Number.isNaN(parsed.getTime())) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Date filter must be a valid date string',
      });
      return z.NEVER;
    }
    return parsed;
  });

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
  email: z.string().trim().email('Please provide a valid email address').max(255),
  password: z
    .string()
    .min(6, 'Password must be at least 6 characters')
    .max(128, 'Password must be at most 128 characters'),
});

export const loginSchema = z.object({
  email: z.string().trim().email('Please provide a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

export const createEventSchema = z.object({
  eventCode: z.string().trim().min(2, 'Event code is required').max(40),
  name: z.string().trim().min(2, 'Event name is required').max(160),
  venue: z.string().trim().min(2, 'Venue is required').max(200),
  category: z.string().trim().min(2, 'Category is required').max(60),
  dateTime: validDateSchema,
  ticketPrice: z.number().finite().min(0, 'Ticket price cannot be negative'),
  seatsAvailable: z.number().int('Seats available must be a whole number').min(0),
});

export const updateEventSchema = z
  .object({
    eventCode: z.string().trim().min(2).max(40).optional(),
    name: z.string().trim().min(2).max(160).optional(),
    venue: z.string().trim().min(2).max(200).optional(),
    category: z.string().trim().min(2).max(60).optional(),
    dateTime: validDateSchema.optional(),
    ticketPrice: z.number().finite().min(0).optional(),
    seatsAvailable: z.number().int('Seats available must be a whole number').min(0).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one event field must be provided to update',
  });

export const eventSearchQuerySchema = z.object({
  name: z.string().trim().optional(),
  venue: z.string().trim().optional(),
  category: z.string().trim().optional(),
  startDate: optionalQueryDate,
  endDate: optionalQueryDate,
  minPrice: optionalQueryNumber,
  maxPrice: optionalQueryNumber,
  includePast: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => (v === undefined ? undefined : v === 'true')),
});

export const bookTicketsSchema = z.object({
  tickets: z
    .number({ invalid_type_error: 'tickets must be a whole number' })
    .int('tickets must be a whole number')
    .min(1, 'tickets must be at least 1'),
});

export const addSeatsSchema = z.object({
  seats: z
    .number({ invalid_type_error: 'seats must be a whole number' })
    .int('seats must be a whole number')
    .min(1, 'seats must be at least 1'),
});

/**
 * Validates raw request data against a Zod schema and throws a formatted ValidationError on failure.
 */
export function parseWithSchema<Output, Def extends z.ZodTypeDef = z.ZodTypeDef, Input = Output>(
  schema: z.ZodType<Output, Def, Input>,
  data: unknown
): Output {
  const result = schema.safeParse(data);
  if (!result.success) {
    const issues = result.error.issues.map((issue) => ({
      path: issue.path.join('.'),
      message: issue.message,
    }));
    const firstMessage = issues[0]?.message ?? 'Invalid request payload';
    throw new ValidationError(firstMessage, issues);
  }
  return result.data;
}
