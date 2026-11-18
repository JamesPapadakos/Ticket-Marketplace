import os
import threading
import uuid
from concurrent.futures import ThreadPoolExecutor

import psycopg
from dotenv import load_dotenv

load_dotenv()

TEST_DB = "ticket_marketplace_test"

def connect_test_db():
    """Connect exclusively to the test database."""
    if os.getenv("DB_NAME") == TEST_DB:
        raise RuntimeError(
            "Development DB_NAME must differ from test DB."
        )

    return psycopg.connect(
        host=os.getenv("DB_HOST"),
        port=os.getenv("DB_PORT", "5432"),
        dbname=TEST_DB,
        user=os.getenv("DB_USER"),
        password=os.getenv("DB_PASSWORD"),
        connect_timeout=5,
    )


def create_test_ticket():
    with connect_test_db() as conn:
        with conn.cursor() as cur:
            emails = [
                f"seller-{uuid.uuid4()}@example.com",
                f"buyer1-{uuid.uuid4()}@example.com",
                f"buyer2-{uuid.uuid4()}@example.com",
            ]

            user_ids = []

            for email in emails:
                cur.execute(
                    """
                    INSERT INTO users
                        (first_name, last_name, email)
                    VALUES ('Concurrency', 'Test', %s)
                    RETURNING id
                    """,
                    (email,),
                )
                user_ids.append(cur.fetchone()[0])

            cur.execute(
                """
                INSERT INTO venues
                    (name, city, province, capacity)
                VALUES
                    ('Concurrency Arena', 'Toronto', 'Ontario', 1000)
                RETURNING id
                """
            )
            venue_id = cur.fetchone()[0]

            cur.execute(
                """
                INSERT INTO events
                    (venue_id, name, event_type, event_date)
                VALUES
                    (%s, 'Concurrency Test Event', 'concert',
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
                (event_id, seat_id, user_ids[0]),
            )
            listing_id = cur.fetchone()[0]

    # Exiting the connection context commits all records.
    return listing_id, user_ids[1], user_ids[2]


def attempt_purchase(listing_id, buyer_id, barrier):
    """Attempt a purchase using an independent connection."""
    with connect_test_db() as conn:
        # Synchronize both workers immediately before purchasing.
        barrier.wait(timeout=10)

        try:
            with conn.cursor() as cur:
                cur.execute(
                    "SELECT purchase_ticket(%s, %s)",
                    (listing_id, buyer_id),
                )
                order_id = cur.fetchone()[0]

            # Connection commits when leaving the context.
            return ("success", order_id)

        except psycopg.errors.RaiseException as exc:
            conn.rollback()

            if "Ticket is unavailable" in str(exc):
                return ("unavailable", None)

            raise


def test_concurrent_purchases():
    """Only one concurrent purchase should succeed."""
    listing_id, buyer1, buyer2 = create_test_ticket()

    barrier = threading.Barrier(2)

    with ThreadPoolExecutor(max_workers=2) as executor:
        future1 = executor.submit(
            attempt_purchase, listing_id, buyer1, barrier
        )
        future2 = executor.submit(
            attempt_purchase, listing_id, buyer2, barrier
        )

        results = [
            future1.result(timeout=20),
            future2.result(timeout=20),
        ]

    statuses = [result[0] for result in results]

    assert statuses.count("success") == 1
    assert statuses.count("unavailable") == 1

    # Verify the final database state.
    with connect_test_db() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT status
                FROM ticket_listings
                WHERE id = %s
                """,
                (listing_id,),
            )
            assert cur.fetchone()[0] == "sold"

            cur.execute(
                """
                SELECT COUNT(*)
                FROM order_items
                WHERE listing_id = %s
                """,
                (listing_id,),
            )
            assert cur.fetchone()[0] == 1