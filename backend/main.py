from fastapi import FastAPI, HTTPException
from typing import Literal
from pydantic import BaseModel, Field
from fastapi.middleware.cors import CORSMiddleware
import psycopg
import os

from backend.database import get_connection

frontend_url = os.getenv("FRONTEND_URL")

app = FastAPI(
    title="Ticket Marketplace API",
    description="A PostgreSQL-backed event ticket marketplace.",
    version="1.0.0",
)

allowed_origins = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
]

if frontend_url:
    allowed_origins.append(frontend_url.rstrip("/"))

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)


class PurchaseRequest(BaseModel):
    listing_id: int
    buyer_id: int

class DemoPurchaseRequest(BaseModel):
    listing_id: int = Field(gt=0)

@app.get("/")
def root():
    return {
        "message": "Ticket Marketplace API is running"
    }


@app.get("/events")
def get_events(
    page: int = 1,
    page_size: int = 20,
):
    """Return paginated upcoming events."""

    if page < 1:
        raise HTTPException(
            status_code=400,
            detail="Page must be at least 1",
        )

    if page_size < 1 or page_size > 100:
        raise HTTPException(
            status_code=400,
            detail="Page size must be between 1 and 100",
        )

    offset = (page - 1) * page_size

    with get_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT COUNT(*)
                FROM events
                WHERE event_date >= NOW()
                """
            )
            total = cur.fetchone()[0]

            cur.execute(
                """
                SELECT
                    e.id,
                    e.name,
                    e.event_type,
                    e.event_date,
                    v.name AS venue,
                    v.city
                FROM events e
                JOIN venues v ON e.venue_id = v.id
                WHERE e.event_date >= NOW()
                ORDER BY e.event_date, e.id
                LIMIT %s OFFSET %s
                """,
                (page_size, offset),
            )

            rows = cur.fetchall()

    return {
        "page": page,
        "page_size": page_size,
        "total": total,
        "total_pages": (total + page_size - 1) // page_size,
        "events": [
            {
                "id": row[0],
                "name": row[1],
                "event_type": row[2],
                "event_date": row[3],
                "venue": row[4],
                "city": row[5],
            }
            for row in rows
        ],
    }

@app.get("/events/{event_id}")
def get_event(event_id: int):
    """Retrieve details for a specific event."""
    with get_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT
                    e.id,
                    e.name,
                    e.event_type,
                    e.event_date,
                    v.id,
                    v.name,
                    v.city,
                    v.province
                FROM events e
                JOIN venues v ON e.venue_id = v.id
                WHERE e.id = %s
                """,
                (event_id,),
            )

            row = cur.fetchone()

    if row is None:
        raise HTTPException(
            status_code=404,
            detail="Event not found",
        )

    return {
        "id": row[0],
        "name": row[1],
        "event_type": row[2],
        "event_date": row[3],
        "venue": {
            "id": row[4],
            "name": row[5],
            "city": row[6],
            "province": row[7],
        },
    }

@app.get("/events/{event_id}/tickets")
def get_event_tickets(
    event_id: int,
    min_price: float | None = None,
    max_price: float | None = None,
    sort: Literal["price_asc", "price_desc"] = "price_asc",
    page: int = 1,
    page_size: int = 20,
):
    """Retrieve paginated available tickets for an event."""

    if min_price is not None and min_price < 0:
        raise HTTPException(
            status_code=400,
            detail="Minimum price cannot be negative",
        )

    if max_price is not None and max_price < 0:
        raise HTTPException(
            status_code=400,
            detail="Maximum price cannot be negative",
        )

    if (
        min_price is not None
        and max_price is not None
        and min_price > max_price
    ):
        raise HTTPException(
            status_code=400,
            detail="Minimum price cannot exceed maximum price",
        )

    if page < 1:
        raise HTTPException(
            status_code=400,
            detail="Page must be at least 1",
        )

    if page_size < 1 or page_size > 100:
        raise HTTPException(
            status_code=400,
            detail="Page size must be between 1 and 100",
        )

    offset = (page - 1) * page_size

    with get_connection() as conn:
        with conn.cursor() as cur:
            # Verify the event exists.
            cur.execute(
                "SELECT 1 FROM events WHERE id = %s",
                (event_id,),
            )

            if cur.fetchone() is None:
                raise HTTPException(
                    status_code=404,
                    detail="Event not found",
                )

            # Build the filters shared by both queries.
            filters = """
                FROM ticket_listings tl
                WHERE tl.event_id = %s
                  AND tl.status = 'available'
            """

            params = [event_id]

            if min_price is not None:
                filters += " AND tl.price >= %s"
                params.append(min_price)

            if max_price is not None:
                filters += " AND tl.price <= %s"
                params.append(max_price)

            # Count matching tickets.
            cur.execute(
                "SELECT COUNT(*) " + filters,
                params,
            )
            total = cur.fetchone()[0]

            # Fetch one page of matching tickets.
            query = """
                SELECT
                    tl.id,
                    sec.name,
                    s.row_number,
                    s.seat_number,
                    tl.price
                FROM ticket_listings tl
                JOIN seats s ON tl.seat_id = s.id
                JOIN sections sec ON s.section_id = sec.id
                WHERE tl.event_id = %s
                  AND tl.status = 'available'
            """

            query_params = [event_id]

            if min_price is not None:
                query += " AND tl.price >= %s"
                query_params.append(min_price)

            if max_price is not None:
                query += " AND tl.price <= %s"
                query_params.append(max_price)

            if sort == "price_desc":
                query += " ORDER BY tl.price DESC, tl.id"
            else:
                query += " ORDER BY tl.price ASC, tl.id"

            query += " LIMIT %s OFFSET %s"
            query_params.extend([page_size, offset])

            cur.execute(query, query_params)
            rows = cur.fetchall()

    return {
        "page": page,
        "page_size": page_size,
        "total": total,
        "total_pages": (total + page_size - 1) // page_size,
        "tickets": [
            {
                "listing_id": row[0],
                "section": row[1],
                "row": row[2],
                "seat": row[3],
                "price": float(row[4]),
            }
            for row in rows
        ],
    }

