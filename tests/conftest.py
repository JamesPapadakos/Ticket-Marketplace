import os

import psycopg
import pytest
from dotenv import load_dotenv

load_dotenv()


@pytest.fixture
def test_db():
    """Create an isolated transaction for each test."""
    test_db_name = "ticket_marketplace_test"

    # Never allow tests to modify the development database.
    if os.getenv("DB_NAME") == test_db_name:
        raise RuntimeError(
            "DB_NAME should point to the development database."
        )

    conn = psycopg.connect(
        host=os.getenv("DB_HOST"),
        port=os.getenv("DB_PORT", "5432"),
        dbname=test_db_name,
        user=os.getenv("DB_USER"),
        password=os.getenv("DB_PASSWORD"),
    )

    try:
        yield conn
    finally:
        conn.rollback()
        conn.close()