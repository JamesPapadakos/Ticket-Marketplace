from fastapi.testclient import TestClient

from backend.main import app

client = TestClient(app)


def test_root():
    response = client.get("/")

    assert response.status_code == 200
    assert response.json() == {
        "message": "Ticket Marketplace API is running"
    }


def test_get_events():
    response = client.get("/events")

    assert response.status_code == 200

    data = response.json()

    assert "page" in data
    assert "page_size" in data
    assert "total" in data
    assert "total_pages" in data
    assert "events" in data

    assert data["page"] == 1
    assert data["page_size"] == 20
    assert isinstance(data["events"], list)

    if data["events"]:
        event = data["events"][0]

        assert "id" in event
        assert "name" in event
        assert "event_type" in event
        assert "event_date" in event
        assert "venue" in event
        assert "city" in event


def test_event_not_found():
    response = client.get("/events/999999999")

    assert response.status_code == 404
    assert response.json()["detail"] == "Event not found"


def test_invalid_min_price():
    response = client.get(
        "/events/1/tickets",
        params={"min_price": -10},
    )

    assert response.status_code == 400


def test_invalid_price_range():
    response = client.get(
        "/events/1/tickets",
        params={
            "min_price": 300,
            "max_price": 100,
        },
    )

    assert response.status_code == 400


def test_invalid_sort():
    response = client.get(
        "/events/1/tickets",
        params={"sort": "random"},
    )

    assert response.status_code == 422


def test_order_not_found():
    response = client.get("/orders/999999999")

    assert response.status_code == 404

def test_invalid_page():
    response = client.get("/events?page=0")

    assert response.status_code == 400


def test_invalid_page_size():
    response = client.get("/events?page_size=200")

    assert response.status_code == 400

def test_ticket_pagination():
    response = client.get(
        "/events/1/tickets",
        params={"page": 1, "page_size": 5},
    )

    assert response.status_code == 200

    data = response.json()

    assert data["page"] == 1
    assert data["page_size"] == 5
    assert "total" in data
    assert "total_pages" in data
    assert isinstance(data["tickets"], list)
    assert len(data["tickets"]) <= 5


def test_invalid_ticket_page():
    response = client.get(
        "/events/1/tickets",
        params={"page": 0},
    )

    assert response.status_code == 400


def test_invalid_ticket_page_size():
    response = client.get(
        "/events/1/tickets",
        params={"page_size": 200},
    )

    assert response.status_code == 400