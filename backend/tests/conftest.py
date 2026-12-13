import os
import sys
import tempfile

# Point the app at a throwaway SQLite file BEFORE importing it.
_tmp = tempfile.mkdtemp()
os.environ["DATABASE_URL"] = f"sqlite:///{_tmp}/test.db"
os.environ["SEED_ON_STARTUP"] = "0"
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

import pytest
from fastapi.testclient import TestClient

from app.database import Base, engine
from app.main import app


@pytest.fixture()
def client():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    with TestClient(app) as c:
        yield c


def register(client, email="user@example.com", password="secret123", is_admin=False, name="Test User"):
    return client.post(
        "/api/auth/register",
        json={"name": name, "email": email, "password": password, "is_admin": is_admin},
    )


def auth_headers(client, email="user@example.com", is_admin=False):
    res = register(client, email=email, is_admin=is_admin)
    assert res.status_code in (200, 201), res.text
    token = res.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture()
def user_headers(client):
    return auth_headers(client, "user@example.com", is_admin=False)


@pytest.fixture()
def admin_headers(client):
    return auth_headers(client, "admin@example.com", is_admin=True)