@app.post("/purchase", status_code=201)
def purchase_ticket(request: PurchaseRequest):
    """Purchase an available ticket."""
    try:
        with get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    SELECT purchase_ticket(%s, %s)
                    """,
                    (request.listing_id, request.buyer_id),
                )

                order_id = cur.fetchone()[0]

        return {
            "message": "Ticket purchased successfully",
            "order_id": order_id,
        }

    except psycopg.errors.RaiseException as exc:
        error_message = str(exc).split("\n")[0]

        if os.getenv("ENABLE_DEMO_PURCHASES") != "true":
            raise HTTPException(
                status_code=403,
                detail="Purchasing is disabled in this demo",
            )

        if "Ticket is unavailable" in error_message:
            raise HTTPException(
                status_code=409,
                detail="Ticket is unavailable",
            ) from exc

        if "Cannot purchase your own ticket" in error_message:
            raise HTTPException(
                status_code=400,
                detail="Cannot purchase your own ticket",
            ) from exc

        raise HTTPException(
            status_code=400,
            detail="Purchase could not be completed",
        ) from exc

    except psycopg.errors.ForeignKeyViolation as exc:
        raise HTTPException(
            status_code=400,
            detail="Invalid buyer or listing ID",
        ) from exc

@app.get("/orders/{order_id}")
def get_order(order_id: int):
    """Retrieve an order and its purchased ticket."""
    with get_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT
                    o.id,
                    o.buyer_id,
                    o.total_price,
                    o.status,
                    o.created_at,
                    tl.id,
                    e.name,
                    sec.name,
                    s.row_number,
                    s.seat_number,
                    oi.purchase_price
                FROM orders o
                JOIN order_items oi ON oi.order_id = o.id
                JOIN ticket_listings tl ON oi.listing_id = tl.id
                JOIN events e ON tl.event_id = e.id
                JOIN seats s ON tl.seat_id = s.id
                JOIN sections sec ON s.section_id = sec.id
                WHERE o.id = %s
                """,
                (order_id,),
            )

            row = cur.fetchone()
    if os.getenv("ENABLE_DEMO_PURCHASES") != "true":
        raise HTTPException(
            status_code=403,
            detail="Purchasing is disabled in this demo",
        )

    if row is None:
        raise HTTPException(
            status_code=404,
            detail="Order not found",
        )

    return {
        "order_id": row[0],
        "buyer_id": row[1],
        "total_price": float(row[2]),
        "status": row[3],
        "created_at": row[4],
        "ticket": {
            "listing_id": row[5],
            "event": row[6],
            "section": row[7],
            "row": row[8],
            "seat": row[9],
            "purchase_price": float(row[10]),
        },
    }


@app.post("/demo/purchase")
def demo_purchase(request: DemoPurchaseRequest):
    """Simulate purchasing a ticket without saving changes."""

    with get_connection() as conn:
        with conn.cursor() as cur:
            # Prevent a slow request from holding locks too long.
            cur.execute("SET LOCAL lock_timeout = '3s'")

            # Find the listing and its seller.
            cur.execute(
                """
                SELECT
                    tl.seller_id,
                    tl.status,
                    tl.price,
                    e.name,
                    sec.name,
                    s.row_number,
                    s.seat_number
                FROM ticket_listings tl
                JOIN events e ON tl.event_id = e.id
                JOIN seats s ON tl.seat_id = s.id
                JOIN sections sec ON s.section_id = sec.id
                WHERE tl.id = %s
                """,
                (request.listing_id,),
            )

            ticket = cur.fetchone()

            if ticket is None:
                raise HTTPException(
                    status_code=404,
                    detail="Ticket not found",
                )

            (
                seller_id,
                status,
                price,
                event_name,
                section,
                row,
                seat,
            ) = ticket

            if status != "available":
                raise HTTPException(
                    status_code=409,
                    detail="Ticket is unavailable",
                )

            # Select a synthetic buyer who is not the seller.
            cur.execute(
                """
                SELECT id
                FROM users
                WHERE id <> %s
                ORDER BY id
                LIMIT 1
                """,
                (seller_id,),
            )

            buyer = cur.fetchone()

            if buyer is None:
                raise HTTPException(
                    status_code=503,
                    detail="No demo buyer available",
                )

            buyer_id = buyer[0]

            try:
                # Reuse the existing PostgreSQL function.
                cur.execute(
                    "SELECT purchase_ticket(%s, %s)",
                    (request.listing_id, buyer_id),
                )

                cur.fetchone()

            except psycopg.errors.RaiseException as exc:
                raise HTTPException(
                    status_code=409,
                    detail="Ticket is unavailable",
                ) from exc

            # Build a confirmation before rolling back.
            confirmation = {
                "message": "Demo purchase successful",
                "demo": True,
                "ticket": {
                    "listing_id": request.listing_id,
                    "event": event_name,
                    "section": section,
                    "row": row,
                    "seat": seat,
                    "price": float(price),
                },
            }

            # Undo the order, order item, and ticket update.
            conn.rollback()

            return confirmation