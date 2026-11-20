const API_URL =
  import.meta.env.VITE_API_URL ?? "http://127.0.0.1:8000";

export interface Event {
  id: number;
  name: string;
  event_type: string;
  event_date: string;
  venue: string;
  city: string;
}

export interface EventsResponse {
  page: number;
  page_size: number;
  total: number;
  total_pages: number;
  events: Event[];
}

export async function getEvents(
  page = 1,
  pageSize = 12
): Promise<EventsResponse> {
  const response = await fetch(
    `${API_URL}/events?page=${page}&page_size=${pageSize}`
  );

  if (!response.ok) {
    throw new Error("Failed to fetch events");
  }

  return response.json();
}

export interface EventDetails {
  id: number;
  name: string;
  event_type: string;
  event_date: string;
  venue: {
    id: number;
    name: string;
    city: string;
    province: string | null;
  };
}

export interface Ticket {
  listing_id: number;
  section: string;
  row: number;
  seat: number;
  price: number;
}

export interface TicketsResponse {
  page: number;
  page_size: number;
  total: number;
  total_pages: number;
  tickets: Ticket[];
}

export async function getEvent(
  eventId: number
): Promise<EventDetails> {
  const response = await fetch(
    `${API_URL}/events/${eventId}`
  );

  if (!response.ok) {
    throw new Error("Failed to fetch event details");
  }

  return response.json();
}

export async function getTickets(
  eventId: number,
  page = 1,
  pageSize = 20
): Promise<TicketsResponse> {
  const response = await fetch(
    `${API_URL}/events/${eventId}/tickets?page=${page}&page_size=${pageSize}`
  );

  if (!response.ok) {
    throw new Error("Failed to fetch tickets");
  }

  return response.json();
}