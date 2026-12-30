import os

os.environ.setdefault("DATABASE_URL", "sqlite:///./test.db")
os.environ["SECRET_KEY"] = "test-only-key-that-is-long-enough-000000"
os.environ["SEED_DEMO"] = "false"

import pytest
from fastapi.testclient import TestClient

from app import security
from app.db import Base, SessionLocal, engine
from app.main import app
from app.seed import seed

PASSWORD = "demo-pass-2468"
# One hash for the whole run: argon2 is slow on purpose
_hash = security.hasher.hash(PASSWORD)


@pytest.fixture
def client(monkeypatch):
    # These tests wipe the database, so refuse anything not named for testing
    assert "test" in (engine.url.database or ""), "Point DATABASE_URL at a test database"
    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)
    with SessionLocal() as db:
        with monkeypatch.context() as m:
            m.setattr("app.seed.hasher", type("H", (), {"hash": staticmethod(lambda _: _hash)}))
            seed(db)
    security.login_limiter.hits.clear()
    security.account_limiter.hits.clear()
    security.form_limiter.hits.clear()
    with TestClient(app, base_url="http://test/api/") as c:
        yield c
    engine.dispose()


@pytest.fixture
def as_user(client):
    def sign_in(name: str):
        r = client.post("auth/login", json={"email": f"{name}@mediconnect.example", "password": PASSWORD})
        assert r.status_code == 200, r.text
        return {"headers": {"Authorization": f"Bearer {r.json()['access_token']}"}}

    return sign_in
