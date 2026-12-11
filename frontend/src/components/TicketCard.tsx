import { Calendar, MapPin, Minus, Plus, TicketCheck } from 'lucide-react';
import { motion } from 'motion/react';
import { useState } from 'react';
import { formatCurrency, formatEventDate } from '../lib/format';
import { motionScale, motionSpring } from '../lib/motion';
import type { EventItem } from '../types/api';

interface TicketCardProps {
  event: EventItem;
  isBooking: boolean;
  onBook: (eventId: string, tickets: number) => Promise<void>;
  onInspect?: (event: EventItem) => void;
}

const categoryAccentDot: Record<string, string> = {
  concert: 'bg-[#C2410C]',
  conference: 'bg-[#1D4ED8]',
  sports: 'bg-[#15803D]',
  theatre: 'bg-[#B45309]',
};

export function TicketCard({ event, isBooking, onBook, onInspect }: TicketCardProps) {
  const [ticketCount, setTicketCount] = useState(1);

  const hasStarted = new Date(event.dateTime).getTime() <= Date.now();
  const isSoldOut = event.seatsAvailable <= 0;
  const isDisabled = isSoldOut || hasStarted || isBooking;
  const isLowSeats = !isSoldOut && event.seatsAvailable <= 10;

  const maxSelectable = Math.max(1, event.seatsAvailable);
  const clampedCount = Math.min(ticketCount, maxSelectable);

  const dotClass =
    categoryAccentDot[event.category.toLowerCase()] ?? 'bg-[#57534E]';

  let buttonLabel = 'Book tickets';
  if (isBooking) buttonLabel = 'Booking...';
  else if (hasStarted) buttonLabel = 'Event started';
  else if (isSoldOut) buttonLabel = 'Sold out';

  return (
    <article className="flex flex-col justify-between overflow-hidden rounded-2xl border border-[rgba(28,25,23,0.11)] bg-[#FDFBF7] shadow-[0_1px_3px_rgba(28,25,23,0.04)] transition-shadow hover:shadow-[0_6px_20px_rgba(28,25,23,0.06)]">
      <div className="p-5 sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <span className="inline-flex items-center gap-2 text-xs font-medium text-[#57534E]">
            <span className={`h-2 w-2 rounded-full ${dotClass}`} aria-hidden="true" />
            <span className="capitalize">{event.category}</span>
          </span>
          <span className="font-mono-tabular rounded border border-[rgba(28,25,23,0.1)] bg-[#EFE9DF]/70 px-2 py-0.5 text-xs text-[#57534E]">
            {event.eventCode}
          </span>
        </div>

        <h2 className="mt-3 text-xl font-semibold leading-snug tracking-tight text-[#1C1917]">
          {onInspect ? (
            <button
              type="button"
              onClick={() => onInspect(event)}
              className="text-left transition-colors hover:text-[#C2410C]"
            >
              {event.name}
            </button>
          ) : (
            event.name
          )}
        </h2>

        <dl className="mt-4 space-y-2 text-sm text-[#57534E]">
          <div className="flex items-start gap-2.5">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#78716C]" strokeWidth={1.5} />
            <dd>{event.venue}</dd>
          </div>
          <div className="flex items-start gap-2.5">
            <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-[#78716C]" strokeWidth={1.5} />
            <dd className="tabular-nums">{formatEventDate(event.dateTime)}</dd>
          </div>
        </dl>
      </div>

      <div className="ticket-perforation bg-[#EFE9DF]/35 px-5 py-4 sm:px-6">
        <div className="flex items-baseline justify-between gap-2">
          <div>
            <p className="text-xs text-[#78716C]">Ticket price</p>
            <p className="font-mono-tabular text-xl font-medium text-[#1C1917]">
              {formatCurrency(event.ticketPrice)}
            </p>
          </div>

          <div className="text-right">
            <p className="text-xs text-[#78716C]">Availability</p>
            <p
              className={`font-mono-tabular text-sm font-medium ${
                isSoldOut
                  ? 'text-[#B91C1C]'
                  : isLowSeats
                    ? 'text-[#B45309]'
                    : 'text-[#15803D]'
              }`}
            >
              {isSoldOut ? '0 seats left' : `${event.seatsAvailable} seats left`}
            </p>
          </div>
        </div>

        <div className="mt-4 flex items-center gap-3">
          <div
            className="inline-flex h-10 items-center rounded-lg border border-[rgba(28,25,23,0.14)] bg-[#FDFBF7]"
            role="group"
            aria-label={`Ticket quantity for ${event.name}`}
          >
            <button
              type="button"
              aria-label={`Decrease tickets for ${event.name}`}
              disabled={isDisabled || clampedCount <= 1}
              onClick={() => setTicketCount((c) => Math.max(1, c - 1))}
              className="flex h-full w-9 items-center justify-center text-[#57534E] transition-colors hover:text-[#1C1917] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Minus className="h-3.5 w-3.5" strokeWidth={1.75} />
            </button>
            <span
              className="font-mono-tabular w-8 text-center text-sm font-medium text-[#1C1917]"
              aria-live="polite"
            >
              {isSoldOut ? 0 : clampedCount}
            </span>
            <button
              type="button"
              aria-label={`Increase tickets for ${event.name}`}
              disabled={isDisabled || clampedCount >= maxSelectable}
              onClick={() => setTicketCount((c) => Math.min(maxSelectable, c + 1))}
              className="flex h-full w-9 items-center justify-center text-[#57534E] transition-colors hover:text-[#1C1917] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Plus className="h-3.5 w-3.5" strokeWidth={1.75} />
            </button>
          </div>

          <motion.button
            type="button"
            disabled={isDisabled}
            whileTap={isDisabled ? undefined : { transform: `scale(${motionScale.press})` }}
            transition={motionSpring.press}
            onClick={() => void onBook(event.id, clampedCount)}
            className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-lg bg-[#C2410C] px-4 text-sm font-medium text-white transition-colors hover:bg-[#9A3412] disabled:cursor-not-allowed disabled:bg-[#E7E5E4] disabled:text-[#78716C]"
          >
            <TicketCheck className="h-4 w-4" strokeWidth={1.75} />
            <span>{buttonLabel}</span>
          </motion.button>
        </div>

        {!isDisabled && (
          <p className="font-mono-tabular mt-2 text-right text-xs text-[#78716C]">
            Total: {formatCurrency(event.ticketPrice * clampedCount)}
          </p>
        )}
      </div>
    </article>
  );
}
