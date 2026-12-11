import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AuthContext, type AuthContextValue } from '../src/context/AuthContext';
import { AdminConsolePage } from '../src/pages/AdminConsolePage';

describe('AdminConsolePage', () => {
  it('allows admin to create events and add seats', async () => {
    const user = userEvent.setup();
    const apiMock = {
      listAllEvents: vi.fn().mockResolvedValue([
        {
          id: 'evt-1',
          eventCode: 'CONF-2027-01',
          name: 'Craft Summit',
          venue: 'Tagore Hall',
          category: 'conference',
          dateTime: '2028-06-15T10:00:00.000Z',
          ticketPrice: 75,
          seatsAvailable: 20,
          createdAt: '',
          updatedAt: '',
        },
      ]),
      createEvent: vi.fn().mockResolvedValue({
        id: 'evt-new',
        eventCode: 'NEW-2028',
        name: 'New Showcase',
        venue: 'City Hall',
        category: 'theatre',
        dateTime: '2028-08-01T18:00:00.000Z',
        ticketPrice: 40,
        seatsAvailable: 60,
        createdAt: '',
        updatedAt: '',
      }),
      updateEvent: vi.fn(),
      deleteEvent: vi.fn(),
      addSeats: vi.fn().mockResolvedValue({
        id: 'evt-1',
        eventCode: 'CONF-2027-01',
        name: 'Craft Summit',
        venue: 'Tagore Hall',
        category: 'conference',
        dateTime: '2028-06-15T10:00:00.000Z',
        ticketPrice: 75,
        seatsAvailable: 70,
        createdAt: '',
        updatedAt: '',
      }),
    };

    const adminAuth: AuthContextValue = {
      user: {
        id: 'a1',
        name: 'Admin',
        email: 'admin@eventcraft.local',
        role: 'admin',
        createdAt: '',
        updatedAt: '',
      },
      token: 'admin-jwt',
      isLoading: false,
      login: vi.fn(),
      register: vi.fn(),
      logout: vi.fn(),
    };

    render(
      <AuthContext.Provider value={adminAuth}>
        <MemoryRouter>
          <AdminConsolePage apiOverride={apiMock} />
        </MemoryRouter>
      </AuthContext.Provider>
    );

    expect(await screen.findByText('Craft Summit')).toBeInTheDocument();

    const addSeatsInput = screen.getByLabelText(/seats to add for craft summit/i);
    await user.clear(addSeatsInput);
    await user.type(addSeatsInput, '50');
    await user.click(screen.getByRole('button', { name: /add seats/i }));

    await waitFor(() => {
      expect(apiMock.addSeats).toHaveBeenCalledWith('evt-1', 50);
    });
  });
});
