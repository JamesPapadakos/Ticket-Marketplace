import { useEffect, useState } from "react";
import { getEvents } from "./api/client";
import type { Event } from "./api/client";
import { Link } from "react-router-dom";
import "./App.css";

function App() {
  const [events, setEvents] = useState<Event[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function loadEvents() {
      try {
        setLoading(true);
        setError("");

        const data = await getEvents(page);

        if (!cancelled) {
          setEvents(data.events);
          setTotalPages(data.total_pages);
        }
      } catch {
        if (!cancelled) {
          setError("Unable to load events.");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadEvents();

    return () => {
      cancelled = true;
    };
  }, [page]);

  return (
    <div className="app">
      <header className="header">
        <h1>Ticket Marketplace</h1>
        <p>Discover upcoming events and find tickets.</p>
      </header>

      <main className="container">
        <h2>Upcoming Events</h2>

        {loading && <p>Loading events...</p>}

        {error && <p className="error">{error}</p>}

        {!loading && !error && events.length === 0 && (
          <p>No upcoming events found.</p>
        )}

        {!loading && !error && (
          <>
            <div className="event-grid">
              {events.map((event) => (
                <Link
                  key={event.id}
                  to={`/events/${event.id}`}
                  className="event-link"
                >
                  <article className="event-card">
                    <span className="event-type">
                      {event.event_type}
                    </span>

                    <h3>{event.name}</h3>

                    <p>
                      {new Date(event.event_date).toLocaleDateString(
                        "en-CA",
                        {
                          year: "numeric",
                          month: "long",
                          day: "numeric",
                        }
                      )}
                    </p>

                    <p>
                      {event.venue}, {event.city}
                    </p>
                  </article>
                </Link>
              ))}
            </div>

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
          </>
        )}
      </main>
    </div>
  );
}

export default App;