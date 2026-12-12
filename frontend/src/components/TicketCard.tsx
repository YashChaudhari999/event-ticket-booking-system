import { Calendar, ChevronRight, MapPin, Minus, Plus, TicketCheck } from 'lucide-react';
import { useState } from 'react';
import { formatCurrency, formatEventDate, getDateBadgeParts } from '../lib/format';
import type { EventItem } from '../types/api';
import { AnimatedNumber } from './AnimatedNumber';

interface TicketCardProps {
  event: EventItem;
  isBooking: boolean;
  onBook: (eventId: string, tickets: number) => Promise<void>;
  onInspect?: (event: EventItem) => void;
}

const categoryAccentBar: Record<string, string> = {
  concert: 'bg-[#026CDF]',
  conference: 'bg-[#0F766E]',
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
  const dateParts = getDateBadgeParts(event.dateTime);
  const availabilityPercent = isSoldOut
    ? 0
    : Math.min(100, Math.max(6, Math.round((event.seatsAvailable / 100) * 100)));
  const availabilityBarTone = isSoldOut
    ? 'bg-[#DC2626]'
    : isLowSeats
      ? 'bg-[#D97706]'
      : 'bg-[#026CDF]';

  const barClass =
    categoryAccentBar[event.category.toLowerCase()] ?? 'bg-[#091936]';

  let buttonLabel = 'Book tickets';
  if (isBooking) buttonLabel = 'Booking...';
  else if (hasStarted) buttonLabel = 'Event started';
  else if (isSoldOut) buttonLabel = 'Sold out';

  return (
    <article className="flex flex-col justify-between overflow-clip rounded-xl border border-[#DCE2EC] bg-white shadow-[0_1px_3px_rgba(2,16,36,0.05)] transition-shadow duration-200 hover:shadow-[0_10px_28px_rgba(2,16,36,0.09)]">
      <div>
        <div className={`h-1.5 w-full ${barClass}`} aria-hidden="true" />
        <div className="p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-lg border border-[#DCE2EC] bg-[#F0F3F8] text-center">
                <span className="text-[10px] font-bold tracking-wider text-[#026CDF]">
                  {dateParts.month}
                </span>
                <span className="font-mono-tabular text-base font-bold leading-tight text-[#12161F]">
                  {dateParts.day}
                </span>
              </div>

              <div>
                <span className="inline-block text-xs font-semibold capitalize text-[#026CDF]">
                  {event.category}
                </span>
                <p className="font-mono-tabular text-xs text-[#64748B]">{event.eventCode}</p>
              </div>
            </div>

            {isSoldOut ? (
              <span className="rounded bg-[#DC2626]/10 px-2 py-0.5 text-xs font-semibold text-[#DC2626]">
                Sold out
              </span>
            ) : isLowSeats ? (
              <span className="rounded bg-[#B45309]/10 px-2 py-0.5 text-xs font-semibold text-[#B45309]">
                Selling fast
              </span>
            ) : null}
          </div>

          <h2 className="mt-4 text-lg font-bold leading-snug tracking-tight text-[#12161F]">
            {onInspect ? (
              <button
                type="button"
                onClick={() => onInspect(event)}
                className="group inline-flex items-start gap-1 text-left transition-colors hover:text-[#026CDF]"
              >
                <span>{event.name}</span>
                <ChevronRight
                  className="mt-1 h-4 w-4 shrink-0 text-[#64748B] transition-transform group-hover:translate-x-0.5 group-hover:text-[#026CDF]"
                  strokeWidth={2}
                />
              </button>
            ) : (
              event.name
            )}
          </h2>

          <dl className="mt-3 space-y-1.5 text-sm text-[#475569]">
            <div className="flex items-start gap-2">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#64748B]" strokeWidth={1.75} />
              <dd>{event.venue}</dd>
            </div>
            <div className="flex items-start gap-2">
              <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-[#64748B]" strokeWidth={1.75} />
              <dd className="tabular-nums">{formatEventDate(event.dateTime)}</dd>
            </div>
          </dl>
        </div>
      </div>

      <div className="border-t border-[#DCE2EC] bg-[#F8FAFC] px-5 py-4">
        <div className="flex items-baseline justify-between gap-2">
          <div>
            <p className="text-xs text-[#64748B]">Standard admission</p>
            <p className="font-mono-tabular text-lg font-bold text-[#12161F]">
              {formatCurrency(event.ticketPrice)}
            </p>
          </div>

          <div className="text-right">
            <p className="text-xs text-[#64748B]">Availability</p>
            <p
              className={`font-mono-tabular text-sm font-semibold ${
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
        </div>

        <div
          data-testid="availability-track"
          aria-hidden="true"
          className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-[#DCE2EC]/70"
        >
          <div
            data-testid="availability-fill"
            className={`h-full w-full rounded-full transition-transform duration-300 ease-[cubic-bezier(0.215,0.61,0.355,1)] motion-reduce:transition-none ${availabilityBarTone}`}
            style={{ transform: `translateX(-${100 - availabilityPercent}%)` }}
          />
        </div>

        <div className="mt-3.5 flex items-center gap-2.5">
          <div
            className="inline-flex h-10 items-center rounded-lg border border-[#DCE2EC] bg-white"
            role="group"
            aria-label={`Ticket quantity for ${event.name}`}
          >
            <button
              type="button"
              aria-label={`Decrease tickets for ${event.name}`}
              disabled={isDisabled || clampedCount <= 1}
              onClick={() => setTicketCount((c) => Math.max(1, c - 1))}
              className="flex h-full w-9 items-center justify-center text-[#475569] transition-colors hover:text-[#12161F] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Minus className="h-3.5 w-3.5" strokeWidth={2} />
            </button>
            <span
              className="font-mono-tabular w-8 text-center text-sm font-semibold text-[#12161F]"
              aria-live="polite"
            >
              {isSoldOut ? 0 : clampedCount}
            </span>
            <button
              type="button"
              aria-label={`Increase tickets for ${event.name}`}
              disabled={isDisabled || clampedCount >= maxSelectable}
              onClick={() => setTicketCount((c) => Math.min(maxSelectable, c + 1))}
              className="flex h-full w-9 items-center justify-center text-[#475569] transition-colors hover:text-[#12161F] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Plus className="h-3.5 w-3.5" strokeWidth={2} />
            </button>
          </div>

          <button
            type="button"
            disabled={isDisabled}
            onClick={() => void onBook(event.id, clampedCount)}
            className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-lg bg-[#026CDF] px-4 text-sm font-semibold text-white transition-[background-color,transform] duration-100 hover:bg-[#0255B3] active:scale-[0.97] disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500 disabled:active:scale-100 motion-reduce:active:scale-100"
          >
            <TicketCheck className="h-4 w-4" strokeWidth={2} />
            <span>{buttonLabel}</span>
          </button>
        </div>

        {!isDisabled && (
          <p className="font-mono-tabular mt-2 text-right text-xs text-[#64748B]">
            Total:{' '}
            <AnimatedNumber
              value={event.ticketPrice * clampedCount}
              format={formatCurrency}
              className="font-semibold text-[#12161F]"
            />
          </p>
        )}
      </div>
    </article>
  );
}
