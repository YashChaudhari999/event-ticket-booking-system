import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AnimatedNumber } from '../src/components/AnimatedNumber';
import { EventDetailModal } from '../src/components/EventDetailModal';
import { TicketCard } from '../src/components/TicketCard';
import { TicketPassModal } from '../src/components/TicketPassModal';
import { AuthContext, type AuthContextValue } from '../src/context/AuthContext';
import { formatCurrency } from '../src/lib/format';
import { EventsDashboardPage } from '../src/pages/EventsDashboardPage';
import { MyBookingsPage } from '../src/pages/MyBookingsPage';
import type { BookingItem, EventItem } from '../src/types/api';

const sampleEvent: EventItem = {
  id: 'evt-ui-1',
  eventCode: 'CONC-2028-11',
  name: 'Symphony of Motion Live',
  venue: 'National Performing Arts Centre',
  category: 'concert',
  dateTime: '2028-09-20T19:30:00.000Z',
  ticketPrice: 120,
  seatsAvailable: 42,
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
};

const sampleBooking: BookingItem = {
  id: 'bk-ui-001',
  userId: 'u1',
  eventId: 'evt-ui-1',
  tickets: 2,
  totalPrice: 240,
  bookedAt: '2026-12-11T10:00:00.000Z',
  status: 'confirmed',
  event: {
    id: sampleEvent.id,
    eventCode: sampleEvent.eventCode,
    name: sampleEvent.name,
    venue: sampleEvent.venue,
    category: sampleEvent.category,
    dateTime: sampleEvent.dateTime,
    ticketPrice: sampleEvent.ticketPrice,
  },
};

