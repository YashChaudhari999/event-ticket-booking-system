import { Calendar, MapPin, QrCode, Ticket, XCircle } from 'lucide-react';
import { motion } from 'motion/react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ApiError, apiClient } from '../api/client';
import { TicketPassModal } from '../components/TicketPassModal';
import { ToastBanner, type ToastMessage } from '../components/ToastBanner';
import { useAuth } from '../context/AuthContext';
import { formatCurrency, formatEventDate } from '../lib/format';
import { motionScale, motionSpring, motionTween } from '../lib/motion';
import type { BookingItem } from '../types/api';

interface BookingsApi {
  listMyBookings: () => Promise<BookingItem[]>;
  cancelBooking: (bookingId: string) => Promise<{ booking: BookingItem }>;
}

export function MyBookingsPage({ apiOverride }: { apiOverride?: BookingsApi }) {
  const api = apiOverride ?? apiClient;
  const { user } = useAuth();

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
        className="flex flex-col justify-between gap-3 border-b border-[rgba(28,25,23,0.1)] pb-6 sm:flex-row sm:items-end"
      >
        <div>
          <h1 className="text-3xl tracking-tight text-[#1C1917] sm:text-4xl">
            My Bookings
          </h1>
          <p className="mt-1.5 text-sm text-[#57534E]">
            Your reserved tickets with booking-time total pricing and cancellation eligibility.
          </p>
        </div>

        <Link
          to="/"
          className="inline-flex items-center gap-2 self-start rounded-lg border border-[rgba(28,25,23,0.12)] bg-[#FDFBF7] px-3.5 py-2 text-sm font-medium text-[#1C1917] transition-colors hover:bg-[#EFE9DF] sm:self-auto"
        >
          Browse upcoming events
        </Link>
      </motion.section>

      {error && (
        <div
          role="alert"
          className="mt-6 rounded-xl border border-[#B91C1C]/25 bg-[#FDFBF7] p-4 text-sm text-[#991B1B]"
        >
          {error}
        </div>
      )}

      {loading ? (
        <div className="mt-6 space-y-4" aria-busy="true">
          {[1, 2].map((item) => (
            <div
              key={item}
              className="h-32 rounded-2xl border border-[rgba(28,25,23,0.08)] bg-[#FDFBF7]/70"
            />
          ))}
        </div>
      ) : bookings.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-[rgba(28,25,23,0.1)] bg-[#FDFBF7] p-10 text-center">
          <Ticket className="mx-auto h-8 w-8 text-[#78716C]" strokeWidth={1.5} />
          <h2 className="mt-3 text-lg font-semibold text-[#1C1917]">No bookings yet</h2>
          <p className="mt-1 text-sm text-[#57534E]">
            Explore upcoming events and reserve tickets to see your passes here.
          </p>
          <Link
            to="/"
            className="mt-4 inline-flex rounded-lg bg-[#C2410C] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#9A3412]"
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
              className="inline-flex gap-1 rounded-xl border border-[rgba(28,25,23,0.1)] bg-[#EFE9DF]/70 p-1"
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
                    className={`rounded-lg px-3 py-1.5 text-xs font-medium capitalize transition-colors ${
                      active
                        ? 'bg-[#FDFBF7] text-[#1C1917] shadow-[0_1px_2px_rgba(0,0,0,0.05)]'
                        : 'text-[#57534E] hover:text-[#1C1917]'
                    }`}
                  >
                    {tab}
                  </button>
                );
              })}
            </div>

            <p className="font-mono-tabular text-xs text-[#57534E]">
              Confirmed spend: <span className="font-medium text-[#1C1917]">{formatCurrency(confirmedTotal)}</span>
            </p>
          </div>

          {filteredBookings.map((booking) => {
            const eventDate = booking.event?.dateTime
              ? new Date(booking.event.dateTime).getTime()
              : 0;
            const canCancel =
              booking.status === 'confirmed' && eventDate > Date.now();
            const isConfirming = confirmingId === booking.id;
            const isCancelling = cancellingId === booking.id;

            return (
              <article
                key={booking.id}
                className="rounded-2xl border border-[rgba(28,25,23,0.11)] bg-[#FDFBF7] p-5 shadow-[0_1px_2px_rgba(28,25,23,0.03)] sm:p-6"
              >
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span
                        className={`inline-flex items-center rounded px-2 py-0.5 text-xs font-medium ${
                          booking.status === 'confirmed'
                            ? 'bg-[#15803D]/12 text-[#15803D]'
                            : 'bg-[#B91C1C]/10 text-[#991B1B]'
                        }`}
                      >
                        {booking.status === 'confirmed' ? 'Confirmed' : 'Cancelled'}
                      </span>
                      {booking.event && (
                        <span className="font-mono-tabular text-xs text-[#78716C]">
                          {booking.event.eventCode}
                        </span>
                      )}
                    </div>

                    <h2 className="text-xl font-semibold text-[#1C1917]">
                      {booking.event?.name ?? 'Event removed'}
                    </h2>

                    {booking.event && (
                      <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-[#57534E]">
                        <span className="inline-flex items-center gap-1.5">
                          <MapPin className="h-4 w-4 text-[#78716C]" strokeWidth={1.5} />
                          {booking.event.venue}
                        </span>
                        <span className="inline-flex items-center gap-1.5 tabular-nums">
                          <Calendar className="h-4 w-4 text-[#78716C]" strokeWidth={1.5} />
                          {formatEventDate(booking.event.dateTime)}
                        </span>
                      </div>
                    )}

                    <p className="text-xs text-[#78716C] tabular-nums">
                      Booked on {formatEventDate(booking.bookedAt)}
                    </p>
                  </div>

                  <div className="flex flex-col items-start gap-3 sm:items-end">
                    <div className="sm:text-right">
                      <p className="font-mono-tabular text-xl font-medium text-[#1C1917]">
                        {formatCurrency(booking.totalPrice)}
                      </p>
                      <p className="font-mono-tabular text-xs text-[#57534E]">
                        {booking.tickets} {booking.tickets === 1 ? 'ticket' : 'tickets'}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {booking.status === 'confirmed' && (
                        <motion.button
                          type="button"
                          onClick={() => setActivePassBooking(booking)}
                          whileTap={{ transform: `scale(${motionScale.press})` }}
                          transition={motionSpring.press}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[rgba(28,25,23,0.14)] bg-[#EFE9DF]/70 px-3.5 py-2 text-sm font-medium text-[#1C1917] transition-colors hover:bg-[#EFE9DF]"
                        >
                          <QrCode className="h-4 w-4 text-[#C2410C]" strokeWidth={1.5} />
                          View pass
                        </motion.button>
                      )}

                      {canCancel && !isConfirming && (
                        <motion.button
                          type="button"
                          onClick={() => setConfirmingId(booking.id)}
                          whileTap={{ transform: `scale(${motionScale.press})` }}
                          transition={motionSpring.press}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[#B91C1C]/30 bg-[#FDFBF7] px-3.5 py-2 text-sm font-medium text-[#B91C1C] transition-colors hover:bg-[#B91C1C]/8"
                        >
                          <XCircle className="h-4 w-4" strokeWidth={1.5} />
                          Cancel booking
                        </motion.button>
                      )}
                    </div>

                    {canCancel && isConfirming && (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={isCancelling}
                          onClick={() => setConfirmingId(null)}
                          className="rounded-lg border border-[rgba(28,25,23,0.14)] bg-[#EFE9DF] px-3 py-1.5 text-xs font-medium text-[#1C1917]"
                        >
                          Keep booking
                        </button>
                        <button
                          type="button"
                          disabled={isCancelling}
                          onClick={() => void handleConfirmCancel(booking.id)}
                          className="rounded-lg bg-[#B91C1C] px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#991B1B] disabled:opacity-60"
                        >
                          {isCancelling ? 'Cancelling...' : 'Confirm cancellation'}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {activePassBooking && (
        <TicketPassModal
          booking={activePassBooking}
          attendeeName={user?.name ?? 'Attendee'}
          onClose={() => setActivePassBooking(null)}
        />
      )}

      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
    </main>
  );
}
