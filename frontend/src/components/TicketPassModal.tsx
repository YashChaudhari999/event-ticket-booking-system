import { CalendarPlus, Check, Copy, X } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { formatCurrency, formatEventDate } from '../lib/format';
import { motionScale, motionSpring, motionTween } from '../lib/motion';
import { downloadIcsFile, generatePassMatrix } from '../lib/passExport';
import type { BookingItem } from '../types/api';

interface TicketPassModalProps {
  booking: BookingItem;
  attendeeName: string;
  onClose: () => void;
}

export function TicketPassModal({
  booking,
  attendeeName,
  onClose,
}: TicketPassModalProps) {
  const [copied, setCopied] = useState(false);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const shouldReduceMotion = useReducedMotion();

  useEffect(() => {
    closeButtonRef.current?.focus();
  }, [booking.id]);

  const matrix = useMemo(
    () =>
      generatePassMatrix(
        `${booking.id}:${booking.event?.eventCode ?? booking.eventId}:${booking.tickets}`
      ),
    [booking.id, booking.event?.eventCode, booking.eventId, booking.tickets]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handleCopyId = async () => {
    try {
      await navigator.clipboard.writeText(booking.id);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable in restricted context.
    }
  };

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
        aria-labelledby="pass-modal-title"
        onClick={(e) => e.stopPropagation()}
        initial={
          shouldReduceMotion
            ? false
            : {
                opacity: 0,
                transform: `perspective(500px) rotateX(-10deg) scale(${motionScale.dialog})`,
              }
        }
        animate={{ opacity: 1, transform: 'perspective(500px) rotateX(0deg) scale(1)' }}
        exit={
          shouldReduceMotion ? undefined : { opacity: 0, transition: motionTween.dismiss }
        }
        transition={shouldReduceMotion ? { duration: 0 } : motionSpring.dialog}
        className="w-full max-w-md overflow-clip rounded-2xl border border-[#DCE2EC] bg-white shadow-[0_24px_60px_rgba(2,16,36,0.28)]"
      >
        <div className="flex items-center justify-between bg-[#026CDF] px-6 py-4 text-white">
          <div>
            <p className="font-mono-tabular text-xs font-semibold text-blue-100">
              {booking.event?.eventCode ?? 'EVENT-PASS'}
            </p>
            <h2 id="pass-modal-title" className="text-lg font-bold text-white">
              Digital Admission Pass
            </h2>
          </div>

          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Close pass"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/25 text-white transition-colors hover:bg-white/15"
          >
            <X className="h-4 w-4" strokeWidth={2} />
          </button>
        </div>

        <div
          data-testid="pass-security-strip"
          aria-hidden="true"
          className="ticket-security-strip h-1.5 w-full motion-reduce:animate-none"
        />

        <div className="space-y-4 px-6 py-5">
          <div>
            <h3 className="text-xl font-bold leading-snug text-[#12161F]">
              {booking.event?.name ?? 'Event Reservation'}
            </h3>
            {booking.event && (
              <p className="mt-1 text-sm text-[#475569]">
                {booking.event.venue} — {formatEventDate(booking.event.dateTime)}
              </p>
            )}
          </div>

          <div className="grid grid-cols-3 gap-3 rounded-xl border border-[#DCE2EC] bg-[#F4F6F9] p-3.5 text-sm">
            <div>
              <p className="text-xs text-[#64748B]">Attendee</p>
              <p className="mt-0.5 truncate font-semibold text-[#12161F]">{attendeeName}</p>
            </div>
            <div>
              <p className="text-xs text-[#64748B]">Admits</p>
              <p className="font-mono-tabular mt-0.5 font-semibold text-[#12161F]">
                {booking.tickets} {booking.tickets === 1 ? 'seat' : 'seats'}
              </p>
            </div>
            <div className="text-right">
              <p className="text-xs text-[#64748B]">Total paid</p>
              <p className="font-mono-tabular mt-0.5 font-semibold text-[#12161F]">
                {formatCurrency(booking.totalPrice)}
              </p>
            </div>
          </div>

          <div className="ticket-perforation flex items-center justify-between gap-4 pt-5">
            <div className="space-y-1">
              <p className="text-xs text-[#64748B]">Pass serial</p>
              <p className="font-mono-tabular break-all text-xs text-[#12161F]">{booking.id}</p>
              <p className="text-xs font-medium text-[#15803D]">Verified for gate scan</p>
            </div>

            <svg
              role="img"
              aria-label="Digital pass verification matrix"
              width="88"
              height="88"
              viewBox="0 0 11 11"
              className="shrink-0 rounded-lg border border-[#DCE2EC] bg-white p-1.5"
            >
              {matrix.map((row, r) =>
                row.map((filled, c) =>
                  filled ? (
                    <rect
                      key={`${r}-${c}`}
                      x={c}
                      y={r}
                      width="0.92"
                      height="0.92"
                      fill="#021024"
                    />
                  ) : null
                )
              )}
            </svg>
          </div>
        </div>

        <div className="flex items-center gap-3 border-t border-[#DCE2EC] bg-[#F8FAFC] px-6 py-4">
          <button
            type="button"
            onClick={() => void handleCopyId()}
            className="inline-flex h-10 flex-1 items-center justify-center rounded-lg border border-[#DCE2EC] bg-white px-3 text-sm font-semibold text-[#12161F] transition-[background-color,transform] duration-100 hover:bg-[#F0F3F8] active:scale-[0.97] motion-reduce:active:scale-100"
          >
            <AnimatePresence mode="popLayout" initial={false}>
              {copied ? (
                <motion.span
                  key="copied"
                  initial={{ opacity: 0, filter: 'blur(2px)' }}
                  animate={{ opacity: 1, filter: 'blur(0px)' }}
                  exit={{ opacity: 0, filter: 'blur(2px)' }}
                  transition={motionTween.swap}
                  className="inline-flex items-center gap-1.5 text-[#15803D]"
                >
                  <Check className="h-4 w-4" strokeWidth={2} />
                  Copied
                </motion.span>
              ) : (
                <motion.span
                  key="copy"
                  initial={{ opacity: 0, filter: 'blur(2px)' }}
                  animate={{ opacity: 1, filter: 'blur(0px)' }}
                  exit={{ opacity: 0, filter: 'blur(2px)' }}
                  transition={motionTween.swap}
                  className="inline-flex items-center gap-1.5"
                >
                  <Copy className="h-4 w-4 text-[#475569]" strokeWidth={1.75} />
                  Copy booking ID
                </motion.span>
              )}
            </AnimatePresence>
          </button>

          <button
            type="button"
            onClick={() => downloadIcsFile(booking)}
            className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#026CDF] px-3 text-sm font-semibold text-white transition-[background-color,transform] duration-100 hover:bg-[#0255B3] active:scale-[0.97] motion-reduce:active:scale-100"
          >
            <CalendarPlus className="h-4 w-4" strokeWidth={2} />
            Add to calendar
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}
