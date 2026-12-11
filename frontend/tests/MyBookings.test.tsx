import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AuthContext, type AuthContextValue } from '../src/context/AuthContext';
import { MyBookingsPage } from '../src/pages/MyBookingsPage';
import type { BookingItem } from '../src/types/api';

const sampleBookings: BookingItem[] = [
  {
    id: 'bk-future',
    userId: 'u1',
    eventId: 'evt-1',
    tickets: 2,
    totalPrice: 150,
    bookedAt: '2026-12-11T12:00:00.000Z',
    status: 'confirmed',
    event: {
      id: 'evt-1',
      eventCode: 'CONF-2027-01',
      name: 'Craftsmanship Summit',
      venue: 'Ahmedabad Hall',
      category: 'conference',
      dateTime: '2028-06-15T10:00:00.000Z',
      ticketPrice: 75,
    },
  },
  {
    id: 'bk-cancelled',
    userId: 'u1',
    eventId: 'evt-2',
    tickets: 1,
    totalPrice: 50,
    bookedAt: '2026-12-10T12:00:00.000Z',
    status: 'cancelled',
    event: {
      id: 'evt-2',
      eventCode: 'CONC-2027-02',
      name: 'Cancelled Show',
      venue: 'Main Arena',
      category: 'concert',
      dateTime: '2028-07-15T19:00:00.000Z',
      ticketPrice: 50,
    },
  },
];

describe('MyBookingsPage', () => {
  it('renders bookings and lets user cancel confirmed upcoming bookings only', async () => {
    const user = userEvent.setup();
    const cancelBooking = vi.fn().mockResolvedValue({
      booking: { ...sampleBookings[0]!, status: 'cancelled' },
      seatsAvailable: 22,
    });
    const listMyBookings = vi.fn().mockResolvedValue(sampleBookings);

    const authValue: AuthContextValue = {
      user: {
        id: 'u1',
        name: 'Riya',
        email: 'riya@example.com',
        role: 'user',
        createdAt: '',
        updatedAt: '',
      },
      token: 'fake-jwt',
      isLoading: false,
      login: vi.fn(),
      register: vi.fn(),
      logout: vi.fn(),
    };

    render(
      <AuthContext.Provider value={authValue}>
        <MemoryRouter>
          <MyBookingsPage apiOverride={{ listMyBookings, cancelBooking }} />
        </MemoryRouter>
      </AuthContext.Provider>
    );

    expect(await screen.findByText('Craftsmanship Summit')).toBeInTheDocument();
    expect(screen.getByText('Cancelled Show')).toBeInTheDocument();

    const cancelButtons = screen.getAllByRole('button', { name: /cancel booking/i });
    expect(cancelButtons).toHaveLength(1);

    await user.click(cancelButtons[0]!);
    const confirmBtn = await screen.findByRole('button', { name: /confirm cancellation/i });
    await user.click(confirmBtn);

    await waitFor(() => {
      expect(cancelBooking).toHaveBeenCalledWith('bk-future');
    });
  });
});
