"""FastAPI smoke tests use an isolated in-memory database instead of Supabase."""

import importlib
import os
import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool


@pytest.fixture()
def client(monkeypatch):
    # Set this before importing the app because database.py reads its URL at import time.
    monkeypatch.setenv("DATABASE_URL", "sqlite://")
    monkeypatch.setenv("JWT_SECRET_KEY", "test-only-secret-key-with-at-least-32-bytes")
    monkeypatch.setenv("FRONTEND_ORIGINS", "https://roadscan.test,http://localhost:3000")
    os.environ["DATABASE_URL"] = "sqlite://"
    sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
    from database import Base, get_db
    from models import Report

    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    TestingSession = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    session = TestingSession()
    session.add(Report(
        latitude=36.75321,
        longitude=3.05123,
        defect_type="Pothole",
        confidence_score=0.91,
        detection_count=1,
        status="detected",
        user_id=987,
    ))
    session.add(Report(
        latitude=36.71,
        longitude=3.02,
        defect_type="Pothole",
        confidence_score=0.55,
        detection_count=1,
        status="detected",
        user_id=988,
    ))
    session.add(Report(
        latitude=35.81234,
        longitude=4.12345,
        defect_type="Pavement crack",
        confidence_score=0.70,
        detection_count=1,
        status="detected",
        user_id=989,
    ))
    session.commit()
    session.close()

    def override_database():
        db = TestingSession()
        try:
            yield db
        finally:
            db.close()

    auth = importlib.import_module("routers.auth")
    auth._RATE_LIMIT_BUCKET.clear()
    app = importlib.import_module("main").app
    app.dependency_overrides[get_db] = override_database
    with TestClient(app, base_url="https://roadscan.test") as test_client:
        yield test_client
    app.dependency_overrides.clear()
    Base.metadata.drop_all(engine)
    engine.dispose()


def test_health_endpoint(client):
    response = client.get("/")
    assert response.status_code == 200
    assert response.json()["docs_url"] == "/docs"


def test_public_reports_support_limit_500_and_hide_user_id(client):
    response = client.get("/api/v1/reports?skip=0&limit=500")
    assert response.status_code == 200
    pins = response.json()
    assert {pin["id"] for pin in pins} == {1, 3}
    assert all(set(pin) == {"id", "latitude", "longitude"} for pin in pins)
    primary = next(pin for pin in pins if pin["id"] == 1)
    assert primary["latitude"] == 36.75
    assert primary["longitude"] == 3.05
    detail = client.get("/api/v1/reports/1")
    assert detail.status_code == 200
    assert set(detail.json()) == {"id", "latitude", "longitude"}
    assert client.get("/api/v1/reports/2").status_code == 404


def test_auth_uses_secure_http_only_cookie_and_logout_clears_it(client):
    response = client.post("/api/v1/auth/register", json={
        "email": "cookie-test@example.com",
        "username": "Cookie Tester",
        "password": "a-long-test-password",
    })
    assert response.status_code == 201
    assert "access_token" not in response.json()
    cookie = response.headers["set-cookie"].lower()
    assert "roadscan_access_token=" in cookie
    assert "httponly" in cookie and "secure" in cookie and "samesite=none" in cookie
    assert client.get("/api/v1/auth/me").json()["email"] == "cookie-test@example.com"

    bearer_token = client.cookies.get("roadscan_access_token")
    client.cookies.clear()
    bearer_user = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {bearer_token}"})
    assert bearer_user.status_code == 200

    login = client.post(
        "/api/v1/auth/login",
        data={"username": "cookie-test@example.com", "password": "a-long-test-password"},
    )
    assert login.status_code == 200
    assert "httponly" in login.headers["set-cookie"].lower()

    logout = client.post("/api/v1/auth/logout")
    assert logout.status_code == 204
    assert "max-age=0" in logout.headers["set-cookie"].lower()


def test_cors_allows_credentials_only_for_configured_origin(client):
    response = client.options(
        "/api/v1/auth/login",
        headers={
            "Origin": "https://roadscan.test",
            "Access-Control-Request-Method": "POST",
        },
    )
    assert response.headers["access-control-allow-origin"] == "https://roadscan.test"
    assert response.headers["access-control-allow-credentials"] == "true"

    rejected = client.post(
        "/api/v1/auth/register",
        headers={"Origin": "https://attacker.test"},
        json={"email": "blocked@example.com", "username": "Blocked", "password": "password-123"},
    )
    assert rejected.status_code == 403
