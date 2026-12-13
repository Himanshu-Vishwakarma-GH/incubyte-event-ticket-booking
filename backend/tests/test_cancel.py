from tests.conftest import auth_headers
from tests.test_booking import seats_of
from tests.test_events import create_event, future


def book(client, event_id, headers, tickets=2):
    res = client.post(f"/api/events/{event_id}/book", json={"tickets": tickets}, headers=headers)
    assert res.status_code in (200, 201), res.text
    return res.json()


def test_cancel_returns_seats(client, admin_headers, user_headers):
    event = create_event(client, admin_headers, seats_available=10)
    booking = book(client, event["id"], user_headers, tickets=4)
    assert seats_of(client, "ROCK-2026") == 6
    res = client.post(f"/api/bookings/{booking['id']}/cancel", headers=user_headers)
    assert res.status_code == 200, res.text
    assert res.json()["status"] == "cancelled"
    assert seats_of(client, "ROCK-2026") == 10


def test_only_owner_can_cancel(client, admin_headers, user_headers):
    event = create_event(client, admin_headers)
    booking = book(client, event["id"], user_headers)
    stranger = auth_headers(client, "stranger@example.com")
    res = client.post(f"/api/bookings/{booking['id']}/cancel", headers=stranger)
    assert res.status_code == 403


def test_cannot_cancel_twice(client, admin_headers, user_headers):
    event = create_event(client, admin_headers, seats_available=10)
    booking = book(client, event["id"], user_headers, tickets=3)
    assert client.post(f"/api/bookings/{booking['id']}/cancel", headers=user_headers).status_code == 200
    res = client.post(f"/api/bookings/{booking['id']}/cancel", headers=user_headers)
    assert res.status_code == 400
    assert seats_of(client, "ROCK-2026") == 10  # seats returned only once


def test_cannot_cancel_after_event_starts(client, admin_headers, user_headers):
    event = create_event(client, admin_headers)
    booking = book(client, event["id"], user_headers)
    # Admin moves the event into the past, then cancellation must fail.
    client.put(
        f"/api/events/{event['id']}", json={"starts_at": future(days=-1)},
        headers=admin_headers,
    )
    res = client.post(f"/api/bookings/{booking['id']}/cancel", headers=user_headers)
    assert res.status_code == 400


def test_cancel_missing_booking_404(client, user_headers):
    res = client.post("/api/bookings/99999/cancel", headers=user_headers)
    assert res.status_code == 404


def test_admin_can_add_seats(client, admin_headers):
    event = create_event(client, admin_headers, seats_available=10)
    res = client.post(
        f"/api/events/{event['id']}/add-seats", json={"seats": 50}, headers=admin_headers
    )
    assert res.status_code == 200, res.text
    assert res.json()["seats_available"] == 60


def test_non_admin_cannot_add_seats(client, admin_headers, user_headers):
    event = create_event(client, admin_headers)
    res = client.post(
        f"/api/events/{event['id']}/add-seats", json={"seats": 50}, headers=user_headers
    )
    assert res.status_code == 403


def test_add_seats_must_be_positive(client, admin_headers):
    event = create_event(client, admin_headers)
    res = client.post(
        f"/api/events/{event['id']}/add-seats", json={"seats": 0}, headers=admin_headers
    )
    assert res.status_code == 422
