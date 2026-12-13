from datetime import datetime, timedelta, timezone


def future(days=7):
    return (datetime.now(timezone.utc) + timedelta(days=days)).isoformat()


def event_payload(**overrides):
    payload = {
        "code": "ROCK-2026",
        "name": "Rock Night Live",
        "venue": "Phoenix Arena",
        "category": "Music",
        "starts_at": future(),
        "price": 499.0,
        "seats_available": 100,
    }
    payload.update(overrides)
    return payload


def create_event(client, admin_headers, **overrides):
    res = client.post("/api/events", json=event_payload(**overrides), headers=admin_headers)
    assert res.status_code in (200, 201), res.text
    return res.json()


def test_admin_can_create_event(client, admin_headers):
    event = create_event(client, admin_headers)
    assert event["id"]
    assert event["code"] == "ROCK-2026"
    assert event["seats_available"] == 100


def test_non_admin_cannot_create_event(client, user_headers):
    res = client.post("/api/events", json=event_payload(), headers=user_headers)
    assert res.status_code == 403


def test_duplicate_event_code_rejected(client, admin_headers):
    create_event(client, admin_headers)
    res = client.post("/api/events", json=event_payload(name="Copycat"), headers=admin_headers)
    assert res.status_code == 400
    assert "code" in res.json()["detail"].lower()


def test_list_shows_only_upcoming_events(client, admin_headers):
    create_event(client, admin_headers, code="FUTURE-1")
    create_event(client, admin_headers, code="PAST-1", starts_at=future(days=-2))
    res = client.get("/api/events")
    assert res.status_code == 200
    codes = [e["code"] for e in res.json()]
    assert "FUTURE-1" in codes
    assert "PAST-1" not in codes


def test_admin_can_update_event(client, admin_headers):
    event = create_event(client, admin_headers)
    res = client.put(
        f"/api/events/{event['id']}", json={"price": 599.0, "venue": "New Dome"},
        headers=admin_headers,
    )
    assert res.status_code == 200
    assert res.json()["price"] == 599.0
    assert res.json()["venue"] == "New Dome"


def test_update_to_duplicate_code_rejected(client, admin_headers):
    create_event(client, admin_headers, code="AAA-1")
    second = create_event(client, admin_headers, code="BBB-2")
    res = client.put(
        f"/api/events/{second['id']}", json={"code": "AAA-1"}, headers=admin_headers
    )
    assert res.status_code == 400
    assert "code" in res.json()["detail"].lower()


def test_non_admin_cannot_update_or_delete(client, admin_headers, user_headers):
    event = create_event(client, admin_headers)
    assert client.put(
        f"/api/events/{event['id']}", json={"price": 1.0}, headers=user_headers
    ).status_code == 403
    assert client.delete(
        f"/api/events/{event['id']}", headers=user_headers
    ).status_code == 403


def test_admin_can_delete_event(client, admin_headers):
    event = create_event(client, admin_headers)
    res = client.delete(f"/api/events/{event['id']}", headers=admin_headers)
    assert res.status_code in (200, 204)
    codes = [e["code"] for e in client.get("/api/events").json()]
    assert "ROCK-2026" not in codes


def test_update_missing_event_404(client, admin_headers):
    res = client.put("/api/events/99999", json={"price": 1.0}, headers=admin_headers)
    assert res.status_code == 404
