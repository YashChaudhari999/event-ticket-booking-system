import { Calendar, MapPin, Minus, Plus, TicketCheck, X } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { useEffect, useState } from 'react';
import { formatCurrency, formatEventDate } from '../lib/format';
import { motionScale, motionSpring, motionTween } from '../lib/motion';
import type { EventItem } from '../types/api';

interface EventDetailModalProps {
  event: EventItem;
  isBooking: boolean;
  onBook: (eventId: string, tickets: number) => Promise<void>;
  onClose: () => void;
}

export function EventDetailModal({
  event,
  isBooking,
  onBook,
  onClose,
}: EventDetailModalProps) {
  const [tickets, setTickets] = useState(1);
  const shouldReduceMotion = useReducedMotion();

  const hasStarted = new Date(event.dateTime).getTime() <= Date.now();
  const isSoldOut = event.seatsAvailable <= 0;
  const isDisabled = isSoldOut || hasStarted || isBooking;
  const maxSelectable = Math.max(1, event.seatsAvailable);
  const clamped = Math.min(tickets, maxSelectable);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C1917]/45 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-labelledby="event-detail-title"
        onClick={(e) => e.stopPropagation()}
        initial={
          shouldReduceMotion
            ? { opacity: 0 }
            : { opacity: 0, transform: `scale(${motionScale.dialog})` }
        }
        animate={{ opacity: 1, transform: 'scale(1)' }}
        exit={{ opacity: 0, transition: motionTween.dismiss }}
        transition={motionSpring.dialog}
        className="w-full max-w-lg overflow-hidden rounded-2xl border border-[rgba(28,25,23,0.14)] bg-[#FDFBF7] shadow-[0_20px_50px_rgba(28,25,23,0.18)]"
      >
        <div className="flex items-start justify-between gap-4 border-b border-[rgba(28,25,23,0.09)] px-6 py-5">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono-tabular rounded border border-[rgba(28,25,23,0.12)] bg-[#EFE9DF] px-2 py-0.5 text-xs text-[#57534E]">
                {event.eventCode}
              </span>
              <span className="text-xs capitalize text-[#78716C]">{event.category}</span>
            </div>
            <h2
              id="event-detail-title"
              className="mt-2 text-2xl font-semibold leading-snug text-[#1C1917]"
            >
              {event.name}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close event details"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[rgba(28,25,23,0.12)] text-[#57534E] transition-colors hover:bg-[#EFE9DF] hover:text-[#1C1917]"
          >
            <X className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>

        <div className="space-y-4 px-6 py-5">
          <dl className="space-y-2.5 text-sm text-[#57534E]">
            <div className="flex items-start gap-2.5">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#78716C]" strokeWidth={1.5} />
              <dd>{event.venue}</dd>
            </div>
            <div className="flex items-start gap-2.5">
              <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-[#78716C]" strokeWidth={1.5} />
              <dd className="tabular-nums">{formatEventDate(event.dateTime)}</dd>
            </div>
          </dl>

          <div className="rounded-xl border border-[rgba(28,25,23,0.1)] bg-[#F7F4EE]/70 p-4">
            <div className="flex items-baseline justify-between">
              <span className="text-xs text-[#78716C]">Remaining seats</span>
              <span
                className={`font-mono-tabular text-sm font-medium ${
                  isSoldOut
                    ? 'text-[#B91C1C]'
                    : event.seatsAvailable <= 10
                      ? 'text-[#B45309]'
                      : 'text-[#15803D]'
                }`}
              >
                {isSoldOut ? 'Sold out' : `${event.seatsAvailable} seats available`}
              </span>
            </div>

            <div className="mt-3 flex items-baseline justify-between border-t border-[rgba(28,25,23,0.08)] pt-3">
              <div>
                <p className="text-xs text-[#78716C]">Transparent total</p>
                <p className="text-xs text-[#57534E]">
                  {formatCurrency(event.ticketPrice)} × {clamped} · No hidden fees
                </p>
              </div>
              <p className="font-mono-tabular text-xl font-medium text-[#1C1917]">
                {formatCurrency(event.ticketPrice * clamped)}
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 border-t border-[rgba(28,25,23,0.09)] bg-[#EFE9DF]/45 px-6 py-4">
          <div className="inline-flex h-10 items-center rounded-lg border border-[rgba(28,25,23,0.14)] bg-[#FDFBF7]">
            <button
              type="button"
              aria-label="Decrease detail tickets"
              disabled={isDisabled || clamped <= 1}
              onClick={() => setTickets((c) => Math.max(1, c - 1))}
              className="flex h-full w-9 items-center justify-center text-[#57534E] disabled:opacity-40"
            >
              <Minus className="h-3.5 w-3.5" strokeWidth={1.75} />
            </button>
            <span className="font-mono-tabular w-8 text-center text-sm font-medium text-[#1C1917]">
              {isSoldOut ? 0 : clamped}
            </span>
            <button
              type="button"
              aria-label="Increase detail tickets"
              disabled={isDisabled || clamped >= maxSelectable}
              onClick={() => setTickets((c) => Math.min(maxSelectable, c + 1))}
              className="flex h-full w-9 items-center justify-center text-[#57534E] disabled:opacity-40"
            >
              <Plus className="h-3.5 w-3.5" strokeWidth={1.75} />
            </button>
          </div>

          <motion.button
            type="button"
            disabled={isDisabled}
            whileTap={isDisabled ? undefined : { transform: `scale(${motionScale.press})` }}
            transition={motionSpring.press}
            onClick={() => void onBook(event.id, clamped)}
            className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-lg bg-[#C2410C] px-4 text-sm font-medium text-white transition-colors hover:bg-[#9A3412] disabled:cursor-not-allowed disabled:bg-[#E7E5E4] disabled:text-[#78716C]"
          >
            <TicketCheck className="h-4 w-4" strokeWidth={1.75} />
            <span>
              {isBooking
                ? 'Booking...'
                : hasStarted
                  ? 'Event started'
                  : isSoldOut
                    ? 'Sold out'
                    : `Book ${clamped} ${clamped === 1 ? 'ticket' : 'tickets'}`}
            </span>
          </motion.button>
        </div>
      </motion.div>
    </div>
  );
}
