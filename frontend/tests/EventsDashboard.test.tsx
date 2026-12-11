import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { EventsDashboardPage } from '../src/pages/EventsDashboardPage';
import { AuthContext, type AuthContextValue } from '../src/context/AuthContext';
import type { EventItem } from '../src/types/api';

const mockEvents: EventItem[] = [
  {
    id: 'evt-1',
    eventCode: 'CONF-2027-01',
    name: 'Craftsmanship Summit',
    venue: 'Ahmedabad Hall',
    category: 'conference',
    dateTime: '2028-06-15T10:00:00.000Z',
    ticketPrice: 75,
    seatsAvailable: 20,
    createdAt: '2026-12-11T00:00:00.000Z',
    updatedAt: '2026-12-11T00:00:00.000Z',
  },
  {
    id: 'evt-2',
    eventCode: 'SOLD-2027-02',
    name: 'Acoustic Night',
    venue: 'Blue Note',
    category: 'concert',
    dateTime: '2028-07-15T19:00:00.000Z',
    ticketPrice: 50,
    seatsAvailable: 0,
    createdAt: '2026-12-11T00:00:00.000Z',
    updatedAt: '2026-12-11T00:00:00.000Z',
  },
  {
    id: 'evt-3',
    eventCode: 'PAST-2020-03',
    name: 'Started Expo',
    venue: 'Old Atrium',
    category: 'conference',
    dateTime: '2020-01-01T10:00:00.000Z',
    ticketPrice: 30,
    seatsAvailable: 15,
    createdAt: '2026-12-11T00:00:00.000Z',
    updatedAt: '2026-12-11T00:00:00.000Z',
  },
];

function renderWithAuth(ui: React.ReactElement) {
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
  return render(
    <AuthContext.Provider value={authValue}>
      <MemoryRouter>{ui}</MemoryRouter>
    </AuthContext.Provider>
  );
}

describe('EventsDashboardPage', () => {
  it('displays events, disables Book on sold-out and started events, and books selected ticket count', async () => {
    const user = userEvent.setup();
    const apiMock = {
      listEvents: vi.fn().mockResolvedValue(mockEvents),
      searchEvents: vi.fn().mockResolvedValue([mockEvents[0]]),
      bookEvent: vi.fn().mockResolvedValue({
        booking: {
          id: 'b1',
          userId: 'u1',
          eventId: 'evt-1',
          tickets: 2,
          totalPrice: 150,
          bookedAt: '2026-12-11T12:00:00.000Z',
          status: 'confirmed',
        },
        seatsAvailable: 18,
      }),
    };

    renderWithAuth(<EventsDashboardPage apiOverride={apiMock} />);

    expect(await screen.findByText('Craftsmanship Summit')).toBeInTheDocument();
    expect(screen.getByText('Acoustic Night')).toBeInTheDocument();
    expect(screen.getByText('Started Expo')).toBeInTheDocument();

    const bookButtons = screen.getAllByRole('button', { name: /book|sold out|event started/i });
    expect(bookButtons[0]).toBeEnabled();
    expect(bookButtons[1]).toBeDisabled();
    expect(bookButtons[2]).toBeDisabled();

    // Increase ticket count to 2 for Craftsmanship Summit and book
    const incrementBtn = screen.getByRole('button', {
      name: /increase tickets for craftsmanship summit/i,
    });
    await user.click(incrementBtn);
    await user.click(bookButtons[0]!);

    await waitFor(() => {
      expect(apiMock.bookEvent).toHaveBeenCalledWith('evt-1', 2);
    });
    expect(await screen.findByText(/18 seats left/i)).toBeInTheDocument();
  });
});
