import { RotateCcw, Search, SlidersHorizontal } from 'lucide-react';
import { motion } from 'motion/react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { ApiError, apiClient } from '../api/client';
import { EventDetailModal } from '../components/EventDetailModal';
import { TicketCard } from '../components/TicketCard';
import { ToastBanner, type ToastMessage } from '../components/ToastBanner';
import { motionTween } from '../lib/motion';
import type { EventItem, EventSearchParams } from '../types/api';

interface DashboardApi {
  listEvents: (includePast?: boolean) => Promise<EventItem[]>;
  searchEvents: (params: EventSearchParams) => Promise<EventItem[]>;
  bookEvent: (id: string, tickets: number) => Promise<{ seatsAvailable: number }>;
}

const CATEGORIES = ['all', 'concert', 'conference', 'sports', 'theatre'] as const;

export function EventsDashboardPage({ apiOverride }: { apiOverride?: DashboardApi }) {
  const api = apiOverride ?? apiClient;

  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [bookingEventId, setBookingEventId] = useState<string | null>(null);
  const [selectedEvent, setSelectedEvent] = useState<EventItem | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const [name, setName] = useState('');
  const [venue, setVenue] = useState('');
  const [category, setCategory] = useState<string>('all');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [includePast, setIncludePast] = useState(false);
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);

  const showToast = useCallback((tone: 'success' | 'error', text: string) => {
    setToast({ id: Date.now(), tone, text });
  }, []);

  const loadUpcoming = useCallback(
    async (withPast: boolean) => {
      setLoading(true);
      setError(null);
      try {
        const list = await api.listEvents(withPast);
        setEvents(list);
      } catch (err) {
        setError(err instanceof ApiError ? err.message : 'Failed to load events');
      } finally {
        setLoading(false);
      }
    },
    [api]
  );

  useEffect(() => {
    void loadUpcoming(includePast);
  }, [loadUpcoming, includePast]);

  const handleSearch = async (e?: FormEvent) => {
    if (e) e.preventDefault();
    setLoading(true);
    setError(null);

    const hasActiveFilter =
      name.trim() ||
      venue.trim() ||
      category !== 'all' ||
      minPrice !== '' ||
      maxPrice !== '' ||
      startDate !== '' ||
      endDate !== '';

    try {
      const list = hasActiveFilter
        ? await api.searchEvents({
            name,
            venue,
            category,
            minPrice,
            maxPrice,
            startDate,
            endDate,
            includePast,
          })
        : await api.listEvents(includePast);
      setEvents(list);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Search failed');
    } finally {
      setLoading(false);
    }
  };

  const handleCategoryClick = async (nextCategory: string) => {
    setCategory(nextCategory);
    setLoading(true);
    setError(null);
    try {
      const hasOther =
        name.trim() ||
        venue.trim() ||
        minPrice !== '' ||
        maxPrice !== '' ||
        startDate !== '' ||
        endDate !== '';
      const list =
        nextCategory === 'all' && !hasOther
          ? await api.listEvents(includePast)
          : await api.searchEvents({
              name,
              venue,
              category: nextCategory,
              minPrice,
              maxPrice,
              startDate,
              endDate,
              includePast,
            });
      setEvents(list);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to filter events');
    } finally {
      setLoading(false);
    }
  };

  const handleResetFilters = () => {
    setName('');
    setVenue('');
    setCategory('all');
    setMinPrice('');
    setMaxPrice('');
    setStartDate('');
    setEndDate('');
    setIncludePast(false);
    void loadUpcoming(false);
  };

  const handleBook = async (eventId: string, tickets: number) => {
    setBookingEventId(eventId);
    try {
      const outcome = await api.bookEvent(eventId, tickets);
      setEvents((prev) =>
        prev.map((item) =>
          item.id === eventId
            ? { ...item, seatsAvailable: outcome.seatsAvailable }
            : item
        )
      );
      setSelectedEvent((prev) =>
        prev && prev.id === eventId
          ? { ...prev, seatsAvailable: outcome.seatsAvailable }
          : prev
      );
      showToast(
        'success',
        `Booked ${tickets} ${tickets === 1 ? 'ticket' : 'tickets'}. Check My bookings for your pass.`
      );
    } catch (err) {
      showToast(
        'error',
        err instanceof ApiError ? err.message : 'Could not complete booking'
      );
    } finally {
      setBookingEventId(null);
    }
  };

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <motion.section
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={motionTween.entrance}
        className="flex flex-col justify-between gap-4 border-b border-[rgba(28,25,23,0.1)] pb-6 sm:flex-row sm:items-end"
      >
        <div>
          <h1 className="text-3xl tracking-tight text-[#1C1917] sm:text-4xl">
            Upcoming Events
          </h1>
          <p className="mt-1.5 text-sm text-[#57534E]">
            Live seat availability across concerts, conferences, sports fixtures, and theatre.
          </p>
        </div>

        <label
          htmlFor="toggle-include-past"
          className="inline-flex cursor-pointer items-center gap-2 self-start rounded-lg border border-[rgba(28,25,23,0.12)] bg-[#FDFBF7] px-3 py-2 text-xs font-medium text-[#57534E] sm:self-auto"
        >
          <input
            id="toggle-include-past"
            name="includePast"
            type="checkbox"
            checked={includePast}
            onChange={(e) => setIncludePast(e.target.checked)}
            className="h-3.5 w-3.5 accent-[#C2410C]"
          />
          Include started events
        </label>
      </motion.section>

      <section aria-label="Search and filter events" className="mt-6 rounded-2xl border border-[rgba(28,25,23,0.11)] bg-[#FDFBF7] p-4 shadow-[0_1px_2px_rgba(28,25,23,0.03)] sm:p-5">
        <form onSubmit={handleSearch} className="space-y-4">
          <div className="grid gap-3 md:grid-cols-[1fr_1fr_auto_auto]">
            <div>
              <label htmlFor="search-name" className="sr-only">
                Search by event name
              </label>
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#78716C]"
                  strokeWidth={1.5}
                />
                <input
                  id="search-name"
                  type="search"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Event title"
                  className="h-10 w-full rounded-lg border border-[rgba(28,25,23,0.14)] bg-[#F7F4EE]/50 pl-9 pr-3 text-sm text-[#1C1917] placeholder:text-[#78716C]"
                />
              </div>
            </div>

            <div>
              <label htmlFor="search-venue" className="sr-only">
                Search by venue
              </label>
              <input
                id="search-venue"
                type="search"
                value={venue}
                onChange={(e) => setVenue(e.target.value)}
                placeholder="Venue or city"
                className="h-10 w-full rounded-lg border border-[rgba(28,25,23,0.14)] bg-[#F7F4EE]/50 px-3 text-sm text-[#1C1917] placeholder:text-[#78716C]"
              />
            </div>

            <button
              type="button"
              onClick={() => setShowAdvancedFilters((s) => !s)}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-[rgba(28,25,23,0.14)] bg-[#FDFBF7] px-3.5 text-sm font-medium text-[#1C1917] transition-colors hover:bg-[#EFE9DF]"
            >
              <SlidersHorizontal className="h-4 w-4 text-[#57534E]" strokeWidth={1.5} />
              Date & price
            </button>

            <button
              type="submit"
              className="inline-flex h-10 items-center justify-center rounded-lg bg-[#1C1917] px-5 text-sm font-medium text-white transition-colors hover:bg-[#292524]"
            >
              Search
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Category filter">
              {CATEGORIES.map((cat) => {
                const active = category === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => void handleCategoryClick(cat)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-medium capitalize transition-colors ${
                      active
                        ? 'bg-[#C2410C] text-white'
                        : 'border border-[rgba(28,25,23,0.1)] bg-[#F7F4EE] text-[#57534E] hover:bg-[#EFE9DF] hover:text-[#1C1917]'
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={handleResetFilters}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#57534E] transition-colors hover:text-[#1C1917]"
            >
              <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.5} />
              Reset filters
            </button>
          </div>

          {showAdvancedFilters && (
            <div className="grid gap-3 border-t border-[rgba(28,25,23,0.08)] pt-4 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label htmlFor="filter-start-date" className="block text-xs text-[#57534E]">
                  From date
                </label>
                <input
                  id="filter-start-date"
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="mt-1 h-9 w-full rounded-lg border border-[rgba(28,25,23,0.14)] bg-[#F7F4EE]/50 px-2.5 text-sm text-[#1C1917]"
                />
              </div>
              <div>
                <label htmlFor="filter-end-date" className="block text-xs text-[#57534E]">
                  To date
                </label>
                <input
                  id="filter-end-date"
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="mt-1 h-9 w-full rounded-lg border border-[rgba(28,25,23,0.14)] bg-[#F7F4EE]/50 px-2.5 text-sm text-[#1C1917]"
                />
              </div>
              <div>
                <label htmlFor="filter-min-price" className="block text-xs text-[#57534E]">
                  Min price ($)
                </label>
                <input
                  id="filter-min-price"
                  type="number"
                  min={0}
                  step="0.01"
                  value={minPrice}
                  onChange={(e) => setMinPrice(e.target.value)}
                  placeholder="0"
                  className="font-mono-tabular mt-1 h-9 w-full rounded-lg border border-[rgba(28,25,23,0.14)] bg-[#F7F4EE]/50 px-2.5 text-sm text-[#1C1917]"
                />
              </div>
              <div>
                <label htmlFor="filter-max-price" className="block text-xs text-[#57534E]">
                  Max price ($)
                </label>
                <input
                  id="filter-max-price"
                  type="number"
                  min={0}
                  step="0.01"
                  value={maxPrice}
                  onChange={(e) => setMaxPrice(e.target.value)}
                  placeholder="500"
                  className="font-mono-tabular mt-1 h-9 w-full rounded-lg border border-[rgba(28,25,23,0.14)] bg-[#F7F4EE]/50 px-2.5 text-sm text-[#1C1917]"
                />
              </div>
            </div>
          )}
        </form>
      </section>

      {error && (
        <div
          role="alert"
          className="mt-6 rounded-xl border border-[#B91C1C]/25 bg-[#FDFBF7] p-4 text-sm text-[#991B1B]"
        >
          {error}
        </div>
      )}

      {loading ? (
        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true">
          {[1, 2, 3].map((slot) => (
            <div
              key={slot}
              className="h-72 rounded-2xl border border-[rgba(28,25,23,0.08)] bg-[#FDFBF7]/70 p-6"
            />
          ))}
        </div>
      ) : events.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-[rgba(28,25,23,0.1)] bg-[#FDFBF7] p-10 text-center">
          <h2 className="text-lg font-semibold text-[#1C1917]">No events match these filters</h2>
          <p className="mt-1 text-sm text-[#57534E]">
            Clear your search terms or widen the price and date range to view upcoming shows.
          </p>
          <button
            type="button"
            onClick={handleResetFilters}
            className="mt-4 rounded-lg border border-[rgba(28,25,23,0.14)] bg-[#EFE9DF] px-4 py-2 text-sm font-medium text-[#1C1917] transition-colors hover:bg-[#E7DFD1]"
          >
            Show all upcoming events
          </button>
        </div>
      ) : (
        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {events.map((event) => (
            <TicketCard
              key={event.id}
              event={event}
              isBooking={bookingEventId === event.id}
              onBook={handleBook}
              onInspect={setSelectedEvent}
            />
          ))}
        </div>
      )}

      {selectedEvent && (
        <EventDetailModal
          event={selectedEvent}
          isBooking={bookingEventId === selectedEvent.id}
          onBook={handleBook}
          onClose={() => setSelectedEvent(null)}
        />
      )}

      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
    </main>
  );
}
