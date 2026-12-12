import { LayoutGrid, List, MapPin, RotateCcw, Search, SlidersHorizontal } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { ApiError, apiClient } from '../api/client';
import { AnimatedNumber } from '../components/AnimatedNumber';
import { EventDetailModal } from '../components/EventDetailModal';
import { TicketCard } from '../components/TicketCard';
import { TicketRow } from '../components/TicketRow';
import { ToastBanner, type ToastMessage } from '../components/ToastBanner';
import { motionSpring, motionTween } from '../lib/motion';
import type { EventItem, EventSearchParams } from '../types/api';

interface DashboardApi {
  listEvents: (includePast?: boolean) => Promise<EventItem[]>;
  searchEvents: (params: EventSearchParams) => Promise<EventItem[]>;
  bookEvent: (id: string, tickets: number) => Promise<{ seatsAvailable: number }>;
}

const CATEGORIES = ['all', 'concert', 'conference', 'sports', 'theatre'] as const;

export function EventsDashboardPage({ apiOverride }: { apiOverride?: DashboardApi }) {
  const api = apiOverride ?? apiClient;
  const shouldReduceMotion = useReducedMotion();

  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [bookingEventId, setBookingEventId] = useState<string | null>(null);
  const [selectedEvent, setSelectedEvent] = useState<EventItem | null>(null);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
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
    <div className="min-h-[calc(100vh-4rem)] bg-[#F4F6F9]">
      <section className="bg-[#091936] px-4 py-8 text-white sm:px-6 sm:py-10">
        <div className="mx-auto max-w-6xl">
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={motionTween.entrance}
            className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end"
          >
            <div>
              <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
                Upcoming Events
              </h1>
              <p className="mt-1.5 text-sm text-slate-300">
                Live seat availability across concerts, conferences, sports fixtures, and theatre.
              </p>
            </div>

            <label
              htmlFor="toggle-include-past"
              className="inline-flex cursor-pointer items-center gap-2 self-start rounded-lg border border-white/20 bg-white/10 px-3 py-2 text-xs font-medium text-slate-100 sm:self-auto"
            >
              <input
                id="toggle-include-past"
                name="includePast"
                type="checkbox"
                checked={includePast}
                onChange={(e) => setIncludePast(e.target.checked)}
                className="h-3.5 w-3.5 accent-[#026CDF]"
              />
              Include started events
            </label>
          </motion.div>

          <section
            aria-label="Search and filter events"
            className="mt-6 rounded-xl border border-[#DCE2EC] bg-white p-3 text-[#12161F] shadow-[0_12px_32px_rgba(2,16,36,0.25)] sm:p-4"
          >
            <form onSubmit={handleSearch} className="space-y-3.5">
              <div className="grid gap-2.5 md:grid-cols-[1.2fr_1fr_auto_auto]">
                <div>
                  <label htmlFor="search-name" className="sr-only">
                    Search by event name
                  </label>
                  <div className="relative">
                    <Search
                      className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]"
                      strokeWidth={1.75}
                    />
                    <input
                      id="search-name"
                      type="search"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Event title or keyword"
                      className="h-11 w-full rounded-lg border border-[#DCE2EC] bg-[#F8FAFC] pl-9 pr-3 text-sm text-[#12161F] placeholder:text-[#64748B]"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="search-venue" className="sr-only">
                    Search by venue
                  </label>
                  <div className="relative">
                    <MapPin
                      className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]"
                      strokeWidth={1.75}
                    />
                    <input
                      id="search-venue"
                      type="search"
                      value={venue}
                      onChange={(e) => setVenue(e.target.value)}
                      placeholder="Venue or city"
                      className="h-11 w-full rounded-lg border border-[#DCE2EC] bg-[#F8FAFC] pl-9 pr-3 text-sm text-[#12161F] placeholder:text-[#64748B]"
                    />
                  </div>
                </div>

                <button
                  type="button"
                  aria-expanded={showAdvancedFilters}
                  aria-controls="advanced-filters-panel"
                  onClick={() => setShowAdvancedFilters((s) => !s)}
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-[#DCE2EC] bg-white px-3.5 text-sm font-medium text-[#12161F] transition-colors hover:bg-[#F0F3F8]"
                >
                  <SlidersHorizontal className="h-4 w-4 text-[#475569]" strokeWidth={1.75} />
                  Date & price
                </button>

                <button
                  type="submit"
                  className="inline-flex h-11 items-center justify-center rounded-lg bg-[#026CDF] px-6 text-sm font-semibold text-white transition-colors hover:bg-[#0255B3]"
                >
                  Search
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#DCE2EC] pt-3">
                <div className="flex flex-wrap gap-1.5" role="group" aria-label="Category filter">
                  {CATEGORIES.map((cat) => {
                    const active = category === cat;
                    return (
                      <button
                        key={cat}
                        type="button"
                        aria-pressed={active}
                        onClick={() => void handleCategoryClick(cat)}
                        className={`relative isolate overflow-clip rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition-colors ${
                          active
                            ? 'text-white'
                            : 'border border-[#DCE2EC] bg-[#F8FAFC] text-[#475569] hover:bg-[#F0F3F8] hover:text-[#12161F]'
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId="category-active-pill"
                            data-testid="category-active-pill"
                            aria-hidden="true"
                            transition={shouldReduceMotion ? { duration: 0 } : motionSpring.highlight}
                            className="absolute inset-0 -z-10 rounded-lg bg-[#026CDF]"
                          />
                        )}
                        <span className="relative z-10">{cat}</span>
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#475569] transition-colors hover:text-[#026CDF]"
                >
                  <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.75} />
                  Reset filters
                </button>
              </div>

              <AnimatePresence initial={false}>
                {showAdvancedFilters && (
                  <motion.div
                    id="advanced-filters-panel"
                    key="advanced-filters"
                    initial={
                      shouldReduceMotion
                        ? false
                        : { opacity: 0, height: 0, filter: 'blur(4px)' }
                    }
                    animate={{ opacity: 1, height: 'auto', filter: 'blur(0px)' }}
                    exit={
                      shouldReduceMotion
                        ? undefined
                        : { opacity: 0, height: 0, filter: 'blur(4px)' }
                    }
                    transition={shouldReduceMotion ? { duration: 0 } : motionTween.disclosure}
                    className="overflow-clip"
                  >
                    <div className="grid gap-3 border-t border-[#DCE2EC] pt-3 sm:grid-cols-2 lg:grid-cols-4">
                      <div>
                        <label htmlFor="filter-start-date" className="block text-xs font-medium text-[#475569]">
                          From date
                        </label>
                        <input
                          id="filter-start-date"
                          type="date"
                          value={startDate}
                          onChange={(e) => setStartDate(e.target.value)}
                          className="mt-1 h-9 w-full rounded-lg border border-[#DCE2EC] bg-[#F8FAFC] px-2.5 text-sm text-[#12161F]"
                        />
                      </div>
                      <div>
                        <label htmlFor="filter-end-date" className="block text-xs font-medium text-[#475569]">
                          To date
                        </label>
                        <input
                          id="filter-end-date"
                          type="date"
                          value={endDate}
                          onChange={(e) => setEndDate(e.target.value)}
                          className="mt-1 h-9 w-full rounded-lg border border-[#DCE2EC] bg-[#F8FAFC] px-2.5 text-sm text-[#12161F]"
                        />
                      </div>
                      <div>
                        <label htmlFor="filter-min-price" className="block text-xs font-medium text-[#475569]">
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
                          className="font-mono-tabular mt-1 h-9 w-full rounded-lg border border-[#DCE2EC] bg-[#F8FAFC] px-2.5 text-sm text-[#12161F]"
                        />
                      </div>
                      <div>
                        <label htmlFor="filter-max-price" className="block text-xs font-medium text-[#475569]">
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
                          className="font-mono-tabular mt-1 h-9 w-full rounded-lg border border-[#DCE2EC] bg-[#F8FAFC] px-2.5 text-sm text-[#12161F]"
                        />
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </form>
          </section>
        </div>
      </section>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <div className="mb-6 flex items-center justify-between gap-4">
          <p className="text-sm font-medium text-[#475569]">
            <span className="font-mono-tabular font-bold text-[#12161F]">
              <AnimatedNumber value={events.length} />
            </span>{' '}
            {events.length === 1 ? 'event' : 'events'} available
          </p>

          <div
            role="group"
            aria-label="Event layout switcher"
            className="inline-flex items-center gap-1 rounded-lg border border-[#DCE2EC] bg-white p-1"
          >
            <button
              type="button"
              aria-label="Grid view"
              aria-pressed={viewMode === 'grid'}
              onClick={() => setViewMode('grid')}
              className={`relative isolate inline-flex h-8 items-center gap-1.5 overflow-clip rounded-md px-2.5 text-xs font-semibold transition-colors ${
                viewMode === 'grid'
                  ? 'text-white'
                  : 'text-[#475569] hover:text-[#12161F]'
              }`}
            >
              {viewMode === 'grid' && (
                <motion.span
                  layoutId="view-mode-active-pill"
                  data-testid="view-mode-active-pill"
                  aria-hidden="true"
                  transition={shouldReduceMotion ? { duration: 0 } : motionSpring.highlight}
                  className="absolute inset-0 -z-10 rounded-md bg-[#026CDF]"
                />
              )}
              <LayoutGrid className="relative z-10 h-3.5 w-3.5" strokeWidth={2} />
              <span className="relative z-10">Grid</span>
            </button>
            <button
              type="button"
              aria-label="List view"
              aria-pressed={viewMode === 'list'}
              onClick={() => setViewMode('list')}
              className={`relative isolate inline-flex h-8 items-center gap-1.5 overflow-clip rounded-md px-2.5 text-xs font-semibold transition-colors ${
                viewMode === 'list'
                  ? 'text-white'
                  : 'text-[#475569] hover:text-[#12161F]'
              }`}
            >
              {viewMode === 'list' && (
                <motion.span
                  layoutId="view-mode-active-pill"
                  data-testid="view-mode-active-pill"
                  aria-hidden="true"
                  transition={shouldReduceMotion ? { duration: 0 } : motionSpring.highlight}
                  className="absolute inset-0 -z-10 rounded-md bg-[#026CDF]"
                />
              )}
              <List className="relative z-10 h-3.5 w-3.5" strokeWidth={2} />
              <span className="relative z-10">List</span>
            </button>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-6 rounded-xl border border-[#DC2626]/25 bg-white p-4 text-sm text-[#B91C1C]"
          >
            {error}
          </div>
        )}

        {loading ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true">
            {[1, 2, 3].map((slot) => (
              <div
                key={slot}
                className="h-72 rounded-xl border border-[#DCE2EC] bg-white/80 p-6"
              />
            ))}
          </div>
        ) : events.length === 0 ? (
          <div className="rounded-xl border border-[#DCE2EC] bg-white p-10 text-center">
            <h2 className="text-lg font-bold text-[#12161F]">No events match these filters</h2>
            <p className="mt-1 text-sm text-[#475569]">
              Clear your search terms or widen the price and date range to view upcoming shows.
            </p>
            <button
              type="button"
              onClick={handleResetFilters}
              className="mt-4 rounded-lg bg-[#026CDF] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#0255B3]"
            >
              Show all upcoming events
            </button>
          </div>
        ) : viewMode === 'grid' ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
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
        ) : (
          <div className="space-y-3">
            {events.map((event) => (
              <TicketRow
                key={event.id}
                event={event}
                isBooking={bookingEventId === event.id}
                onBook={handleBook}
                onInspect={setSelectedEvent}
              />
            ))}
          </div>
        )}

        <AnimatePresence>
          {selectedEvent && (
            <EventDetailModal
              key={selectedEvent.id}
              event={selectedEvent}
              isBooking={bookingEventId === selectedEvent.id}
              onBook={handleBook}
              onClose={() => setSelectedEvent(null)}
            />
          )}
        </AnimatePresence>

        <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
      </main>
    </div>
  );
}
