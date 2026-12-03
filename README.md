# Event Ticket Marketplace

A full-stack, PostgreSQL-focused ticket marketplace built with **FastAPI**, **React**, and **TypeScript**. Browse upcoming events, explore available tickets, filter by price, and simulate purchases using transaction-safe database logic.

> **Portfolio/demo project:** All marketplace data is synthetic. No real tickets are issued or payments processed. The purchasing feature is intended for local testing; public deployments should remain read-only until authentication and authorization are implemented.

## Tech Stack

| Layer | Technologies |
| --- | --- |
| Database | PostgreSQL, PL/pgSQL |
| Backend | Python, FastAPI, psycopg, Pydantic |
| Frontend | React, TypeScript, Vite, React Router |
| Data generation | Python, Faker |
| Testing | pytest, Vitest, React Testing Library |

## Features

- **Event browsing:** View upcoming events, venue information, and paginated results.
- **Ticket discovery:** View available seats and prices for individual events.
- **Filtering and sorting:** Filter by minimum/maximum price and sort by price.
- **Simulated ticket purchasing (local):** Confirm a ticket purchase, create an order, and update the listing's status.
- **Transaction safety:** A PL/pgSQL `purchase_ticket()` function uses `SELECT ... FOR UPDATE` to prevent concurrent purchases of the same listing.
- **Validation:** Reject purchases of unavailable tickets and attempts to buy one's own listing.
- **Database performance:** Composite and partial indexes support event and ticket searches.
- **Synthetic dataset:** Generate relationally consistent users, venues, events, seating, listings, and orders.

### Database Schema

The eight tables are:

| Table | Purpose |
| --- | --- |
| `users` | Buyers and sellers |
| `venues` | Locations hosting events |
| `events` | Events associated with venues |
| `sections` | Seating sections belonging to venues |
| `seats` | Individual seats within sections |
| `ticket_listings` | Tickets offered for specific events and seats |
| `orders` | Customer purchases |
| `order_items` | Purchased listings and their prices |

The database uses primary keys, foreign keys, uniqueness constraints, and `CHECK` constraints to maintain integrity. A partial unique index prevents duplicate available listings for the same event and seat.

### Purchase Flow

1. A buyer selects an available listing.
2. FastAPI calls PostgreSQL's `purchase_ticket(listing_id, buyer_id)` function.
3. PostgreSQL locks the listing with `SELECT ... FOR UPDATE`.
4. The function checks availability and rejects self-purchases.
5. An order and order item are created; the listing is marked `sold`.
6. The transaction commits on success or rolls back on failure.

Two competing purchases cannot both succeed for the same listing. Concurrency behavior is covered by an automated test using separate database connections.

## Query Optimization

PostgreSQL indexes were added for event date ordering and available-ticket search by event and price. The following result was observed using `EXPLAIN ANALYZE` for a ticket-search query:

| Configuration | Execution time |
| --- | ---: |
| Indexes enabled | **0.036 ms** |
| Indexes disabled | **1.187 ms** |

This corresponds to approximately **33× faster execution** (about **97% less time**) in that comparison. These are results from a single local benchmark, not a comprehensive performance guarantee; actual performance depends on data distribution, caching, and workload.

## API Endpoints

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/` | API status |
| `GET` | `/events` | Paginated upcoming events |
| `GET` | `/events/{event_id}` | Event and venue details |
| `GET` | `/events/{event_id}/tickets` | Available tickets with filtering, sorting, and pagination |
| `POST` | `/purchase` | Simulated ticket purchase (local only) |
| `GET` | `/orders/{order_id}` | Order details (local only) |

Interactive API documentation is available at `http://127.0.0.1:8000/docs` when the backend is running.

## Project Structure

```text
ticket-marketplace/
├── backend/
│   ├── __init__.py
│   ├── main.py
│   └── database.py
├── database/
│   ├── schema.sql
│   ├── seed.sql
│   ├── indexes.sql
│   └── purchase_ticket.sql
├── scripts/
│   └── generate_data.py
├── tests/
│   ├── conftest.py
│   ├── test_api.py
│   ├── test_purchases.py
│   └── test_concurrency.py
├── frontend/
│   └── src/
├── requirements.txt
├── .env              # Local only; never commit
└── README.md
```

