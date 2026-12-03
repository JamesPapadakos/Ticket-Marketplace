import os

import psycopg
from dotenv import load_dotenv
from fastapi import HTTPException

load_dotenv()


def get_connection():
    """Connect to local or hosted PostgreSQL."""
    try:
        database_url = os.getenv("DATABASE_URL")

        if database_url:
            return psycopg.connect(database_url)

        return psycopg.connect(
            host=os.getenv("DB_HOST"),
            port=os.getenv("DB_PORT", "5432"),
            dbname=os.getenv("DB_NAME"),
            user=os.getenv("DB_USER"),
            password=os.getenv("DB_PASSWORD"),
        )

    except psycopg.OperationalError:
        raise HTTPException(
            status_code=503,
            detail="Database connection unavailable",
        )
