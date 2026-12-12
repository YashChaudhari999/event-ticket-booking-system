import { Download, Pencil, Plus, PlusCircle, Search, Trash2 } from 'lucide-react';
import { motion } from 'motion/react';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { ApiError, apiClient } from '../api/client';
import { AnimatedNumber } from '../components/AnimatedNumber';
import { ToastBanner, type ToastMessage } from '../components/ToastBanner';
import { downloadEventsCsv } from '../lib/csvExport';
import { formatCurrency, formatEventDate, toLocalDateTimeInputValue } from '../lib/format';
import { motionTween } from '../lib/motion';
import type { EventFormPayload, EventItem } from '../types/api';

interface AdminApi {
  listAllEvents: () => Promise<EventItem[]>;
  createEvent: (payload: EventFormPayload) => Promise<EventItem>;
  updateEvent: (id: string, payload: Partial<EventFormPayload>) => Promise<EventItem>;
  deleteEvent: (id: string) => Promise<void>;
  addSeats: (id: string, seats: number) => Promise<EventItem>;
}

const defaultAdminApi: AdminApi = {
  listAllEvents: () => apiClient.listEvents(true),
  createEvent: (p) => apiClient.createEvent(p),
  updateEvent: (id, p) => apiClient.updateEvent(id, p),
  deleteEvent: (id) => apiClient.deleteEvent(id),
  addSeats: (id, seats) => apiClient.addSeats(id, seats),
};

const EMPTY_FORM = {
  eventCode: '',
  name: '',
  venue: '',
  category: 'concert',
  dateTime: '',
  ticketPrice: '45',
  seatsAvailable: '50',
};

