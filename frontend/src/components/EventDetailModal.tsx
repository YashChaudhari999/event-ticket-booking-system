import { Calendar, Clock, MapPin, Minus, Plus, ShieldCheck, TicketCheck, X } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { formatCountdown, formatCurrency, formatEventDate } from '../lib/format';
import { motionScale, motionSpring, motionTween } from '../lib/motion';
import type { EventItem } from '../types/api';
import { AnimatedNumber } from './AnimatedNumber';

interface EventDetailModalProps {
  event: EventItem;
  isBooking: boolean;
  onBook: (eventId: string, tickets: number) => Promise<void>;
  onClose: () => void;
}

const HOLD_WINDOW_SECONDS = 8 * 60;

export function EventDetailModal({
  event,
  isBooking,
  onBook,
  onClose,
}: EventDetailModalProps) {
  const [tickets, setTickets] = useState(1);
  const [holdSeconds, setHoldSeconds] = useState(HOLD_WINDOW_SECONDS);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const shouldReduceMotion = useReducedMotion();

  const hasStarted = new Date(event.dateTime).getTime() <= Date.now();
  const isSoldOut = event.seatsAvailable <= 0;
  const isDisabled = isSoldOut || hasStarted || isBooking;
  const maxSelectable = Math.max(1, event.seatsAvailable);
  const clamped = Math.min(tickets, maxSelectable);

  useEffect(() => {
    closeButtonRef.current?.focus();
  }, [event.id]);

  useEffect(() => {
    setHoldSeconds(HOLD_WINDOW_SECONDS);
    const timer = window.setInterval(() => {
      setHoldSeconds((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [event.id]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <motion.div
      initial={shouldReduceMotion ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={
        shouldReduceMotion
          ? undefined
          : { opacity: 0, pointerEvents: 'none', transition: motionTween.dismiss }
      }
      transition={shouldReduceMotion ? { duration: 0 } : motionTween.entrance}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#021024]/60 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-labelledby="event-detail-title"
        onClick={(e) => e.stopPropagation()}
        initial={
          shouldReduceMotion
            ? false
            : { opacity: 0, transform: `scale(${motionScale.dialog})` }
        }
        animate={{ opacity: 1, transform: 'scale(1)' }}
        exit={
          shouldReduceMotion ? undefined : { opacity: 0, transition: motionTween.dismiss }
        }
        transition={shouldReduceMotion ? { duration: 0 } : motionSpring.dialog}
        className="w-full max-w-lg overflow-clip rounded-2xl border border-[#DCE2EC] bg-white shadow-[0_24px_60px_rgba(2,16,36,0.28)]"
      >
        <div className="bg-[#091936] px-6 py-5 text-white">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono-tabular rounded bg-[#026CDF] px-2 py-0.5 text-xs font-semibold text-white">
                  {event.eventCode}
                </span>
                <span className="text-xs capitalize text-slate-300">{event.category}</span>
              </div>
              <h2
                id="event-detail-title"
                className="mt-2.5 text-xl font-bold leading-snug text-white"
              >
                {event.name}
              </h2>
            </div>

            <button
              ref={closeButtonRef}
              type="button"
              onClick={onClose}
              aria-label="Close event details"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/20 text-slate-300 transition-colors hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" strokeWidth={2} />
            </button>
          </div>

          <div className="mt-4 flex items-center justify-between rounded-lg border border-white/15 bg-white/10 px-3 py-2 text-xs">
            <span className="inline-flex items-center gap-1.5 text-slate-200">
              <Clock className="h-3.5 w-3.5 text-[#60A5FA]" strokeWidth={2} />
              Tickets held for
            </span>
            <span className="font-mono-tabular font-bold text-white">
              {formatCountdown(holdSeconds)}
            </span>
          </div>
        </div>

        <div className="space-y-4 px-6 py-5">
          <dl className="space-y-2.5 text-sm text-[#475569]">
            <div className="flex items-start gap-2.5">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#64748B]" strokeWidth={1.75} />
              <dd>{event.venue}</dd>
            </div>
            <div className="flex items-start gap-2.5">
              <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-[#64748B]" strokeWidth={1.75} />
              <dd className="tabular-nums">{formatEventDate(event.dateTime)}</dd>
            </div>
          </dl>

          <div className="rounded-xl border border-[#DCE2EC] bg-[#F4F6F9] p-4">
            <div className="flex items-baseline justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#475569]">
                <ShieldCheck className="h-4 w-4 text-[#026CDF]" strokeWidth={1.75} />
                Verified Primary Box Office
              </span>
              <span
                className={`font-mono-tabular text-sm font-semibold ${
                  isSoldOut
                    ? 'text-[#DC2626]'
                    : event.seatsAvailable <= 10
                      ? 'text-[#B45309]'
                      : 'text-[#15803D]'
                }`}
              >
                {isSoldOut ? 'Sold out' : `${event.seatsAvailable} seats available`}
              </span>
            </div>

            <div className="mt-3 flex items-baseline justify-between border-t border-[#DCE2EC] pt-3">
              <div>
                <p className="text-xs text-[#64748B]">Transparent total</p>
                <p className="text-xs text-[#475569]">
                  {formatCurrency(event.ticketPrice)} × {clamped} · No hidden fees
                </p>
              </div>
              <p className="font-mono-tabular text-xl font-bold text-[#12161F]">
                <AnimatedNumber value={event.ticketPrice * clamped} format={formatCurrency} />
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 border-t border-[#DCE2EC] bg-[#F8FAFC] px-6 py-4">
          <div className="inline-flex h-10 items-center rounded-lg border border-[#DCE2EC] bg-white">
            <button
              type="button"
              aria-label="Decrease detail tickets"
              disabled={isDisabled || clamped <= 1}
              onClick={() => setTickets((c) => Math.max(1, c - 1))}
              className="flex h-full w-9 items-center justify-center text-[#475569] disabled:opacity-40"
            >
              <Minus className="h-3.5 w-3.5" strokeWidth={2} />
            </button>
            <span className="font-mono-tabular w-8 text-center text-sm font-semibold text-[#12161F]">
              {isSoldOut ? 0 : clamped}
            </span>
            <button
              type="button"
              aria-label="Increase detail tickets"
              disabled={isDisabled || clamped >= maxSelectable}
              onClick={() => setTickets((c) => Math.min(maxSelectable, c + 1))}
              className="flex h-full w-9 items-center justify-center text-[#475569] disabled:opacity-40"
            >
              <Plus className="h-3.5 w-3.5" strokeWidth={2} />
            </button>
          </div>

          <button
            type="button"
            disabled={isDisabled}
            onClick={() => void onBook(event.id, clamped)}
            className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-lg bg-[#026CDF] px-4 text-sm font-semibold text-white transition-[background-color,transform] duration-100 hover:bg-[#0255B3] active:scale-[0.97] disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500 disabled:active:scale-100 motion-reduce:active:scale-100"
          >
            <TicketCheck className="h-4 w-4" strokeWidth={2} />
            <span>
              {isBooking
                ? 'Booking...'
                : hasStarted
                  ? 'Event started'
                  : isSoldOut
                    ? 'Sold out'
                    : `Book ${clamped} ${clamped === 1 ? 'ticket' : 'tickets'}`}
            </span>
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}
