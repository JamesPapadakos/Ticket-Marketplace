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

export interface TicketFilters {
  minPrice?: number;
  maxPrice?: number;
  sort?: "price_asc" | "price_desc";
}

export async function getTickets(
  eventId: number,
  page = 1,
  pageSize = 20,
  filters: TicketFilters = {}
): Promise<TicketsResponse> {
  const params = new URLSearchParams({
    page: String(page),
    page_size: String(pageSize),
    sort: filters.sort ?? "price_asc",
  });

  if (filters.minPrice !== undefined) {
    params.set("min_price", String(filters.minPrice));
  }

  if (filters.maxPrice !== undefined) {
    params.set("max_price", String(filters.maxPrice));
  }

  const response = await fetch(
    `${API_URL}/events/${eventId}/tickets?${params}`
  );

  if (!response.ok) {
    throw new Error("Failed to fetch tickets");
  }

  return response.json();
}

export interface PurchaseResponse {
  message: string;
  order_id: number;
}

export async function purchaseTicket(
  listingId: number,
  buyerId: number
): Promise<PurchaseResponse> {
  const response = await fetch(`${API_URL}/purchase`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      listing_id: listingId,
      buyer_id: buyerId,
    }),
  });

  if (!response.ok) {
    let message = "Purchase failed. Please try again.";

    try {
      const data = await response.json();
      if (typeof data.detail === "string") {
        message = data.detail;
      }
    } catch {
      //Keep default message if parsing fails.
    }

    throw new Error(message);
  }

  return response.json();
}

export interface DemoPurchaseResponse {
  message: string;
  demo: boolean;
  ticket: {
    listing_id: number;
    event: string;
    section: string;
    row: number;
    seat: number;
    price: number;
  };
}

export async function demoPurchase(
  listingId: number
): Promise<DemoPurchaseResponse> {
  const response = await fetch(
    `${API_URL}/demo/purchase`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        listing_id: listingId,
      }),
    }
  );

  if (!response.ok) {
    const data = await response.json().catch(() => null);

    throw new Error(
      typeof data?.detail === "string"
        ? data.detail
        : "Demo purchase failed."
    );
  }

  return response.json();
}