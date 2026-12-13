from tests.test_events import create_event, future


def seats_of(client, code):
    for event in client.get("/api/events").json():
        if event["code"] == code:
            return event["seats_available"]
    raise AssertionError(f"event {code} not listed")


def test_booking_decreases_seats_and_stores_total(client, admin_headers, user_headers):
    event = create_event(client, admin_headers, seats_available=100, price=499.0)
    res = client.post(f"/api/events/{event['id']}/book", json={"tickets": 2}, headers=user_headers)
    assert res.status_code in (200, 201), res.text
    booking = res.json()
    assert booking["tickets"] == 2
    assert booking["total_price"] == 998.0
    assert booking["status"] == "confirmed"
    assert booking["booked_at"]
    assert seats_of(client, "ROCK-2026") == 98


def test_booking_zero_or_negative_tickets_rejected(client, admin_headers, user_headers):
    event = create_event(client, admin_headers, seats_available=10)
    for bad in (0, -3):
        res = client.post(f"/api/events/{event['id']}/book", json={"tickets": bad}, headers=user_headers)
        assert res.status_code in (400, 422), res.text
    assert seats_of(client, "ROCK-2026") == 10


def test_booking_fractional_tickets_rejected(client, admin_headers, user_headers):
    event = create_event(client, admin_headers, seats_available=10)
    res = client.post(f"/api/events/{event['id']}/book", json={"tickets": 1.5}, headers=user_headers)
    assert res.status_code == 422
    assert seats_of(client, "ROCK-2026") == 10


def test_booking_more_than_seats_rejected_seats_unchanged(client, admin_headers, user_headers):
    event = create_event(client, admin_headers, seats_available=3)
    res = client.post(f"/api/events/{event['id']}/book", json={"tickets": 4}, headers=user_headers)
    assert res.status_code == 400
    assert seats_of(client, "ROCK-2026") == 3


def test_booking_exactly_all_seats_allowed(client, admin_headers, user_headers):
    event = create_event(client, admin_headers, seats_available=3)
    res = client.post(f"/api/events/{event['id']}/book", json={"tickets": 3}, headers=user_headers)
    assert res.status_code in (200, 201)
    assert seats_of(client, "ROCK-2026") == 0


def test_past_event_cannot_be_booked(client, admin_headers, user_headers):
    event = create_event(client, admin_headers, starts_at=future(days=-1))
    res = client.post(f"/api/events/{event['id']}/book", json={"tickets": 1}, headers=user_headers)
    assert res.status_code == 400


def test_booking_requires_login(client, admin_headers):
    event = create_event(client, admin_headers)
    res = client.post(f"/api/events/{event['id']}/book", json={"tickets": 1})
    assert res.status_code == 401


def test_my_bookings_lists_only_own(client, admin_headers, user_headers):
    from tests.conftest import auth_headers

    event = create_event(client, admin_headers)
    client.post(f"/api/events/{event['id']}/book", json={"tickets": 2}, headers=user_headers)
    mine = client.get("/api/bookings/me", headers=user_headers).json()
    assert len(mine) == 1
    assert mine[0]["event"]["code"] == "ROCK-2026"
    other = auth_headers(client, "other@example.com")
    assert client.get("/api/bookings/me", headers=other).json() == []
