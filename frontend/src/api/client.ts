const API_BASE = import.meta.env.VITE_API_BASE || (import.meta.env.DEV ? 'http://localhost:5000/api' : '/api');

async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const token = localStorage.getItem('ticketwave_token');

  const res = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Request failed');
  }
  return data as T;
}

export interface ApiEvent {
  id: number;
  eventCode: string;
  name: string;
  description: string;
  venue: string;
  category: string;
  dateTime: string;
  ticketPrice: number;
  seatsAvailable: number;
  totalSeats: number;
}

export interface ApiBooking {
  id: number;
  userId: number;
  eventId: number;
  tickets: number;
  totalPrice: number;
  seatsLabel: string;
  status: 'CONFIRMED' | 'CANCELLED';
  bookedAt: string;
  event: ApiEvent;
}

export const api = {
  register: (payload: { name: string; email: string; password: string; role: 'USER' | 'ADMIN' }) =>
    request<{ token: string; user: any }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  login: (payload: { email: string; password: string }) =>
    request<{ token: string; user: any }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getUpcomingEvents: () => request<ApiEvent[]>('/events'),

  searchEvents: (params: Record<string, string>) => {
    const query = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== '')
    ).toString();
    return request<ApiEvent[]>(`/events/search?${query}`);
  },

  bookTickets: (eventId: number, tickets: number, seatsLabel: string) =>
    request<ApiBooking>(`/events/${eventId}/book`, {
      method: 'POST',
      body: JSON.stringify({ tickets, seatsLabel }),
    }),

  getMyBookings: () => request<ApiBooking[]>('/bookings/me'),

  cancelBooking: (bookingId: number) =>
    request<ApiBooking>(`/bookings/${bookingId}/cancel`, {
      method: 'POST',
    }),

  createEvent: (payload: any) =>
    request<ApiEvent>('/events', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateEvent: (id: number, payload: any) =>
    request<ApiEvent>(`/events/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  deleteEvent: (id: number) =>
    request<{ message: string }>(`/events/${id}`, {
      method: 'DELETE',
    }),

  addSeats: (id: number, seats: number) =>
    request<ApiEvent>(`/events/${id}/add-seats`, {
      method: 'POST',
      body: JSON.stringify({ seats }),
    }),
};
