import uuid

import psycopg
import pytest


@pytest.fixture
def ticket_data(test_db):
    """Create a test event, seat, seller, buyer and listing."""

    with test_db.cursor() as cur:
        seller_email = f"seller-{uuid.uuid4()}@example.com"
        buyer_email = f"buyer-{uuid.uuid4()}@example.com"

        cur.execute(
            """
            INSERT INTO users (first_name, last_name, email)
            VALUES ('Test', 'Seller', %s)
            RETURNING id
            """,
            (seller_email,),
        )
        seller_id = cur.fetchone()[0]

        cur.execute(
            """
            INSERT INTO users (first_name, last_name, email)
            VALUES ('Test', 'Buyer', %s)
            RETURNING id
            """,
            (buyer_email,),
        )
        buyer_id = cur.fetchone()[0]

        cur.execute(
            """
            INSERT INTO venues (name, city, province, capacity)
            VALUES ('Test Arena', 'Toronto', 'Ontario', 1000)
            RETURNING id
            """
        )
        venue_id = cur.fetchone()[0]

        cur.execute(
            """
            INSERT INTO events
                (venue_id, name, event_type, event_date)
            VALUES
                (%s, 'Test Concert', 'concert',
                 NOW() + INTERVAL '30 days')
            RETURNING id
            """,
            (venue_id,),
        )
        event_id = cur.fetchone()[0]

        cur.execute(
            """
            INSERT INTO sections (venue_id, name)
            VALUES (%s, 'Section 101')
            RETURNING id
            """,
            (venue_id,),
        )
        section_id = cur.fetchone()[0]

        cur.execute(
            """
            INSERT INTO seats
                (section_id, row_number, seat_number)
            VALUES (%s, 1, 1)
            RETURNING id
            """,
            (section_id,),
        )
        seat_id = cur.fetchone()[0]

        cur.execute(
            """
            INSERT INTO ticket_listings
                (event_id, seat_id, seller_id, price)
            VALUES (%s, %s, %s, 150.00)
            RETURNING id
            """,
            (event_id, seat_id, seller_id),
        )
        listing_id = cur.fetchone()[0]

    return {
        "seller_id": seller_id,
        "buyer_id": buyer_id,
        "listing_id": listing_id,
    }


def test_successful_purchase(test_db, ticket_data):
    """A purchase creates an order and marks the listing sold."""

    listing_id = ticket_data["listing_id"]
    buyer_id = ticket_data["buyer_id"]

    with test_db.cursor() as cur:
        cur.execute(
            "SELECT purchase_ticket(%s, %s)",
            (listing_id, buyer_id),
        )
        order_id = cur.fetchone()[0]

        cur.execute(
            "SELECT status FROM ticket_listings WHERE id = %s",
            (listing_id,),
        )
        assert cur.fetchone()[0] == "sold"

        cur.execute(
            """
            SELECT o.buyer_id, o.total_price, oi.purchase_price
            FROM orders o
            JOIN order_items oi ON oi.order_id = o.id
            WHERE o.id = %s
            """,
            (order_id,),
        )

        buyer, total, purchase_price = cur.fetchone()

        assert buyer == buyer_id
        assert total == 150
        assert purchase_price == 150


def test_cannot_buy_own_ticket(test_db, ticket_data):
    """A seller cannot purchase their own listing."""

    with test_db.cursor() as cur:
        with pytest.raises(
            psycopg.errors.RaiseException,
            match="Cannot purchase your own ticket",
        ):
            cur.execute(
                "SELECT purchase_ticket(%s, %s)",
                (
                    ticket_data["listing_id"],
                    ticket_data["seller_id"],
                ),
            )


def test_cannot_purchase_twice(test_db, ticket_data):
    """The same ticket cannot be purchased twice."""

    with test_db.cursor() as cur:
        cur.execute(
            "SELECT purchase_ticket(%s, %s)",
            (
                ticket_data["listing_id"],
                ticket_data["buyer_id"],
            ),
        )

        with pytest.raises(
            psycopg.errors.RaiseException,
            match="Ticket is unavailable",
        ):
            cur.execute(
                "SELECT purchase_ticket(%s, %s)",
                (
                    ticket_data["listing_id"],
                    ticket_data["buyer_id"],
                ),
            )