## Local Setup

### Prerequisites

- Python 3.11+
- PostgreSQL
- Node.js and npm

### 1. Create and initialize the database

Create a PostgreSQL database named `ticket_marketplace` using pgAdmin or `psql`.

Execute these files **in order** against that database:

1. `database/schema.sql`
2. `database/indexes.sql`
3. `database/purchase_ticket.sql`

Optionally run `database/seed.sql` to insert a small test dataset. The seed script assumes an empty database with IDs starting at 1.

For larger datasets, run the Python generator as described below. Its `main()` function should be configured to run the desired generation stages in dependency order; avoid rerunning completed insertion stages against an already populated database.

### 2. Configure the backend

From the repository root, create and activate a virtual environment:

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
```

Install dependencies:

```powershell
python -m pip install -r requirements.txt
```

Create a `.env` file in the project root:

```dotenv
DB_HOST=localhost
DB_PORT=5432
DB_NAME=ticket_marketplace
DB_USER=postgres
DB_PASSWORD=your_postgres_password
ENABLE_DEMO_PURCHASES=true
```

Replace the example credentials with your local PostgreSQL settings. Keep `.env` out of version control.

### 3. Generate synthetic data (optional)

The Python script in `scripts/generate_data.py` generates fictional marketplace records using Faker.

```powershell
python scripts/generate_data.py
```

**Note:** The generator was developed in stages. Check which functions are called in `main()` before running it; rerunning insertion stages can create additional records.

### 4. Run the FastAPI backend

From the repository root:

```powershell
python -m uvicorn backend.main:app --reload
```

API: `http://127.0.0.1:8000`

Swagger documentation: `http://127.0.0.1:8000/docs`

### 5. Run the React frontend

In a second terminal:

```powershell
cd frontend
npm install
npm run dev
```

Frontend: `http://localhost:5173`

For a deployed frontend, configure `VITE_API_URL` with the public FastAPI origin before building.

## Testing

Run backend tests from the repository root:

```powershell
python -m pytest -v
```

Purchase and concurrency tests use a separate PostgreSQL database named `ticket_marketplace_test`. Initialize it with `schema.sql`, `indexes.sql`, and `purchase_ticket.sql` before running those tests.

Run frontend checks from `frontend/`:

```powershell
npm test
npm run lint
npm run build
```

Tests cover API validation, purchase restrictions, transaction behavior, concurrency protection, and key React purchase interactions.

## Deployment Notes

The project is designed to deploy with a hosted PostgreSQL instance, a FastAPI web service, and a Vite static site (for example, on Render).

**Do not expose the demo purchase or order endpoints publicly without authentication and authorization.** A public portfolio deployment should keep these operations disabled server-side and hide purchase controls in the frontend. The frontend alone is not a security boundary.

Suggested environment variables for hosting:

| Service | Variable | Purpose |
| --- | --- | --- |
| Backend | `DATABASE_URL` | Hosted PostgreSQL connection string |
| Backend | `ENABLE_DEMO_PURCHASES=false` | Disable unauthenticated demo purchases |
| Backend | `FRONTEND_URL` | Allowed frontend origin for CORS |
| Frontend | `VITE_API_URL` | Hosted FastAPI origin |
| Frontend | `VITE_ENABLE_PURCHASES=false` | Hide demo purchase UI |

These deployment flags require the corresponding guards/configuration in the application code; simply setting environment variables does not secure an endpoint unless the backend checks them.

## Future Improvements

- User registration, login, and authorization
- Seller dashboard and listing management
- Ticket ownership and resale tracking
- Multi-ticket checkout and purchase history
- Cursor-based pagination and additional performance benchmarks
- Automated deployment and integration tests

## Disclaimer

This project is a technical demonstration using **synthetic data**. It does not process payments or provide valid admission tickets.