const authValue: AuthContextValue = {
  user: {
    id: 'u1',
    name: 'Craft Reviewer',
    email: 'craft@eventcraft.local',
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

describe('UI Craft & Motion Enhancements (RED -> GREEN)', () => {
  const originalMatchMedia = window.matchMedia;

  afterEach(() => {
    window.matchMedia = originalMatchMedia;
    vi.restoreAllMocks();
  });

  it('AnimatedNumber snaps immediately to target values under prefers-reduced-motion: reduce', () => {
    const { rerender } = render(<AnimatedNumber value={100} format={formatCurrency} />);
    expect(screen.getByText('$100.00')).toBeInTheDocument();

    rerender(<AnimatedNumber value={250} format={formatCurrency} />);
    expect(screen.getByText('$250.00')).toBeInTheDocument();
  });

  it('AnimatedNumber interpolates smoothly via requestAnimationFrame when motion is enabled and cancels on unmount', () => {
    window.matchMedia = ((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })) as typeof window.matchMedia;

    const rafCallbacks: FrameRequestCallback[] = [];
    const rafSpy = vi
      .spyOn(window, 'requestAnimationFrame')
      .mockImplementation((cb: FrameRequestCallback) => {
        rafCallbacks.push(cb);
        return rafCallbacks.length;
      });
    const cancelSpy = vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {});

    vi.spyOn(performance, 'now').mockReturnValue(0);

    const { rerender, unmount } = render(<AnimatedNumber value={0} />);
    expect(screen.getByText('0')).toBeInTheDocument();

    rerender(<AnimatedNumber value={100} durationMs={400} />);
    expect(rafSpy).toHaveBeenCalled();

    act(() => {
      vi.spyOn(performance, 'now').mockReturnValue(200);
      const cb = rafCallbacks.shift();
      cb?.(200);
    });

    const midText = screen.getByTestId('animated-number').textContent ?? '';
    const midValue = Number(midText);
    expect(midValue).toBeGreaterThan(0);
    expect(midValue).toBeLessThan(100);

    act(() => {
      vi.spyOn(performance, 'now').mockReturnValue(500);
      const cb = rafCallbacks.shift();
      cb?.(500);
    });
    expect(screen.getByText('100')).toBeInTheDocument();

    rerender(<AnimatedNumber value={200} durationMs={400} />);
    unmount();
    expect(cancelSpy).toHaveBeenCalled();
  });

  it('EventDetailModal and TicketPassModal place initial keyboard focus inside the modal on open', () => {
    const { unmount } = render(
      <EventDetailModal
        event={sampleEvent}
        isBooking={false}
        onBook={vi.fn().mockResolvedValue(undefined)}
        onClose={vi.fn()}
      />
    );
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: /close event details/i })
    );
    unmount();

    render(
      <TicketPassModal
        booking={sampleBooking}
        attendeeName="Craft Reviewer"
        onClose={vi.fn()}
      />
    );
    expect(document.activeElement).toBe(screen.getByRole('button', { name: /close pass/i }));
    expect(screen.getByTestId('pass-security-strip')).toBeInTheDocument();
  });

  it('TicketCard preserves focus rings with overflow-clip and renders a translateX seat availability bar', () => {
    const { container } = render(
      <TicketCard
        event={sampleEvent}
        isBooking={false}
        onBook={vi.fn().mockResolvedValue(undefined)}
      />
    );

    const card = container.querySelector('article');
    expect(card).toHaveClass('overflow-clip');
    expect(card).not.toHaveClass('overflow-hidden');

    const track = screen.getByTestId('availability-track');
    expect(track).toHaveClass('overflow-hidden');

    const fill = screen.getByTestId('availability-fill');
    expect(fill.style.transform).toContain('translateX(');
    expect(fill.style.transform).not.toContain('scaleX(');
  });

  it('EventsDashboardPage renders gliding layoutId filter/view pills and accessible disclosure state', async () => {
    const user = userEvent.setup();
    const listEvents = vi.fn().mockResolvedValue([sampleEvent]);
    const searchEvents = vi.fn().mockResolvedValue([sampleEvent]);

    render(
      <MemoryRouter>
        <EventsDashboardPage
          apiOverride={{
            listEvents,
            searchEvents,
            bookEvent: vi.fn().mockResolvedValue({ seatsAvailable: 40 }),
          }}
        />
      </MemoryRouter>
    );

    await screen.findByText('Symphony of Motion Live');

    const allCategoryBtn = screen.getByRole('button', { name: /^all$/i });
    expect(allCategoryBtn).toHaveAttribute('aria-pressed', 'true');
    expect(within(allCategoryBtn).getByTestId('category-active-pill')).toBeInTheDocument();

    const concertBtn = screen.getByRole('button', { name: /^concert$/i });
    await user.click(concertBtn);
    expect(concertBtn).toHaveAttribute('aria-pressed', 'true');
    expect(within(concertBtn).getByTestId('category-active-pill')).toBeInTheDocument();

    const gridBtn = screen.getByRole('button', { name: /grid view/i });
    expect(within(gridBtn).getByTestId('view-mode-active-pill')).toBeInTheDocument();

    const listBtn = screen.getByRole('button', { name: /list view/i });
    await user.click(listBtn);
    expect(within(listBtn).getByTestId('view-mode-active-pill')).toBeInTheDocument();

    const disclosureBtn = screen.getByRole('button', { name: /date & price/i });
    expect(disclosureBtn).toHaveAttribute('aria-expanded', 'false');
    await user.click(disclosureBtn);
    expect(disclosureBtn).toHaveAttribute('aria-expanded', 'true');
  });

  it('MyBookingsPage renders gliding status filter pill on active booking tab', async () => {
    const user = userEvent.setup();
    render(
      <AuthContext.Provider value={authValue}>
        <MemoryRouter>
          <MyBookingsPage
            apiOverride={{
              listMyBookings: vi.fn().mockResolvedValue([sampleBooking]),
              cancelBooking: vi.fn().mockResolvedValue({
                booking: { ...sampleBooking, status: 'cancelled' },
                seatsAvailable: 44,
              }),
            }}
          />
        </MemoryRouter>
      </AuthContext.Provider>
    );

    await screen.findByText('Symphony of Motion Live');

    const allTab = screen.getByRole('tab', { name: /^all$/i });
    expect(allTab).toHaveAttribute('aria-selected', 'true');
    expect(within(allTab).getByTestId('bookings-status-pill')).toBeInTheDocument();

    const confirmedTab = screen.getByRole('tab', { name: /^confirmed$/i });
    await user.click(confirmedTab);
    expect(confirmedTab).toHaveAttribute('aria-selected', 'true');
    expect(within(confirmedTab).getByTestId('bookings-status-pill')).toBeInTheDocument();
  });
});
