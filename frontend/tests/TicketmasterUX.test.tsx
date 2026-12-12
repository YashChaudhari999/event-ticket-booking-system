import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { EventDetailModal } from '../src/components/EventDetailModal';
import { AuthContext, type AuthContextValue } from '../src/context/AuthContext';
import { EventsDashboardPage } from '../src/pages/EventsDashboardPage';
import type { EventItem } from '../src/types/api';

const sampleEvents: EventItem[] = [
  {
    id: 'tm-1',
    eventCode: 'CONC-2028-01',
    name: 'Global Arena World Tour',
    venue: 'Narendra Modi Stadium, Ahmedabad',
    category: 'concert',
    dateTime: '2028-06-15T19:30:00.000Z',
    ticketPrice: 120,
    seatsAvailable: 14,
    createdAt: '',
    updatedAt: '',
  },
];

describe('Ticketmaster UI/UX Patterns (RED -> GREEN)', () => {
  it('switches between Grid card view and Ticketmaster List row view on EventsDashboardPage', async () => {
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
          <EventsDashboardPage
            apiOverride={{
              listEvents: vi.fn().mockResolvedValue(sampleEvents),
              searchEvents: vi.fn().mockResolvedValue(sampleEvents),
              bookEvent: vi.fn(),
            }}
          />
        </MemoryRouter>
      </AuthContext.Provider>
    );

    expect(await screen.findByText('Global Arena World Tour')).toBeInTheDocument();

    const listBtn = screen.getByRole('button', { name: /list view/i });
    await user.click(listBtn);

    expect(screen.getByTestId('event-row-tm-1')).toBeInTheDocument();
  });

  it('displays an active 08:00 ticket hold timer inside EventDetailModal', () => {
    render(
      <EventDetailModal
        event={sampleEvents[0]!}
        isBooking={false}
        onBook={vi.fn()}
        onClose={vi.fn()}
      />
    );

    expect(screen.getByText(/tickets held for/i)).toBeInTheDocument();
    expect(screen.getByText('08:00')).toBeInTheDocument();
  });
});
