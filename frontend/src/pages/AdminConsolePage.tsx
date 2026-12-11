import { Download, Pencil, Plus, PlusCircle, Search, Trash2 } from 'lucide-react';
import { motion } from 'motion/react';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { ApiError, apiClient } from '../api/client';
import { ToastBanner, type ToastMessage } from '../components/ToastBanner';
import { downloadEventsCsv } from '../lib/csvExport';
import { formatCurrency, formatEventDate, toLocalDateTimeInputValue } from '../lib/format';
import { motionScale, motionSpring, motionTween } from '../lib/motion';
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
        className="border-b border-[rgba(28,25,23,0.1)] pb-6"
      >
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h1 className="text-3xl tracking-tight text-[#1C1917] sm:text-4xl">
              Admin Studio
            </h1>
            <p className="mt-1.5 text-sm text-[#57534E]">
              Create events, adjust capacities, update schedules, and manage seat inventory.
            </p>
          </div>

          <button
            type="button"
            disabled={events.length === 0}
            onClick={() => downloadEventsCsv(events)}
            className="inline-flex h-10 items-center gap-2 self-start rounded-lg border border-[rgba(28,25,23,0.14)] bg-[#FDFBF7] px-3.5 text-sm font-medium text-[#1C1917] transition-colors hover:bg-[#EFE9DF] disabled:cursor-not-allowed disabled:opacity-50 sm:self-auto"
          >
            <Download className="h-4 w-4 text-[#57534E]" strokeWidth={1.5} />
            Export CSV
          </button>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-[rgba(28,25,23,0.1)] bg-[#FDFBF7] p-4">
            <p className="text-xs text-[#78716C]">Total events</p>
            <p className="font-mono-tabular mt-1 text-2xl font-medium text-[#1C1917]">
              {events.length}
            </p>
            <p className="mt-0.5 text-xs text-[#57534E]">{upcomingCount} upcoming</p>
          </div>
          <div className="rounded-xl border border-[rgba(28,25,23,0.1)] bg-[#FDFBF7] p-4">
            <p className="text-xs text-[#78716C]">Available seats</p>
            <p className="font-mono-tabular mt-1 text-2xl font-medium text-[#1C1917]">
              {totalSeats}
            </p>
            <p className="mt-0.5 text-xs text-[#57534E]">Across catalog</p>
          </div>
          <div className="rounded-xl border border-[rgba(28,25,23,0.1)] bg-[#FDFBF7] p-4">
            <p className="text-xs text-[#78716C]">Sold out</p>
            <p className="font-mono-tabular mt-1 text-2xl font-medium text-[#C2410C]">
              {soldOutCount}
            </p>
            <p className="mt-0.5 text-xs text-[#57534E]">Needs seat restock</p>
          </div>
        </div>
      </motion.section>

      <div className="mt-8 grid gap-8 lg:grid-cols-[360px_1fr]">
        <section className="h-fit rounded-2xl border border-[rgba(28,25,23,0.11)] bg-[#FDFBF7] p-5 shadow-[0_1px_3px_rgba(28,25,23,0.04)]">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-[#1C1917]">
              {editingId ? 'Edit event' : 'Create new event'}
            </h2>
            {editingId && (
              <button
                type="button"
                onClick={cancelEdit}
                className="text-xs font-medium text-[#57534E] hover:text-[#1C1917]"
              >
                Cancel edit
              </button>
            )}
          </div>

          <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
            <div>
              <label htmlFor="evt-code" className="block text-xs font-medium text-[#1C1917]">
                Event code
              </label>
              <input
                id="evt-code"
                required
                value={form.eventCode}
                onChange={(e) => setForm({ ...form, eventCode: e.target.value })}
                placeholder="CONF-2027-09"
                className="font-mono-tabular mt-1 h-9 w-full rounded-lg border border-[rgba(28,25,23,0.14)] bg-[#F7F4EE]/50 px-3 text-sm text-[#1C1917]"
              />
            </div>

            <div>
              <label htmlFor="evt-name" className="block text-xs font-medium text-[#1C1917]">
                Event name
              </label>
              <input
                id="evt-name"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Autumn Jazz Quartet"
                className="mt-1 h-9 w-full rounded-lg border border-[rgba(28,25,23,0.14)] bg-[#F7F4EE]/50 px-3 text-sm text-[#1C1917]"
              />
            </div>

            <div>
              <label htmlFor="evt-venue" className="block text-xs font-medium text-[#1C1917]">
                Venue
              </label>
              <input
                id="evt-venue"
                required
                value={form.venue}
                onChange={(e) => setForm({ ...form, venue: e.target.value })}
                placeholder="Tagore Hall, Ahmedabad"
                className="mt-1 h-9 w-full rounded-lg border border-[rgba(28,25,23,0.14)] bg-[#F7F4EE]/50 px-3 text-sm text-[#1C1917]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="evt-category" className="block text-xs font-medium text-[#1C1917]">
                  Category
                </label>
                <select
                  id="evt-category"
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  className="mt-1 h-9 w-full rounded-lg border border-[rgba(28,25,23,0.14)] bg-[#F7F4EE]/50 px-2.5 text-sm text-[#1C1917]"
                >
                  <option value="concert">Concert</option>
                  <option value="conference">Conference</option>
                  <option value="sports">Sports</option>
                  <option value="theatre">Theatre</option>
                </select>
              </div>
              <div>
                <label htmlFor="evt-price" className="block text-xs font-medium text-[#1C1917]">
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
                  className="font-mono-tabular mt-1 h-9 w-full rounded-lg border border-[rgba(28,25,23,0.14)] bg-[#F7F4EE]/50 px-3 text-sm text-[#1C1917]"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="evt-datetime" className="block text-xs font-medium text-[#1C1917]">
                  Date & time
                </label>
                <input
                  id="evt-datetime"
                  type="datetime-local"
                  required
                  value={form.dateTime}
                  onChange={(e) => setForm({ ...form, dateTime: e.target.value })}
                  className="mt-1 h-9 w-full rounded-lg border border-[rgba(28,25,23,0.14)] bg-[#F7F4EE]/50 px-2.5 text-xs text-[#1C1917]"
                />
              </div>
              <div>
                <label htmlFor="evt-seats" className="block text-xs font-medium text-[#1C1917]">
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
                  className="font-mono-tabular mt-1 h-9 w-full rounded-lg border border-[rgba(28,25,23,0.14)] bg-[#F7F4EE]/50 px-3 text-sm text-[#1C1917]"
                />
              </div>
            </div>

            <motion.button
              type="submit"
              disabled={saving}
              whileTap={saving ? undefined : { transform: `scale(${motionScale.press})` }}
              transition={motionSpring.press}
              className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#C2410C] px-4 text-sm font-medium text-white transition-colors hover:bg-[#9A3412] disabled:opacity-60"
            >
              <PlusCircle className="h-4 w-4" strokeWidth={1.75} />
              {saving ? 'Saving...' : editingId ? 'Save event changes' : 'Publish event'}
            </motion.button>
          </form>
        </section>

        <section className="space-y-3" aria-label="Manage events">
          {events.length > 0 && (
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#78716C]"
                strokeWidth={1.5}
              />
              <input
                id="admin-catalog-filter"
                name="adminCatalogFilter"
                type="search"
                value={catalogQuery}
                onChange={(e) => setCatalogQuery(e.target.value)}
                placeholder="Filter catalog by event code, title, or venue"
                className="h-10 w-full rounded-xl border border-[rgba(28,25,23,0.12)] bg-[#FDFBF7] pl-9 pr-3 text-sm text-[#1C1917] placeholder:text-[#78716C]"
              />
            </div>
          )}

          {loading ? (
            <div className="h-48 rounded-2xl border border-[rgba(28,25,23,0.08)] bg-[#FDFBF7]/70" />
          ) : events.length === 0 ? (
            <div className="rounded-2xl border border-[rgba(28,25,23,0.1)] bg-[#FDFBF7] p-8 text-center text-sm text-[#57534E]">
              No events created yet. Publish your first event using the form.
            </div>
          ) : filteredEvents.length === 0 ? (
            <div className="rounded-2xl border border-[rgba(28,25,23,0.1)] bg-[#FDFBF7] p-8 text-center text-sm text-[#57534E]">
              No events match "{catalogQuery}".
            </div>
          ) : (
            filteredEvents.map((event) => (
              <article
                key={event.id}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-[rgba(28,25,23,0.11)] bg-[#FDFBF7] p-5 sm:flex-row sm:items-center"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-mono-tabular rounded border border-[rgba(28,25,23,0.1)] bg-[#EFE9DF] px-2 py-0.5 text-xs text-[#57534E]">
                      {event.eventCode}
                    </span>
                    <span className="text-xs capitalize text-[#78716C]">{event.category}</span>
                  </div>
                  <h3 className="text-base font-semibold text-[#1C1917]">{event.name}</h3>
                  <p className="text-xs text-[#57534E]">
                    {event.venue} — <span className="whitespace-nowrap">{formatEventDate(event.dateTime)}</span>
                  </p>
                  <div className="font-mono-tabular flex flex-wrap gap-4 text-xs text-[#1C1917]">
                    <span>{formatCurrency(event.ticketPrice)}</span>
                    <span className="text-[#57534E]">{event.seatsAvailable} seats available</span>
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
                      className="font-mono-tabular h-9 w-16 rounded-lg border border-[rgba(28,25,23,0.14)] bg-[#F7F4EE] px-2 text-center text-sm text-[#1C1917]"
                    />
                    <button
                      type="button"
                      onClick={() => void handleAddSeats(event.id)}
                      className="inline-flex h-9 items-center gap-1 whitespace-nowrap rounded-lg border border-[rgba(28,25,23,0.14)] bg-[#EFE9DF] px-3 text-xs font-medium text-[#1C1917] transition-colors hover:bg-[#E5DEC9]"
                    >
                      <Plus className="h-3.5 w-3.5" strokeWidth={1.75} />
                      Add seats
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => startEdit(event)}
                    aria-label={`Edit ${event.name}`}
                    className="inline-flex h-9 items-center gap-1 whitespace-nowrap rounded-lg border border-[rgba(28,25,23,0.12)] bg-[#FDFBF7] px-3 text-xs font-medium text-[#1C1917] transition-colors hover:bg-[#EFE9DF]"
                  >
                    <Pencil className="h-3.5 w-3.5 text-[#57534E]" strokeWidth={1.5} />
                    Edit
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleDelete(event)}
                    aria-label={`Delete ${event.name}`}
                    className="inline-flex h-9 items-center gap-1 whitespace-nowrap rounded-lg border border-[#B91C1C]/25 bg-[#FDFBF7] px-3 text-xs font-medium text-[#B91C1C] transition-colors hover:bg-[#B91C1C]/8"
                  >
                    <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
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
