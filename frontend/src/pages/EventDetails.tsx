import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { getEvent, getTickets, purchaseTicket, demoPurchase } from "../api/client";
import type {
  EventDetails as EventDetailsType,
  Ticket,
  TicketFilters,
} from "../api/client";
import "../App.css";

const DEMO_BUYER_ID = 1;

const DEMO_MODE =
  import.meta.env.VITE_ENABLE_DEMO_PURCHASES === "true";

const PURCHASES_ENABLED =
  DEMO_MODE ||
  import.meta.env.VITE_ENABLE_PURCHASES !== "false";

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

  const [selectedTicket, setSelectedTicket] =
    useState<Ticket | null>(null);

  const [purchasing, setPurchasing] = useState(false);
  const [purchaseError, setPurchaseError] = useState("");
  const [purchaseSuccess, setPurchaseSuccess] = useState("");

  const [refreshKey, setRefreshKey] = useState(0);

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
          const newTotalPages = Math.max(
            1,
            ticketData.total_pages
          );

          setTotalPages(newTotalPages);

          if (page > newTotalPages) {
            setPage(newTotalPages);
          } else {
            setTickets(ticketData.tickets);
          }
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
  }, [id, page, appliedFilters, refreshKey]);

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

  async function handlePurchase() {
    if (!selectedTicket || purchasing) {
      return;
    }

    setPurchasing(true);
    setPurchaseError("");
    setPurchaseSuccess("");

    try {
      if (DEMO_MODE) {
        const result = await demoPurchase(
          selectedTicket.listing_id
        );

        setPurchaseSuccess(
          `Demo purchase successful! ${result.ticket.section}, ` +
          `Row ${result.ticket.row}, Seat ${result.ticket.seat}. ` +
          `Total: $${result.ticket.price.toFixed(2)}. ` +
          `No payment was made.`
        );

        // Don't refresh inventory: demo purchases roll back.
      } else {
        const result = await purchaseTicket(
          selectedTicket.listing_id,
          DEMO_BUYER_ID
        );

        setPurchaseSuccess(
          `Purchase successful! Order #${result.order_id}`
        );

        // Real purchase: refresh ticket availability.
        setRefreshKey((current) => current + 1);
      }

      setSelectedTicket(null);

    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "An unexpected error occurred.";

      setPurchaseError(message);

      if (message === "Ticket is unavailable") {
        setRefreshKey((current) => current + 1);
      }
    } finally {
      setPurchasing(false);
    }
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
      {purchaseSuccess && (
        <div className="purchase-success" role="status">
          <h3>Purchase Confirmed!</h3>
          <p>{purchaseSuccess}</p>
          <p>
            {DEMO_MODE
              ? "This was a simulation. No order was saved, and the ticket remains available."
              : "Your ticket has been marked as sold."}
          </p>
        </div>
      )}

      {selectedTicket && (
        <div className="purchase-confirmation">
          <h2>
            {DEMO_MODE ? "Confirm Demo Purchase" : "Confirm Purchase"}
          </h2>
          {DEMO_MODE && (
            <p className="demo-notice">
              This is a simulated purchase. No payment will be
              collected, and the ticket will remain available.
            </p>
          )}
          <p>
            <strong>Event:</strong> {event.name}
          </p>

          <p>
            <strong>Section:</strong> {selectedTicket.section}
          </p>

          <p>
            <strong>Row:</strong> {selectedTicket.row}
          </p>

          <p>
            <strong>Seat:</strong> {selectedTicket.seat}
          </p>

          <h3>
            Total: ${selectedTicket.price.toFixed(2)}
          </h3>

          {purchaseError && (
            <p className="error" role="alert">
              {purchaseError}
            </p>
          )}

          <div className="purchase-actions">
            <button
              className="confirm-button"
              onClick={handlePurchase}
              disabled={purchasing}
            >
              {purchasing
                ? "Processing..."
                : DEMO_MODE
                ? "Simulate Purchase"
                : "Confirm Purchase"}
            </button>

            <button
              className="cancel-button"
              onClick={() => {
                setSelectedTicket(null);
                setPurchaseError("");
              }}
              disabled={purchasing}
            >
              Cancel
            </button>
          </div>
        </div>
      )}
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
              {PURCHASES_ENABLED && (
                <button
                  className="buy-button"
                  onClick={() => {
                    setSelectedTicket(ticket);
                    setPurchaseError("");
                    setPurchaseSuccess("");
                  }}
                >
                  Buy Ticket
                </button>
              )}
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