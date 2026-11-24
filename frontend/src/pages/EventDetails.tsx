import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { getEvent, getTickets } from "../api/client";
import type {
  EventDetails as EventDetailsType,
  Ticket,
  TicketFilters,
} from "../api/client";
import "../App.css";

export default function EventDetails() {
  const { eventId } = useParams();

  const id = Number(eventId);

  const [event, setEvent] =
    useState<EventDetailsType | null>(null);

  const [tickets, setTickets] =
    useState<Ticket[]>([]);

  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");

  const [sort, setSort] = useState<
    "price_asc" | "price_desc"
  >("price_asc");

  const [appliedFilters, setAppliedFilters] =
    useState<TicketFilters>({});

  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function load() {
      if (!Number.isInteger(id) || id <= 0) {
        setError("Invalid event ID.");
        setLoading(false);
        return;
      }

      setLoading(true);
      setError("");

      try {
        const [eventData, ticketData] =
          await Promise.all([
            getEvent(id),
            getTickets(id, page, 20, appliedFilters),
          ]);

        if (!cancelled) {
          setEvent(eventData);
          setTickets(ticketData.tickets);
          setTotalPages(ticketData.total_pages);
        }
      } catch {
        if (!cancelled) {
          setError("Could not load this event.");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    load();

    return () => {
      cancelled = true;
    };
  }, [id, page, appliedFilters]);

  function applyFilters() {
    const min =
      minPrice.trim() === "" ? undefined : Number(minPrice);

    const max =
      maxPrice.trim() === "" ? undefined : Number(maxPrice);

    if (
      (min !== undefined && (!Number.isFinite(min) || min < 0)) ||
      (max !== undefined && (!Number.isFinite(max) || max < 0))
    ) {
      setError("Prices must be non-negative numbers.");
      return;
    }

    if (
      min !== undefined &&
      max !== undefined &&
      min > max
    ) {
      setError("Minimum price cannot exceed maximum price.");
      return;
    }

    setError("");
    setPage(1);

    setAppliedFilters({
      minPrice: min,
      maxPrice: max,
      sort,
    });
  }

  if (loading) {
    return <p className="container">Loading event...</p>;
  }

  if (error) {
    return (
      <main className="container">
        <p className="error">{error}</p>
        <Link to="/">Back to events</Link>
      </main>
    );
  }

  if (!event) {
    return <p className="container">Event not found.</p>;
  }

  return (
    <main className="container">
      <Link to="/" className="back-link">
        ← Back to events
      </Link>

      <h1>{event.name}</h1>

      <p>
        {new Date(event.event_date).toLocaleString()}
      </p>

      <p>
        {event.venue.name}, {event.venue.city}
      </p>

      <h2>Available Tickets</h2>
      <div className="ticket-filters">
        <div className="filter-field">
          <label htmlFor="min-price">Minimum Price ($)</label>
          <input
            id="min-price"
            type="number"
            min="0"
            step="0.01"
            placeholder="Min price"
            value={minPrice}
            onChange={(e) => setMinPrice(e.target.value)}
          />
        </div>

        <div className="filter-field">
          <label htmlFor="max-price">Maximum Price ($)</label>
          <input
            id="max-price"
            type="number"
            min="0"
            step="0.01"
            placeholder="Max price"
            value={maxPrice}
            onChange={(e) => setMaxPrice(e.target.value)}
          />
        </div>

        <div className="filter-field">
          <label htmlFor="sort">Sort By</label>
          <select
            id="sort"
            value={sort}
            onChange={(e) =>
              setSort(
                e.target.value as "price_asc" | "price_desc"
              )
            }
          >
            <option value="price_asc">
              Price: Low to High
            </option>
            <option value="price_desc">
              Price: High to Low
            </option>
          </select>
        </div>

        <button
          className="filter-button"
          onClick={applyFilters}
        >
          Apply Filters
        </button>
      </div>
      {tickets.length === 0 ? (
        <p>No tickets available.</p>
      ) : (
        <div className="ticket-grid">
          {tickets.map((ticket) => (
            <div
              key={ticket.listing_id}
              className="ticket-card"
            >
              <h3>{ticket.section}</h3>

              <p>Row {ticket.row}</p>
              <p>Seat {ticket.seat}</p>

              <strong>
                ${ticket.price.toFixed(2)}
              </strong>
            </div>
          ))}
        </div>
      )}

      <div className="pagination">
        <button
          disabled={page === 1}
          onClick={() => setPage(page - 1)}
        >
          Previous
        </button>

        <span>
          Page {page} of {totalPages}
        </span>

        <button
          disabled={page >= totalPages}
          onClick={() => setPage(page + 1)}
        >
          Next
        </button>
      </div>
    </main>
  );
}