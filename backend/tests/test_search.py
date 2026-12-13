from datetime import datetime, timedelta, timezone

from tests.test_events import create_event


def iso(days):
    return (datetime.now(timezone.utc) + timedelta(days=days)).isoformat()


def seed(client, admin_headers):
    create_event(client, admin_headers, code="ROCK-1", name="Rock Night",
                 venue="Phoenix Arena", category="Music", price=499.0, starts_at=iso(5))
    create_event(client, admin_headers, code="JAZZ-1", name="Jazz Evening",
                 venue="Blue Note Hall", category="Music", price=999.0, starts_at=iso(10))
    create_event(client, admin_headers, code="TECH-1", name="AI Summit",
                 venue="Phoenix Arena", category="Tech", price=1999.0, starts_at=iso(20))


def codes(res):
    assert res.status_code == 200, res.text
    return sorted(e["code"] for e in res.json())


def test_search_by_name(client, admin_headers):
    seed(client, admin_headers)
    assert codes(client.get("/api/events/search", params={"name": "rock"})) == ["ROCK-1"]


def test_search_by_venue(client, admin_headers):
    seed(client, admin_headers)
    assert codes(client.get("/api/events/search", params={"venue": "phoenix"})) == ["ROCK-1", "TECH-1"]


def test_search_by_category(client, admin_headers):
    seed(client, admin_headers)
    assert codes(client.get("/api/events/search", params={"category": "Music"})) == ["JAZZ-1", "ROCK-1"]


def test_search_by_price_range(client, admin_headers):
    seed(client, admin_headers)
    res = client.get("/api/events/search", params={"min_price": 600, "max_price": 1500})
    assert codes(res) == ["JAZZ-1"]


def test_search_by_date_range(client, admin_headers):
    seed(client, admin_headers)
    res = client.get(
        "/api/events/search", params={"date_from": iso(7), "date_to": iso(15)}
    )
    assert codes(res) == ["JAZZ-1"]


def test_search_combined_filters(client, admin_headers):
    seed(client, admin_headers)
    res = client.get(
        "/api/events/search", params={"category": "Music", "max_price": 600}
    )
    assert codes(res) == ["ROCK-1"]
