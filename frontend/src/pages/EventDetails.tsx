import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import "../App.css";

import {
  getEvent,
  getTickets,
} from "../api/client";

import type {
  EventDetails as EventDetailsType,
  Ticket,
} from "../api/client";

export default function EventDetails() {
  const { eventId } = useParams();

  const id = Number(eventId);

  const [event, setEvent] =
    useState<EventDetailsType | null>(null);

  const [tickets, setTickets] =
    useState<Ticket[]>([]);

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
            getTickets(id, page),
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
  }, [id, page]);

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