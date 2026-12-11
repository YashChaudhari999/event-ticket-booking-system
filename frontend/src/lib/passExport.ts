import type { BookingItem } from '../types/api';

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

function toIcsUtcDate(date: Date): string {
  return date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

/**
 * Generates an RFC 5545 iCalendar (.ics) file string for a confirmed booking.
 */
export function buildIcsCalendarEvent(booking: BookingItem): string {
  const event = booking.event;
  const start = event ? new Date(event.dateTime) : new Date(booking.bookedAt);
  const end = new Date(start.getTime() + 2 * 60 * 60 * 1000);
  const title = event?.name ?? 'EventCraft Reservation';
  const venue = event?.venue ?? 'Venue TBD';
  const code = event?.eventCode ?? booking.eventId;

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//EventCraft//Box Office//EN',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:${booking.id}@eventcraft.local`,
    `DTSTAMP:${toIcsUtcDate(new Date(booking.bookedAt))}`,
    `DTSTART:${toIcsUtcDate(start)}`,
    `DTEND:${toIcsUtcDate(end)}`,
    `SUMMARY:${escapeIcsText(title)}`,
    `LOCATION:${escapeIcsText(venue)}`,
    `DESCRIPTION:${escapeIcsText(`Event Code: ${code} | Tickets: ${booking.tickets} | Booking ID: ${booking.id}`)}`,
    'STATUS:CONFIRMED',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
}

export function downloadIcsFile(booking: BookingItem): void {
  const ics = buildIcsCalendarEvent(booking);
  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const slug = (booking.event?.eventCode ?? 'eventcraft-pass')
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-');
  link.href = url;
  link.download = `${slug}.ics`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Generates a deterministic square matrix with 3 finder corners for a visual ticket pass stamp.
 */
export function generatePassMatrix(seed: string, size = 11): boolean[][] {
  const grid: boolean[][] = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => false)
  );

  // Deterministic FNV-1a style hash stream from seed
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  const placeFinder = (top: number, left: number) => {
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        grid[top + r]![left + c] = r === 0 || r === 2 || c === 0 || c === 2;
      }
    }
  };

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      hash ^= (r * 31 + c * 17) & 0xff;
      hash = Math.imul(hash, 16777619);
      grid[r]![c] = ((hash >>> 0) & 1) === 1;
    }
  }

  // Place 3 crisp corner finder anchors (top-left, top-right, bottom-left)
  placeFinder(0, 0);
  placeFinder(0, size - 3);
  placeFinder(size - 3, 0);

  return grid;
}
