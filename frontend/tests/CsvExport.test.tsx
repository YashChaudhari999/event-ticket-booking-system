import { describe, expect, it } from 'vitest';
import { buildEventsCsv } from '../src/lib/csvExport';
import type { EventItem } from '../src/types/api';

describe('Admin CSV Catalog Export (RED -> GREEN)', () => {
  it('escapes commas and quotes cleanly according to RFC 4180', () => {
    const events: EventItem[] = [
      {
        id: 'e1',
        eventCode: 'CONF-01',
        name: 'Craft "XP" Summit',
        venue: 'Tagore Hall, Ahmedabad',
        category: 'conference',
        dateTime: '2028-06-15T10:00:00.000Z',
        ticketPrice: 79,
        seatsAvailable: 120,
        createdAt: '',
        updatedAt: '',
      },
    ];

    const csv = buildEventsCsv(events);
    const lines = csv.split('\r\n');
    expect(lines[0]).toBe('eventCode,name,venue,category,dateTime,ticketPrice,seatsAvailable');
    expect(lines[1]).toBe(
      'CONF-01,"Craft ""XP"" Summit","Tagore Hall, Ahmedabad",conference,2028-06-15T10:00:00.000Z,79.00,120'
    );
  });
});
