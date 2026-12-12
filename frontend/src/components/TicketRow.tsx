import { MapPin, Minus, Plus, TicketCheck } from 'lucide-react';
import { motion } from 'motion/react';
import { useState } from 'react';
import { formatCurrency, getDateBadgeParts } from '../lib/format';
import { motionScale, motionSpring } from '../lib/motion';
import type { EventItem } from '../types/api';

interface TicketRowProps {
  event: EventItem;
  isBooking: boolean;
  onBook: (eventId: string, tickets: number) => Promise<void>;
  onInspect?: (event: EventItem) => void;
}

export function TicketRow({ event, isBooking, onBook, onInspect }: TicketRowProps) {
  const [ticketCount, setTicketCount] = useState(1);

  const hasStarted = new Date(event.dateTime).getTime() <= Date.now();
  const isSoldOut = event.seatsAvailable <= 0;
  const isDisabled = isSoldOut || hasStarted || isBooking;
  const isLowSeats = !isSoldOut && event.seatsAvailable <= 10;

  const maxSelectable = Math.max(1, event.seatsAvailable);
  const clampedCount = Math.min(ticketCount, maxSelectable);
  const dateParts = getDateBadgeParts(event.dateTime);

  let buttonLabel = 'Book tickets';
  if (isBooking) buttonLabel = 'Booking...';
  else if (hasStarted) buttonLabel = 'Event started';
  else if (isSoldOut) buttonLabel = 'Sold out';

  return (
    <article
      data-testid={`event-row-${event.id}`}
      className="flex flex-col justify-between gap-4 rounded-xl border border-[#DCE2EC] bg-white p-4 shadow-[0_1px_2px_rgba(2,16,36,0.04)] transition-shadow hover:shadow-[0_6px_18px_rgba(2,16,36,0.08)] sm:flex-row sm:items-center sm:px-5"
    >
      <div className="flex min-w-0 flex-1 items-start gap-4 sm:items-center">
        <div className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-lg border border-[#DCE2EC] bg-[#F0F3F8] text-center">
          <span className="text-[10px] font-bold tracking-wider text-[#026CDF]">
            {dateParts.month}
          </span>
          <span className="font-mono-tabular text-lg font-bold leading-tight text-[#12161F]">
            {dateParts.day}
          </span>
        </div>

        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold capitalize text-[#026CDF]">
              {event.category}
            </span>
            <span className="font-mono-tabular rounded border border-[#DCE2EC] bg-[#F0F3F8] px-1.5 py-0.5 text-[11px] text-[#475569]">
              {event.eventCode}
            </span>
            <span className="font-mono-tabular text-xs text-[#64748B]">
              {dateParts.weekday} {dateParts.time}
            </span>
          </div>

          <h2 className="truncate text-base font-bold text-[#12161F]">
            {onInspect ? (
              <button
                type="button"
                onClick={() => onInspect(event)}
                className="text-left transition-colors hover:text-[#026CDF]"
              >
                {event.name}
              </button>
            ) : (
              event.name
            )}
          </h2>

          <p className="flex items-center gap-1.5 text-sm text-[#475569]">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-[#64748B]" strokeWidth={1.75} />
            <span className="truncate">{event.venue}</span>
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#DCE2EC] pt-3 sm:shrink-0 sm:border-t-0 sm:pt-0">
        <div className="sm:text-right">
          <p className="font-mono-tabular text-base font-bold text-[#12161F]">
            {formatCurrency(event.ticketPrice)}
          </p>
          <p
            className={`font-mono-tabular text-xs font-semibold ${
              isSoldOut
                ? 'text-[#DC2626]'
                : isLowSeats
                  ? 'text-[#B45309]'
                  : 'text-[#15803D]'
            }`}
          >
            {isSoldOut ? '0 seats left' : `${event.seatsAvailable} seats left`}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div
            className="inline-flex h-10 items-center rounded-lg border border-[#DCE2EC] bg-[#F8FAFC]"
            role="group"
            aria-label={`Ticket quantity for ${event.name}`}
          >
            <button
              type="button"
              aria-label={`Decrease tickets for ${event.name}`}
              disabled={isDisabled || clampedCount <= 1}
              onClick={() => setTicketCount((c) => Math.max(1, c - 1))}
              className="flex h-full w-8 items-center justify-center text-[#475569] disabled:opacity-40"
            >
              <Minus className="h-3.5 w-3.5" strokeWidth={2} />
            </button>
            <span className="font-mono-tabular w-7 text-center text-sm font-semibold text-[#12161F]">
              {isSoldOut ? 0 : clampedCount}
            </span>
            <button
              type="button"
              aria-label={`Increase tickets for ${event.name}`}
              disabled={isDisabled || clampedCount >= maxSelectable}
              onClick={() => setTicketCount((c) => Math.min(maxSelectable, c + 1))}
              className="flex h-full w-8 items-center justify-center text-[#475569] disabled:opacity-40"
            >
              <Plus className="h-3.5 w-3.5" strokeWidth={2} />
            </button>
          </div>

          <motion.button
            type="button"
            disabled={isDisabled}
            whileTap={isDisabled ? undefined : { transform: `scale(${motionScale.press})` }}
            transition={motionSpring.press}
            onClick={() => void onBook(event.id, clampedCount)}
            className="inline-flex h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-[#026CDF] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#0255B3] disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500"
          >
            <TicketCheck className="h-4 w-4" strokeWidth={2} />
            <span>{buttonLabel}</span>
          </motion.button>
        </div>
      </div>
    </article>
  );
}
