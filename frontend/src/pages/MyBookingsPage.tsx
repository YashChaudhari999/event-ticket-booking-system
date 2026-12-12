import { Calendar, MapPin, QrCode, Ticket, XCircle } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ApiError, apiClient } from '../api/client';
import { AnimatedNumber } from '../components/AnimatedNumber';
import { TicketPassModal } from '../components/TicketPassModal';
import { ToastBanner, type ToastMessage } from '../components/ToastBanner';
import { useAuth } from '../context/AuthContext';
import { formatCurrency, formatEventDate, getDateBadgeParts } from '../lib/format';
import { motionSpring, motionTween } from '../lib/motion';
import type { BookingItem } from '../types/api';

interface BookingsApi {
  listMyBookings: () => Promise<BookingItem[]>;
  cancelBooking: (bookingId: string) => Promise<{ booking: BookingItem }>;
}

export function MyBookingsPage({ apiOverride }: { apiOverride?: BookingsApi }) {
  const api = apiOverride ?? apiClient;
  const { user } = useAuth();
  const shouldReduceMotion = useReducedMotion();

  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [activePassBooking, setActivePassBooking] = useState<BookingItem | null>(null);
  const [statusFilter, setStatusFilter] = useState<'all' | 'confirmed' | 'cancelled'>('all');
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const filteredBookings = useMemo(() => {
    if (statusFilter === 'all') return bookings;
    return bookings.filter((b) => b.status === statusFilter);
  }, [bookings, statusFilter]);

  const confirmedTotal = useMemo(
    () =>
      bookings
        .filter((b) => b.status === 'confirmed')
        .reduce((sum, b) => sum + b.totalPrice, 0),
    [bookings]
  );

  const loadBookings = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const items = await api.listMyBookings();
      setBookings(items);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load bookings');
    } finally {
      setLoading(false);
    }
  }, [api]);

  useEffect(() => {
    void loadBookings();
  }, [loadBookings]);

  const handleConfirmCancel = async (bookingId: string) => {
    setCancellingId(bookingId);
    try {
      const res = await api.cancelBooking(bookingId);
      setBookings((prev) =>
        prev.map((item) =>
          item.id === bookingId ? { ...item, status: res.booking.status } : item
        )
      );
      setConfirmingId(null);
      setToast({
        id: Date.now(),
        tone: 'success',
        text: 'Booking cancelled and seats returned to event inventory.',
      });
    } catch (err) {
      setToast({
        id: Date.now(),
        tone: 'error',
        text: err instanceof ApiError ? err.message : 'Failed to cancel booking',
      });
    } finally {
      setCancellingId(null);
    }
  };

  return (
    <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <motion.section
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={motionTween.entrance}
        className="flex flex-col justify-between gap-3 border-b border-[#DCE2EC] pb-6 sm:flex-row sm:items-end"
      >
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-[#12161F] sm:text-4xl">
            My Bookings
          </h1>
          <p className="mt-1.5 text-sm text-[#475569]">
            Your verified tickets, digital gate passes, and cancellation options.
          </p>
        </div>

        <Link
          to="/"
          className="inline-flex items-center gap-2 self-start rounded-lg border border-[#DCE2EC] bg-white px-3.5 py-2 text-sm font-semibold text-[#12161F] transition-colors hover:bg-[#F0F3F8] sm:self-auto"
        >
          Browse upcoming events
        </Link>
      </motion.section>

      {error && (
        <div
          role="alert"
          className="mt-6 rounded-xl border border-[#DC2626]/25 bg-white p-4 text-sm text-[#B91C1C]"
        >
          {error}
        </div>
      )}

      {loading ? (
        <div className="mt-6 space-y-4" aria-busy="true">
          {[1, 2].map((item) => (
            <div
              key={item}
              className="h-32 rounded-xl border border-[#DCE2EC] bg-white/80"
            />
          ))}
        </div>
      ) : bookings.length === 0 ? (
        <div className="mt-8 rounded-xl border border-[#DCE2EC] bg-white p-10 text-center">
          <Ticket className="mx-auto h-8 w-8 text-[#64748B]" strokeWidth={1.75} />
          <h2 className="mt-3 text-lg font-bold text-[#12161F]">No bookings yet</h2>
          <p className="mt-1 text-sm text-[#475569]">
            Explore upcoming events and reserve tickets to see your passes here.
          </p>
          <Link
            to="/"
            className="mt-4 inline-flex rounded-lg bg-[#026CDF] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#0255B3]"
          >
            Find an event
          </Link>
        </div>
      ) : (
        <div className="mt-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div
              role="tablist"
              aria-label="Filter bookings by status"
              className="inline-flex gap-1 rounded-xl border border-[#DCE2EC] bg-[#E8ECF2] p-1"
            >
              {(['all', 'confirmed', 'cancelled'] as const).map((tab) => {
                const active = statusFilter === tab;
                return (
                  <button
                    key={tab}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setStatusFilter(tab)}
                    className={`relative isolate overflow-clip rounded-lg px-3.5 py-1.5 text-xs font-semibold capitalize transition-colors ${
                      active ? 'text-[#12161F]' : 'text-[#475569] hover:text-[#12161F]'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="bookings-status-pill"
                        data-testid="bookings-status-pill"
                        aria-hidden="true"
                        transition={shouldReduceMotion ? { duration: 0 } : motionSpring.highlight}
                        className="absolute inset-0 -z-10 rounded-lg bg-white shadow-[0_1px_2px_rgba(0,0,0,0.06)]"
                      />
                    )}
                    <span className="relative z-10">{tab}</span>
                  </button>
                );
              })}
            </div>

            <p className="font-mono-tabular text-xs text-[#475569]">
              Confirmed spend:{' '}
              <span className="font-bold text-[#12161F]">
                <AnimatedNumber value={confirmedTotal} format={formatCurrency} />
              </span>
            </p>
          </div>

          {filteredBookings.map((booking) => {
            const eventDate = booking.event?.dateTime
              ? new Date(booking.event.dateTime).getTime()
              : 0;
            const dateParts = booking.event
              ? getDateBadgeParts(booking.event.dateTime)
              : null;
            const canCancel =
              booking.status === 'confirmed' && eventDate > Date.now();
            const isConfirming = confirmingId === booking.id;
            const isCancelling = cancellingId === booking.id;

            return (
              <article
                key={booking.id}
                className="rounded-xl border border-[#DCE2EC] bg-white p-5 shadow-[0_1px_2px_rgba(2,16,36,0.04)] sm:p-6"
              >
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                  <div className="flex min-w-0 flex-1 items-start gap-4">
                    {dateParts && (
                      <div className="hidden h-14 w-14 shrink-0 flex-col items-center justify-center rounded-lg border border-[#DCE2EC] bg-[#F0F3F8] text-center sm:flex">
                        <span className="text-[10px] font-bold tracking-wider text-[#026CDF]">
                          {dateParts.month}
                        </span>
                        <span className="font-mono-tabular text-lg font-bold leading-tight text-[#12161F]">
                          {dateParts.day}
                        </span>
                      </div>
                    )}

                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span
                          className={`inline-flex items-center rounded px-2 py-0.5 text-xs font-semibold ${
                            booking.status === 'confirmed'
                              ? 'bg-[#15803D]/12 text-[#15803D]'
                              : 'bg-[#DC2626]/10 text-[#DC2626]'
                          }`}
                        >
                          {booking.status === 'confirmed' ? 'Confirmed' : 'Cancelled'}
                        </span>
                        {booking.event && (
                          <span className="font-mono-tabular text-xs text-[#64748B]">
                            {booking.event.eventCode}
                          </span>
                        )}
                      </div>

                      <h2 className="text-lg font-bold text-[#12161F]">
                        {booking.event?.name ?? 'Event removed'}
                      </h2>

                      {booking.event && (
                        <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-[#475569]">
                          <span className="inline-flex items-center gap-1.5">
                            <MapPin className="h-4 w-4 text-[#64748B]" strokeWidth={1.75} />
                            {booking.event.venue}
                          </span>
                          <span className="inline-flex items-center gap-1.5 tabular-nums">
                            <Calendar className="h-4 w-4 text-[#64748B]" strokeWidth={1.75} />
                            {formatEventDate(booking.event.dateTime)}
                          </span>
                        </div>
                      )}

                      <p className="text-xs text-[#64748B] tabular-nums">
                        Booked on {formatEventDate(booking.bookedAt)}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-col items-start gap-3 sm:items-end">
                    <div className="sm:text-right">
                      <p className="font-mono-tabular text-xl font-bold text-[#12161F]">
                        {formatCurrency(booking.totalPrice)}
                      </p>
                      <p className="font-mono-tabular text-xs text-[#475569]">
                        {booking.tickets} {booking.tickets === 1 ? 'ticket' : 'tickets'}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {booking.status === 'confirmed' && (
                        <button
                          type="button"
                          onClick={() => setActivePassBooking(booking)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#026CDF] px-3.5 py-2 text-sm font-semibold text-white transition-[background-color,transform] duration-100 hover:bg-[#0255B3] active:scale-[0.97] motion-reduce:active:scale-100"
                        >
                          <QrCode className="h-4 w-4" strokeWidth={1.75} />
                          View pass
                        </button>
                      )}

                      {canCancel && (
                        <AnimatePresence mode="popLayout" initial={false}>
                          {isConfirming ? (
                            <motion.div
                              key="confirm-cancel-pair"
                              initial={
                                shouldReduceMotion
                                  ? false
                                  : { opacity: 0, filter: 'blur(2px)' }
                              }
                              animate={{ opacity: 1, filter: 'blur(0px)' }}
                              exit={
                                shouldReduceMotion
                                  ? undefined
                                  : { opacity: 0, filter: 'blur(2px)' }
                              }
                              transition={shouldReduceMotion ? { duration: 0 } : motionTween.swap}
                              className="flex items-center gap-2"
                            >
                              <button
                                type="button"
                                disabled={isCancelling}
                                onClick={() => setConfirmingId(null)}
                                className="rounded-lg border border-[#DCE2EC] bg-[#F0F3F8] px-3 py-1.5 text-xs font-semibold text-[#12161F]"
                              >
                                Keep booking
                              </button>
                              <button
                                type="button"
                                disabled={isCancelling}
                                onClick={() => void handleConfirmCancel(booking.id)}
                                className="rounded-lg bg-[#DC2626] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#B91C1C] disabled:opacity-60"
                              >
                                {isCancelling ? 'Cancelling...' : 'Confirm cancellation'}
                              </button>
                            </motion.div>
                          ) : (
                            <motion.button
                              key="trigger-cancel"
                              type="button"
                              initial={
                                shouldReduceMotion
                                  ? false
                                  : { opacity: 0, filter: 'blur(2px)' }
                              }
                              animate={{ opacity: 1, filter: 'blur(0px)' }}
                              exit={
                                shouldReduceMotion
                                  ? undefined
                                  : { opacity: 0, filter: 'blur(2px)' }
                              }
                              transition={shouldReduceMotion ? { duration: 0 } : motionTween.swap}
                              onClick={() => setConfirmingId(booking.id)}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-[#DC2626]/30 bg-white px-3.5 py-2 text-sm font-semibold text-[#DC2626] transition-[background-color,transform] duration-100 hover:bg-[#DC2626]/8 active:scale-[0.97] motion-reduce:active:scale-100"
                            >
                              <XCircle className="h-4 w-4" strokeWidth={1.75} />
                              Cancel booking
                            </motion.button>
                          )}
                        </AnimatePresence>
                      )}
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <AnimatePresence>
        {activePassBooking && (
          <TicketPassModal
            key={activePassBooking.id}
            booking={activePassBooking}
            attendeeName={user?.name ?? 'Attendee'}
            onClose={() => setActivePassBooking(null)}
          />
        )}
      </AnimatePresence>

      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
    </main>
  );
}
