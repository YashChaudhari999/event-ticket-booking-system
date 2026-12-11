import type { EventItem } from '../types/api';

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Formats the event catalog as an RFC 4180 CSV document.
 */
export function buildEventsCsv(events: EventItem[]): string {
  const header = 'eventCode,name,venue,category,dateTime,ticketPrice,seatsAvailable';
  const rows = events.map((event) =>
    [
      escapeCsvCell(event.eventCode),
      escapeCsvCell(event.name),
      escapeCsvCell(event.venue),
      escapeCsvCell(event.category),
      escapeCsvCell(event.dateTime),
      escapeCsvCell(event.ticketPrice.toFixed(2)),
      escapeCsvCell(event.seatsAvailable),
    ].join(',')
  );
  return [header, ...rows].join('\r\n');
}

export function downloadEventsCsv(events: EventItem[]): void {
  const csv = buildEventsCsv(events);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'eventcraft-catalog.csv';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