export function AdminConsolePage({ apiOverride }: { apiOverride?: AdminApi }) {
  const api = apiOverride ?? defaultAdminApi;

  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [seatInputs, setSeatInputs] = useState<Record<string, string>>({});
  const [catalogQuery, setCatalogQuery] = useState('');
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const notify = (tone: 'success' | 'error', text: string) => {
    setToast({ id: Date.now(), tone, text });
  };

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const list = await api.listAllEvents();
      setEvents(list);
      setSeatInputs((prev) => {
        const next = { ...prev };
        for (const item of list) {
          if (!next[item.id]) next[item.id] = '25';
        }
        return next;
      });
    } catch (err) {
      notify('error', err instanceof ApiError ? err.message : 'Failed to load events');
    } finally {
      setLoading(false);
    }
  }, [api]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const startEdit = (event: EventItem) => {
    setEditingId(event.id);
    setForm({
      eventCode: event.eventCode,
      name: event.name,
      venue: event.venue,
      category: event.category,
      dateTime: toLocalDateTimeInputValue(event.dateTime),
      ticketPrice: String(event.ticketPrice),
      seatsAvailable: String(event.seatsAvailable),
    });
  };

  const cancelEdit = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const payload: EventFormPayload = {
      eventCode: form.eventCode.trim(),
      name: form.name.trim(),
      venue: form.venue.trim(),
      category: form.category.trim(),
      dateTime: new Date(form.dateTime).toISOString(),
      ticketPrice: Number(form.ticketPrice),
      seatsAvailable: Number(form.seatsAvailable),
    };

    try {
      if (editingId) {
        const updated = await api.updateEvent(editingId, payload);
        setEvents((prev) => prev.map((ev) => (ev.id === editingId ? updated : ev)));
        notify('success', `Updated ${updated.name}`);
        cancelEdit();
      } else {
        const created = await api.createEvent(payload);
        setEvents((prev) => [...prev, created]);
        setSeatInputs((prev) => ({ ...prev, [created.id]: '25' }));
        setForm(EMPTY_FORM);
        notify('success', `Created event ${created.eventCode}`);
      }
    } catch (err) {
      notify('error', err instanceof ApiError ? err.message : 'Failed to save event');
    } finally {
      setSaving(false);
    }
  };

  const handleAddSeats = async (eventId: string) => {
    const raw = Number(seatInputs[eventId] ?? '0');
    if (!Number.isInteger(raw) || raw < 1) {
      notify('error', 'Enter a whole number of at least 1 seat to add');
      return;
    }
    try {
      const updated = await api.addSeats(eventId, raw);
      setEvents((prev) => prev.map((ev) => (ev.id === eventId ? updated : ev)));
      notify('success', `Added ${raw} seats to ${updated.name}`);
    } catch (err) {
      notify('error', err instanceof ApiError ? err.message : 'Could not add seats');
    }
  };

  const handleDelete = async (event: EventItem) => {
    try {
      await api.deleteEvent(event.id);
      setEvents((prev) => prev.filter((ev) => ev.id !== event.id));
      if (editingId === event.id) cancelEdit();
      notify('success', `Deleted ${event.name}`);
    } catch (err) {
      notify('error', err instanceof ApiError ? err.message : 'Could not delete event');
    }
  };

  const upcomingCount = useMemo(
    () => events.filter((e) => new Date(e.dateTime).getTime() > Date.now()).length,
    [events]
  );
  const totalSeats = useMemo(
    () => events.reduce((acc, e) => acc + e.seatsAvailable, 0),
    [events]
  );
  const soldOutCount = useMemo(
    () => events.filter((e) => e.seatsAvailable === 0).length,
    [events]
  );

  const filteredEvents = useMemo(() => {
    const q = catalogQuery.trim().toLowerCase();
    if (!q) return events;
    return events.filter(
      (ev) =>
        ev.eventCode.toLowerCase().includes(q) ||
        ev.name.toLowerCase().includes(q) ||
        ev.venue.toLowerCase().includes(q)
    );
  }, [events, catalogQuery]);

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <motion.section
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={motionTween.entrance}
        className="border-b border-[#DCE2EC] pb-6"
      >
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-[#12161F] sm:text-4xl">
              Admin Studio
            </h1>
            <p className="mt-1.5 text-sm text-[#475569]">
              Create events, adjust capacities, update schedules, and manage seat inventory.
            </p>
          </div>

          <button
            type="button"
            disabled={events.length === 0}
            onClick={() => downloadEventsCsv(events)}
            className="inline-flex h-10 items-center gap-2 self-start rounded-lg border border-[#DCE2EC] bg-white px-3.5 text-sm font-semibold text-[#12161F] transition-colors hover:bg-[#F0F3F8] disabled:cursor-not-allowed disabled:opacity-50 sm:self-auto"
          >
            <Download className="h-4 w-4 text-[#475569]" strokeWidth={1.75} />
            Export CSV
          </button>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-[#DCE2EC] bg-white p-4">
            <p className="text-xs font-medium text-[#64748B]">Total events</p>
            <p className="font-mono-tabular mt-1 text-2xl font-bold text-[#12161F]">
              <AnimatedNumber value={events.length} />
            </p>
            <p className="mt-0.5 text-xs text-[#475569]">{upcomingCount} upcoming</p>
          </div>
          <div className="rounded-xl border border-[#DCE2EC] bg-white p-4">
            <p className="text-xs font-medium text-[#64748B]">Available seats</p>
            <p className="font-mono-tabular mt-1 text-2xl font-bold text-[#026CDF]">
              <AnimatedNumber value={totalSeats} />
            </p>
            <p className="mt-0.5 text-xs text-[#475569]">Across catalog</p>
          </div>
          <div className="rounded-xl border border-[#DCE2EC] bg-white p-4">
            <p className="text-xs font-medium text-[#64748B]">Sold out</p>
            <p className="font-mono-tabular mt-1 text-2xl font-bold text-[#DC2626]">
              <AnimatedNumber value={soldOutCount} />
            </p>
            <p className="mt-0.5 text-xs text-[#475569]">Needs seat restock</p>
          </div>
        </div>
      </motion.section>

      <div className="mt-8 grid gap-8 lg:grid-cols-[360px_1fr]">
        <section className="h-fit rounded-xl border border-[#DCE2EC] bg-white p-5 shadow-[0_1px_3px_rgba(2,16,36,0.04)]">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-[#12161F]">
              {editingId ? 'Edit event' : 'Create new event'}
            </h2>
            {editingId && (
              <button
                type="button"
                onClick={cancelEdit}
                className="text-xs font-semibold text-[#026CDF] hover:underline"
              >
                Cancel edit
              </button>
            )}
          </div>

          <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
            <div>
              <label htmlFor="evt-code" className="block text-xs font-semibold text-[#12161F]">
                Event code
              </label>
              <input
                id="evt-code"
                required
                value={form.eventCode}
                onChange={(e) => setForm({ ...form, eventCode: e.target.value })}
                placeholder="CONF-2027-09"
                className="font-mono-tabular mt-1 h-9 w-full rounded-lg border border-[#DCE2EC] bg-[#F8FAFC] px-3 text-sm text-[#12161F]"
              />
            </div>

            <div>
              <label htmlFor="evt-name" className="block text-xs font-semibold text-[#12161F]">
                Event name
              </label>
              <input
                id="evt-name"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Autumn Jazz Quartet"
                className="mt-1 h-9 w-full rounded-lg border border-[#DCE2EC] bg-[#F8FAFC] px-3 text-sm text-[#12161F]"
              />
            </div>

            <div>
              <label htmlFor="evt-venue" className="block text-xs font-semibold text-[#12161F]">
                Venue
              </label>
              <input
                id="evt-venue"
                required
                value={form.venue}
                onChange={(e) => setForm({ ...form, venue: e.target.value })}
                placeholder="Tagore Hall, Ahmedabad"
                className="mt-1 h-9 w-full rounded-lg border border-[#DCE2EC] bg-[#F8FAFC] px-3 text-sm text-[#12161F]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="evt-category" className="block text-xs font-semibold text-[#12161F]">
                  Category
                </label>
                <select
                  id="evt-category"
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  className="mt-1 h-9 w-full rounded-lg border border-[#DCE2EC] bg-[#F8FAFC] px-2.5 text-sm text-[#12161F]"
                >
                  <option value="concert">Concert</option>
                  <option value="conference">Conference</option>
                  <option value="sports">Sports</option>
                  <option value="theatre">Theatre</option>
                </select>
              </div>
              <div>
                <label htmlFor="evt-price" className="block text-xs font-semibold text-[#12161F]">
                  Price ($)
                </label>
                <input
                  id="evt-price"
                  type="number"
                  min={0}
                  step="0.01"
                  required
                  value={form.ticketPrice}
                  onChange={(e) => setForm({ ...form, ticketPrice: e.target.value })}
                  className="font-mono-tabular mt-1 h-9 w-full rounded-lg border border-[#DCE2EC] bg-[#F8FAFC] px-3 text-sm text-[#12161F]"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="evt-datetime" className="block text-xs font-semibold text-[#12161F]">
                  Date & time
                </label>
                <input
                  id="evt-datetime"
                  type="datetime-local"
                  required
                  value={form.dateTime}
                  onChange={(e) => setForm({ ...form, dateTime: e.target.value })}
                  className="mt-1 h-9 w-full rounded-lg border border-[#DCE2EC] bg-[#F8FAFC] px-2.5 text-xs text-[#12161F]"
                />
              </div>
              <div>
                <label htmlFor="evt-seats" className="block text-xs font-semibold text-[#12161F]">
                  Seats
                </label>
                <input
                  id="evt-seats"
                  type="number"
                  min={0}
                  step={1}
                  required
                  value={form.seatsAvailable}
                  onChange={(e) => setForm({ ...form, seatsAvailable: e.target.value })}
                  className="font-mono-tabular mt-1 h-9 w-full rounded-lg border border-[#DCE2EC] bg-[#F8FAFC] px-3 text-sm text-[#12161F]"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#026CDF] px-4 text-sm font-semibold text-white transition-[background-color,transform] duration-100 hover:bg-[#0255B3] active:scale-[0.97] disabled:opacity-60 disabled:active:scale-100 motion-reduce:active:scale-100"
            >
              <PlusCircle className="h-4 w-4" strokeWidth={2} />
              {saving ? 'Saving...' : editingId ? 'Save event changes' : 'Publish event'}
            </button>
          </form>
        </section>

        <section className="space-y-3" aria-label="Manage events">
          {events.length > 0 && (
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]"
                strokeWidth={1.75}
              />
              <input
                id="admin-catalog-filter"
                name="adminCatalogFilter"
                type="search"
                value={catalogQuery}
                onChange={(e) => setCatalogQuery(e.target.value)}
                placeholder="Filter catalog by event code, title, or venue"
                className="h-10 w-full rounded-xl border border-[#DCE2EC] bg-white pl-9 pr-3 text-sm text-[#12161F] placeholder:text-[#64748B]"
              />
            </div>
          )}

          {loading ? (
            <div className="h-48 rounded-xl border border-[#DCE2EC] bg-white/80" />
          ) : events.length === 0 ? (
            <div className="rounded-xl border border-[#DCE2EC] bg-white p-8 text-center text-sm text-[#475569]">
              No events created yet. Publish your first event using the form.
            </div>
          ) : filteredEvents.length === 0 ? (
            <div className="rounded-xl border border-[#DCE2EC] bg-white p-8 text-center text-sm text-[#475569]">
              No events match "{catalogQuery}".
            </div>
          ) : (
            filteredEvents.map((event) => (
              <article
                key={event.id}
                className={`flex flex-col justify-between gap-4 rounded-xl border bg-white p-5 transition-colors sm:flex-row sm:items-center ${
                  editingId === event.id
                    ? 'border-[#026CDF] ring-2 ring-[#026CDF]/20'
                    : 'border-[#DCE2EC]'
                }`}
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-mono-tabular rounded border border-[#DCE2EC] bg-[#F0F3F8] px-2 py-0.5 text-xs text-[#475569]">
                      {event.eventCode}
                    </span>
                    <span className="text-xs font-medium capitalize text-[#026CDF]">
                      {event.category}
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-[#12161F]">{event.name}</h3>
                  <p className="text-xs text-[#475569]">
                    {event.venue} — <span className="whitespace-nowrap">{formatEventDate(event.dateTime)}</span>
                  </p>
                  <div className="font-mono-tabular flex flex-wrap gap-4 text-xs text-[#12161F]">
                    <span className="font-semibold">{formatCurrency(event.ticketPrice)}</span>
                    <span className="text-[#475569]">{event.seatsAvailable} seats available</span>
                  </div>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2 sm:flex-nowrap">
                  <div className="flex items-center gap-1.5">
                    <input
                      id={`add-seats-${event.id}`}
                      name={`addSeats-${event.id}`}
                      type="number"
                      min={1}
                      step={1}
                      aria-label={`Seats to add for ${event.name}`}
                      value={seatInputs[event.id] ?? '25'}
                      onChange={(e) =>
                        setSeatInputs((prev) => ({ ...prev, [event.id]: e.target.value }))
                      }
                      className="font-mono-tabular h-9 w-16 rounded-lg border border-[#DCE2EC] bg-[#F8FAFC] px-2 text-center text-sm text-[#12161F]"
                    />
                    <button
                      type="button"
                      onClick={() => void handleAddSeats(event.id)}
                      className="inline-flex h-9 items-center gap-1 whitespace-nowrap rounded-lg border border-[#DCE2EC] bg-[#F0F3F8] px-3 text-xs font-semibold text-[#12161F] transition-colors hover:bg-[#E2E8F0]"
                    >
                      <Plus className="h-3.5 w-3.5" strokeWidth={2} />
                      Add seats
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => startEdit(event)}
                    aria-label={`Edit ${event.name}`}
                    className="inline-flex h-9 items-center gap-1 whitespace-nowrap rounded-lg border border-[#DCE2EC] bg-white px-3 text-xs font-semibold text-[#12161F] transition-colors hover:bg-[#F0F3F8]"
                  >
                    <Pencil className="h-3.5 w-3.5 text-[#475569]" strokeWidth={1.75} />
                    Edit
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleDelete(event)}
                    aria-label={`Delete ${event.name}`}
                    className="inline-flex h-9 items-center gap-1 whitespace-nowrap rounded-lg border border-[#DC2626]/25 bg-white px-3 text-xs font-semibold text-[#DC2626] transition-colors hover:bg-[#DC2626]/8"
                  >
                    <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                    Delete
                  </button>
                </div>
              </article>
            ))
          )}
        </section>
      </div>

      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
    </main>
  );
}
