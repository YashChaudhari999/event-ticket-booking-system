import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { EventDetailModal } from '../src/components/EventDetailModal';
import { AuthContext, type AuthContextValue } from '../src/context/AuthContext';
import { MyBookingsPage } from '../src/pages/MyBookingsPage';
import type { BookingItem, EventItem } from '../src/types/api';

const sampleEvent: EventItem = {
  id: 'evt-det-1',
  eventCode: 'CONF-2028-01',
  name: 'Architecture Craft Forum',
  venue: 'Tagore Hall, Ahmedabad',
  category: 'conference',
  dateTime: '2028-06-15T10:00:00.000Z',
  ticketPrice: 85,
  seatsAvailable: 9,
  createdAt: '',
  updatedAt: '',
};

const mixedBookings: BookingItem[] = [
  {
    id: 'b-conf',
    userId: 'u1',
    eventId: 'e1',
    tickets: 2,
    totalPrice: 170,
    bookedAt: '2026-12-11T10:00:00.000Z',
    status: 'confirmed',
    event: {
      id: 'e1',
      eventCode: 'C-1',
      name: 'Confirmed Event',
      venue: 'Hall A',
      category: 'conference',
      dateTime: '2028-06-15T10:00:00.000Z',
      ticketPrice: 85,
    },
  },
  {
    id: 'b-canc',
    userId: 'u1',
    eventId: 'e2',
    tickets: 1,
    totalPrice: 40,
    bookedAt: '2026-12-10T10:00:00.000Z',
    status: 'cancelled',
    event: {
      id: 'e2',
      eventCode: 'C-2',
      name: 'Cancelled Event',
      venue: 'Hall B',
      category: 'concert',
      dateTime: '2028-07-15T10:00:00.000Z',
      ticketPrice: 40,
    },
  },
];

describe('EventDetailModal & MyBookings Status Filters (RED -> GREEN)', () => {
  it('renders EventDetailModal with transparent pricing and books tickets', async () => {
    const user = userEvent.setup();
    const onBook = vi.fn().mockResolvedValue(undefined);
    const onClose = vi.fn();

    render(
      <EventDetailModal
        event={sampleEvent}
        isBooking={false}
        onBook={onBook}
        onClose={onClose}
      />
    );

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('Architecture Craft Forum')).toBeInTheDocument();
    expect(screen.getByText(/no hidden fees/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /book 1 ticket/i }));
    expect(onBook).toHaveBeenCalledWith('evt-det-1', 1);
  });

  it('filters bookings by All, Confirmed, and Cancelled tabs on MyBookingsPage', async () => {
    const user = userEvent.setup();
    const authValue: AuthContextValue = {
      user: {
        id: 'u1',
        name: 'Riya',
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
              listMyBookings: vi.fn().mockResolvedValue(mixedBookings),
              cancelBooking: vi.fn(),
            }}
          />
        </MemoryRouter>
      </AuthContext.Provider>
    );

    expect(await screen.findByText('Confirmed Event')).toBeInTheDocument();
    expect(screen.getByText('Cancelled Event')).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: /confirmed/i }));
    expect(screen.getByText('Confirmed Event')).toBeInTheDocument();
    expect(screen.queryByText('Cancelled Event')).not.toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: /cancelled/i }));
    expect(screen.queryByText('Confirmed Event')).not.toBeInTheDocument();
    expect(screen.getByText('Cancelled Event')).toBeInTheDocument();
  });
});
