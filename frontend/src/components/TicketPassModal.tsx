import { CalendarPlus, Check, Copy, X } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useEffect, useMemo, useState } from 'react';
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
  const shouldReduceMotion = useReducedMotion();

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
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C1917]/45 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-labelledby="pass-modal-title"
        onClick={(e) => e.stopPropagation()}
        initial={
          shouldReduceMotion
            ? { opacity: 0 }
            : {
                opacity: 0,
                transform: `perspective(500px) rotateX(-10deg) scale(${motionScale.dialog})`,
              }
        }
        animate={{ opacity: 1, transform: 'perspective(500px) rotateX(0deg) scale(1)' }}
        exit={{ opacity: 0, transition: motionTween.dismiss }}
        transition={motionSpring.dialog}
        className="w-full max-w-md overflow-hidden rounded-2xl border border-[rgba(28,25,23,0.14)] bg-[#FDFBF7] shadow-[0_20px_50px_rgba(28,25,23,0.18)]"
      >
        <div className="flex items-center justify-between border-b border-[rgba(28,25,23,0.09)] px-6 py-4">
          <div>
            <p className="font-mono-tabular text-xs text-[#C2410C]">
              {booking.event?.eventCode ?? 'EVENT-PASS'}
            </p>
            <h2 id="pass-modal-title" className="text-lg font-semibold text-[#1C1917]">
              Digital Admission Pass
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close pass"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[rgba(28,25,23,0.12)] text-[#57534E] transition-colors hover:bg-[#EFE9DF] hover:text-[#1C1917]"
          >
            <X className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>

        <div className="space-y-4 px-6 py-5">
          <div>
            <h3 className="text-xl font-semibold leading-snug text-[#1C1917]">
              {booking.event?.name ?? 'Event Reservation'}
            </h3>
            {booking.event && (
              <p className="mt-1 text-sm text-[#57534E]">
                {booking.event.venue} — {formatEventDate(booking.event.dateTime)}
              </p>
            )}
          </div>

          <div className="grid grid-cols-3 gap-3 rounded-xl border border-[rgba(28,25,23,0.09)] bg-[#F7F4EE]/70 p-3.5 text-sm">
            <div>
              <p className="text-xs text-[#78716C]">Attendee</p>
              <p className="mt-0.5 truncate font-medium text-[#1C1917]">{attendeeName}</p>
            </div>
            <div>
              <p className="text-xs text-[#78716C]">Admits</p>
              <p className="font-mono-tabular mt-0.5 font-medium text-[#1C1917]">
                {booking.tickets} {booking.tickets === 1 ? 'seat' : 'seats'}
              </p>
            </div>
            <div className="text-right">
              <p className="text-xs text-[#78716C]">Total paid</p>
              <p className="font-mono-tabular mt-0.5 font-medium text-[#1C1917]">
                {formatCurrency(booking.totalPrice)}
              </p>
            </div>
          </div>

          <div className="ticket-perforation flex items-center justify-between gap-4 pt-5">
            <div className="space-y-1">
              <p className="text-xs text-[#78716C]">Pass serial</p>
              <p className="font-mono-tabular break-all text-xs text-[#1C1917]">{booking.id}</p>
              <p className="text-xs text-[#15803D]">Confirmed for gate scan</p>
            </div>

            <svg
              role="img"
              aria-label="Digital pass verification matrix"
              width="88"
              height="88"
              viewBox="0 0 11 11"
              className="shrink-0 rounded-lg border border-[rgba(28,25,23,0.12)] bg-white p-1.5"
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
                      fill="#1C1917"
                    />
                  ) : null
                )
              )}
            </svg>
          </div>
        </div>

        <div className="flex items-center gap-3 border-t border-[rgba(28,25,23,0.09)] bg-[#EFE9DF]/45 px-6 py-4">
          <motion.button
            type="button"
            onClick={() => void handleCopyId()}
            whileTap={{ transform: `scale(${motionScale.press})` }}
            transition={motionSpring.press}
            className="inline-flex h-10 flex-1 items-center justify-center rounded-lg border border-[rgba(28,25,23,0.14)] bg-[#FDFBF7] px-3 text-sm font-medium text-[#1C1917] transition-colors hover:bg-[#EFE9DF]"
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
                  <Check className="h-4 w-4" strokeWidth={1.75} />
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
                  <Copy className="h-4 w-4 text-[#57534E]" strokeWidth={1.5} />
                  Copy booking ID
                </motion.span>
              )}
            </AnimatePresence>
          </motion.button>

          <motion.button
            type="button"
            onClick={() => downloadIcsFile(booking)}
            whileTap={{ transform: `scale(${motionScale.press})` }}
            transition={motionSpring.press}
            className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#C2410C] px-3 text-sm font-medium text-white transition-colors hover:bg-[#9A3412]"
          >
            <CalendarPlus className="h-4 w-4" strokeWidth={1.75} />
            Add to calendar
          </motion.button>
        </div>
      </motion.div>
    </div>
  );
}
