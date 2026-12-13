from tests.conftest import register


def test_register_returns_token_and_user(client):
    res = register(client)
    assert res.status_code in (200, 201)
    body = res.json()
    assert body["access_token"]
    assert body["user"]["email"] == "user@example.com"
    assert body["user"]["is_admin"] is False


def test_register_duplicate_email_rejected(client):
    assert register(client).status_code in (200, 201)
    res = register(client)
    assert res.status_code == 400
    assert "already" in res.json()["detail"].lower()


def test_login_with_correct_password(client):
    register(client)
    res = client.post(
        "/api/auth/login",
        json={"email": "user@example.com", "password": "secret123"},
    )
    assert res.status_code == 200
    assert res.json()["access_token"]


def test_login_with_wrong_password_rejected(client):
    register(client)
    res = client.post(
        "/api/auth/login",
        json={"email": "user@example.com", "password": "wrong-password"},
    )
    assert res.status_code == 401


def test_protected_endpoint_requires_token(client):
    res = client.get("/api/bookings/me")
    assert res.status_code == 401


def test_register_can_create_admin_for_demo(client):
    res = register(client, email="boss@example.com", is_admin=True)
    assert res.status_code in (200, 201)
    assert res.json()["user"]["is_admin"] is True
