import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { Navbar } from '../src/components/Navbar';
import { AuthContext, type AuthContextValue } from '../src/context/AuthContext';
import { AdminConsolePage } from '../src/pages/AdminConsolePage';
import { EventsDashboardPage } from '../src/pages/EventsDashboardPage';
import type { EventItem } from '../src/types/api';

const futureEvent: EventItem = {
  id: 'e1',
  eventCode: 'CONC-1',
  name: 'Riverfront Jazz',
  venue: 'Sabarmati Amphitheatre',
  category: 'concert',
  dateTime: '2028-05-10T18:00:00.000Z',
  ticketPrice: 45,
  seatsAvailable: 50,
  createdAt: '',
  updatedAt: '',
};

describe('Navbar Role Navigation & Filter Workflows', () => {
  it('shows Admin studio link only for admin role and calls logout', async () => {
    const user = userEvent.setup();
    const logout = vi.fn();

    const regularAuth: AuthContextValue = {
      user: {
        id: 'u1',
        name: 'Member User',
        email: 'member@example.com',
        role: 'user',
        createdAt: '',
        updatedAt: '',
      },
      token: 't1',
      isLoading: false,
      login: vi.fn(),
      register: vi.fn(),
      logout,
    };

    const { rerender } = render(
      <AuthContext.Provider value={regularAuth}>
        <MemoryRouter>
          <Navbar />
        </MemoryRouter>
      </AuthContext.Provider>
    );

    expect(screen.queryByRole('link', { name: /admin studio/i })).not.toBeInTheDocument();

    rerender(
      <AuthContext.Provider
        value={{
          ...regularAuth,
          user: { ...regularAuth.user!, role: 'admin', name: 'Admin User' },
        }}
      >
        <MemoryRouter>
          <Navbar />
        </MemoryRouter>
      </AuthContext.Provider>
    );

    expect(screen.getByRole('link', { name: /admin studio/i })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /sign out/i }));
    expect(logout).toHaveBeenCalledTimes(1);
  });

  it('filters events by category and keyword search on EventsDashboardPage', async () => {
    const user = userEvent.setup();
    const apiMock = {
      listEvents: vi.fn().mockResolvedValue([futureEvent]),
      searchEvents: vi.fn().mockResolvedValue([futureEvent]),
      bookEvent: vi.fn(),
    };

    const authValue: AuthContextValue = {
      user: {
        id: 'u1',
        name: 'Member',
        email: 'm@example.com',
        role: 'user',
        createdAt: '',
        updatedAt: '',
      },
      token: 't1',
      isLoading: false,
      login: vi.fn(),
      register: vi.fn(),
      logout: vi.fn(),
    };

    render(
      <AuthContext.Provider value={authValue}>
        <MemoryRouter>
          <EventsDashboardPage apiOverride={apiMock} />
        </MemoryRouter>
      </AuthContext.Provider>
    );

    expect(await screen.findByText('Riverfront Jazz')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^concert$/i }));
    await waitFor(() => {
      expect(apiMock.searchEvents).toHaveBeenCalledWith(
        expect.objectContaining({ category: 'concert' })
      );
    });

    await user.type(screen.getByPlaceholderText(/event title/i), 'Riverfront');
    await user.click(screen.getByRole('button', { name: /^search$/i }));
    await waitFor(() => {
      expect(apiMock.searchEvents).toHaveBeenCalledWith(
        expect.objectContaining({ name: 'Riverfront', category: 'concert' })
      );
    });
  });

  it('creates and deletes an event from AdminConsolePage', async () => {
    const user = userEvent.setup();
    const apiMock = {
      listAllEvents: vi.fn().mockResolvedValue([]),
      createEvent: vi.fn().mockResolvedValue(futureEvent),
      updateEvent: vi.fn(),
      deleteEvent: vi.fn().mockResolvedValue(undefined),
      addSeats: vi.fn(),
    };

    const adminAuth: AuthContextValue = {
      user: {
        id: 'a1',
        name: 'Admin',
        email: 'a@example.com',
        role: 'admin',
        createdAt: '',
        updatedAt: '',
      },
      token: 't1',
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

    await screen.findByText(/no events created yet/i);
    await user.type(screen.getByLabelText(/event code/i), 'CONC-1');
    await user.type(screen.getByLabelText(/event name/i), 'Riverfront Jazz');
    await user.type(screen.getByLabelText(/venue/i), 'Sabarmati Amphitheatre');
    await user.type(screen.getByLabelText(/date & time/i), '2028-05-10T18:00');
    await user.click(screen.getByRole('button', { name: /publish event/i }));

    await waitFor(() => {
      expect(apiMock.createEvent).toHaveBeenCalledTimes(1);
    });
    expect(await screen.findByText('Riverfront Jazz')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /delete riverfront jazz/i }));
    await waitFor(() => {
      expect(apiMock.deleteEvent).toHaveBeenCalledWith('e1');
    });
  });
});
