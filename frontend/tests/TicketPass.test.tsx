import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { TicketPassModal } from '../src/components/TicketPassModal';
import { AuthContext, type AuthContextValue } from '../src/context/AuthContext';
import { buildIcsCalendarEvent, generatePassMatrix } from '../src/lib/passExport';
import { MyBookingsPage } from '../src/pages/MyBookingsPage';
import type { BookingItem } from '../src/types/api';

const confirmedBooking: BookingItem = {
  id: 'bk-pass-001',
  userId: 'u1',
  eventId: 'evt-1',
  tickets: 2,
  totalPrice: 158,
  bookedAt: '2026-12-11T12:00:00.000Z',
  status: 'confirmed',
  event: {
    id: 'evt-1',
    eventCode: 'CONF-2027-01',
    name: 'Software Craftsmanship & XP Summit',
    venue: 'Tagore Memorial Hall, Ahmedabad',
    category: 'conference',
    dateTime: '2028-06-15T10:00:00.000Z',
    ticketPrice: 79,
  },
};

describe('Digital Pass & Calendar Export (RED -> GREEN)', () => {
  it('generates a valid RFC 5545 ICS calendar payload with escaped venue and summary', () => {
    const ics = buildIcsCalendarEvent(confirmedBooking);
    expect(ics).toContain('BEGIN:VCALENDAR');
    expect(ics).toContain('BEGIN:VEVENT');
    expect(ics).toContain('SUMMARY:Software Craftsmanship & XP Summit');
    expect(ics).toContain('LOCATION:Tagore Memorial Hall\\, Ahmedabad');
    expect(ics).toContain('DTSTART:20280615T100000Z');
    expect(ics).toContain('END:VCALENDAR');
  });

  it('generates a deterministic square pass matrix with corner finder anchors', () => {
    const m1 = generatePassMatrix('bk-pass-001:CONF-2027-01', 11);
    const m2 = generatePassMatrix('bk-pass-001:CONF-2027-01', 11);
    expect(m1).toHaveLength(11);
    expect(m1[0]).toHaveLength(11);
    expect(m1).toEqual(m2);
    // Top-left finder anchor is filled
    expect(m1[0]![0]).toBe(true);
    expect(m1[1]![1]).toBe(false);
  });

  it('renders TicketPassModal with pass details, copy ID feedback, and calendar download trigger', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });

    render(
      <TicketPassModal
        booking={confirmedBooking}
        attendeeName="Riya Sharma"
        onClose={onClose}
      />
    );

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('Software Craftsmanship & XP Summit')).toBeInTheDocument();
    expect(screen.getByText('Riya Sharma')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /copy booking id/i }));
    expect(writeText).toHaveBeenCalledWith('bk-pass-001');
    expect(await screen.findByText(/copied/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /close pass/i }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('keeps View pass button visible and interactive after opening and closing the pass modal', async () => {
    const user = userEvent.setup();
    const authValue: AuthContextValue = {
      user: {
        id: 'u1',
        name: 'Riya Sharma',
        email: 'riya@example.com',
        role: 'user',
        createdAt: '',
        updatedAt: '',
      },
      token: 'jwt',
      isLoading: false,
      login: vi.fn(),
      register: vi.fn(),
      logout: vi.fn(),
    };

    render(
      <AuthContext.Provider value={authValue}>
        <MemoryRouter>
          <MyBookingsPage
            apiOverride={{
              listMyBookings: vi.fn().mockResolvedValue([confirmedBooking]),
              cancelBooking: vi.fn(),
            }}
          />
        </MemoryRouter>
      </AuthContext.Provider>
    );

    const viewPassBtn = await screen.findByRole('button', { name: /view pass/i });
    await user.click(viewPassBtn);
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /close pass/i }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    const viewPassAfterClose = screen.getByRole('button', { name: /view pass/i });
    expect(viewPassAfterClose).toBeVisible();
    await user.click(viewPassAfterClose);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });
});
