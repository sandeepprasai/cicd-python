import os
import sys
from pathlib import Path

BACKEND_ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(BACKEND_ROOT))

os.environ["DATABASE_URL"] = "sqlite://"

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database import Base, get_db
from app.main import app


@pytest.fixture
def client():
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    sessions = sessionmaker(bind=engine, expire_on_commit=False)

    def override_db():
        with sessions() as db:
            yield db

    app.dependency_overrides[get_db] = override_db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()
    engine.dispose()


def test_crud_filter_and_history(client):
    assert client.get("/health").json() == {"status": "ok"}
    assert client.get("/ready").status_code == 200
    payload = {"company": " Example ", "role": "Engineer", "status": "saved"}
    created = client.post("/api/applications", json=payload)
    assert created.status_code == 201
    item = created.json()
    assert item["company"] == "Example"
    item_id = item["id"]
    client.post("/api/applications", json={"company": "Other", "role": "Designer", "status": "applied"})
    filtered = client.get("/api/applications", params={"q": "exam", "status": "saved"}).json()
    assert [x["id"] for x in filtered] == [item_id]
    changed = client.put(
        f"/api/applications/{item_id}",
        json={**payload, "status": "applied", "applied_date": "2026-01-02"},
    )
    assert changed.status_code == 200
    activities = client.get(f"/api/applications/{item_id}/activities").json()
    assert [a["action"] for a in activities] == ["updated", "created"]
    assert activities[0]["changes"]["status"] == {"from": "saved", "to": "applied"}
    assert client.delete(f"/api/applications/{item_id}").status_code == 204
    assert client.get(f"/api/applications/{item_id}").status_code == 404


@pytest.mark.parametrize("data", [
    {"company": " ", "role": "Engineer"},
    {"company": "Example", "role": "Engineer", "status": "invalid"},
    {"company": "Example", "role": "Engineer", "link": "javascript:alert(1)"},
])
def test_invalid_input(client, data):
    assert client.post("/api/applications", json=data).status_code == 422
