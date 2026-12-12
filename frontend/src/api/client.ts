import type {
  AuthResponse,
  BookingItem,
  EventFormPayload,
  EventItem,
  EventSearchParams,
  User,
} from '../types/api';

const API_BASE = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/+$/, '');
const TOKEN_STORAGE_KEY = 'eventcraft_auth_token';

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export function getStoredToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null): void {
  try {
    if (token) {
      localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // Storage unavailable in restricted browser contexts.
  }
}

async function requestJson<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(init.headers);
  if (!headers.has('Content-Type') && init.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers,
  });

  const contentType = response.headers.get('content-type') ?? '';
  const isJson = contentType.includes('application/json');
  const data = isJson ? await response.json() : null;

  if (!response.ok) {
    const errObj = data?.error;
    throw new ApiError(
      response.status,
      errObj?.code ?? 'REQUEST_FAILED',
      errObj?.message ?? `Request failed with status ${response.status}`
    );
  }

  if (response.status !== 204 && !isJson) {
    throw new ApiError(
      response.status,
      'INVALID_RESPONSE',
      'Unexpected non-JSON response from API. Verify VITE_API_BASE_URL configuration.'
    );
  }

  return data as T;
}

export const apiClient = {
  register(payload: { name: string; email: string; password: string }): Promise<AuthResponse> {
    return requestJson<AuthResponse>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  login(payload: { email: string; password: string }): Promise<AuthResponse> {
    return requestJson<AuthResponse>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async getCurrentUser(): Promise<User> {
    const res = await requestJson<{ user: User }>('/api/auth/me');
    return res.user;
  },

  async listEvents(includePast = false): Promise<EventItem[]> {
    const qs = includePast ? '?includePast=true' : '';
    const res = await requestJson<{ events: EventItem[] }>(`/api/events${qs}`);
    return res.events;
  },

  async searchEvents(params: EventSearchParams): Promise<EventItem[]> {
    const query = new URLSearchParams();
    if (params.name?.trim()) query.set('name', params.name.trim());
    if (params.venue?.trim()) query.set('venue', params.venue.trim());
    if (params.category?.trim() && params.category !== 'all') {
      query.set('category', params.category.trim());
    }
    if (params.startDate) query.set('startDate', new Date(params.startDate).toISOString());
    if (params.endDate) query.set('endDate', new Date(params.endDate).toISOString());
    if (params.minPrice !== undefined && params.minPrice !== '') {
      query.set('minPrice', params.minPrice);
    }
    if (params.maxPrice !== undefined && params.maxPrice !== '') {
      query.set('maxPrice', params.maxPrice);
    }
    if (params.includePast !== undefined) {
      query.set('includePast', String(params.includePast));
    }

    const qs = query.toString();
    const res = await requestJson<{ events: EventItem[] }>(
      `/api/events/search${qs ? `?${qs}` : ''}`
    );
    return res.events;
  },

  async createEvent(payload: EventFormPayload): Promise<EventItem> {
    const res = await requestJson<{ event: EventItem }>('/api/events', {
      method: 'POST',
      body: JSON.stringify({
        ...payload,
        dateTime: new Date(payload.dateTime).toISOString(),
      }),
    });
    return res.event;
  },

  async updateEvent(id: string, payload: Partial<EventFormPayload>): Promise<EventItem> {
    const body = {
      ...payload,
      ...(payload.dateTime ? { dateTime: new Date(payload.dateTime).toISOString() } : {}),
    };
    const res = await requestJson<{ event: EventItem }>(`/api/events/${id}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    });
    return res.event;
  },

  async deleteEvent(id: string): Promise<void> {
    await requestJson(`/api/events/${id}`, { method: 'DELETE' });
  },

  async addSeats(id: string, seats: number): Promise<EventItem> {
    const res = await requestJson<{ event: EventItem }>(`/api/events/${id}/add-seats`, {
      method: 'POST',
      body: JSON.stringify({ seats }),
    });
    return res.event;
  },

  bookEvent(
    id: string,
    tickets: number
  ): Promise<{ booking: BookingItem; seatsAvailable: number }> {
    return requestJson(`/api/events/${id}/book`, {
      method: 'POST',
      body: JSON.stringify({ tickets }),
    });
  },

  async listMyBookings(): Promise<BookingItem[]> {
    const res = await requestJson<{ bookings: BookingItem[] }>('/api/bookings/me');
    return res.bookings;
  },

  cancelBooking(bookingId: string): Promise<{ booking: BookingItem; seatsAvailable: number }> {
    return requestJson(`/api/bookings/${bookingId}/cancel`, {
      method: 'POST',
    });
  },
};
