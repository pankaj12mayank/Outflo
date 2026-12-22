"""Compliance tests: signed unsubscribe tokens, suppression and public endpoint."""

import base64
from datetime import datetime

import pytest


@pytest.fixture
async def local_db(tmp_path):
    """Point the MongoDB facade at a unique throwaway LocalDB for this test."""
    from app.core.config import settings
    from app.db.local_store import LocalMongoClient
    from app.db.mongodb import MongoDB

    client = LocalMongoClient(tmp_path / "outflo_compliance_test.db")
    database = client[settings.mongo_database]

    previous = (MongoDB._client, MongoDB._database, MongoDB._is_local)
    MongoDB._client = client
    MongoDB._database = database
    MongoDB._is_local = True
    try:
        yield database
    finally:
        MongoDB._client, MongoDB._database, MongoDB._is_local = previous
        client.close()


def test_unsubscribe_token_round_trip():
    from app.services.email.compliance import build_unsubscribe_token, parse_unsubscribe_token

    token = build_unsubscribe_token("User@Example.com", "org-abc")
    assert parse_unsubscribe_token(token) == {
        "email": "user@example.com",
        "organization_id": "org-abc",
    }

    no_org = build_unsubscribe_token("solo@example.com", None)
    assert parse_unsubscribe_token(no_org) == {
        "email": "solo@example.com",
        "organization_id": None,
    }


def test_unsubscribe_token_rejects_tampering():
    from app.services.email.compliance import build_unsubscribe_token, parse_unsubscribe_token

    token = build_unsubscribe_token("victim@example.com", "org-abc")
    payload, signature = token.rsplit(".", 1)

    forged_payload = (
        base64.urlsafe_b64encode(b"attacker@example.com|org-abc").decode().rstrip("=")
    )
    assert parse_unsubscribe_token(f"{forged_payload}.{signature}") is None

    flipped = ("A" if signature[0] != "A" else "B") + signature[1:]
    assert parse_unsubscribe_token(f"{payload}.{flipped}") is None

    assert parse_unsubscribe_token("") is None
    assert parse_unsubscribe_token("not-a-token") is None
    assert parse_unsubscribe_token(f"{payload}.") is None


async def test_is_suppressed_after_unsubscribe(local_db):
    from app.services.email.compliance import is_suppressed

    email = "Suppressed@Example.com"
    org_id = "org-suppress"

    assert await is_suppressed(email, org_id) is False

    await local_db["unsubscribed_emails"].insert_one({
        "email": email.lower(),
        "organization_id": org_id,
        "source": "link",
        "unsubscribed_at": datetime.utcnow(),
    })

    assert await is_suppressed("suppressed@example.com", org_id) is True
    assert await is_suppressed("SUPPRESSED@example.com") is True

    await local_db["bounced_emails"].insert_one({
        "email": "bounce@example.com",
        "organization_id": org_id,
        "bounce_type": "hard",
        "bounce_count": 3,
    })
    assert await is_suppressed("Bounce@Example.com", org_id) is True
    assert await is_suppressed("someone-else@example.com", org_id) is False


async def test_unsubscribe_endpoint_updates_leads_and_is_idempotent(local_db):
    from httpx import ASGITransport, AsyncClient

    from app.main import app
    from app.services.email.compliance import build_unsubscribe_token

    email = "Lead@Example.com"
    org_id = "org-endpoint"
    inserted = await local_db["leads"].insert_one({
        "email": email.lower(),
        "organization_id": org_id,
        "status": "new",
        "created_at": datetime.utcnow(),
    })

    token = build_unsubscribe_token(email, org_id)
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        first = await client.get("/api/v1/unsubscribe", params={"token": token})
        assert first.status_code == 200
        assert "text/html" in first.headers["content-type"]

        second = await client.get("/api/v1/unsubscribe", params={"token": token})
        assert second.status_code == 200

        post = await client.post("/api/v1/unsubscribe", data={"token": token})
        assert post.status_code == 200
        assert post.json() == {"success": True}

        invalid = await client.get("/api/v1/unsubscribe", params={"token": f"{token}x"})
        assert invalid.status_code == 400

        invalid_post = await client.post("/api/v1/unsubscribe", data={"token": "garbage"})
        assert invalid_post.status_code == 400
        assert invalid_post.json()["success"] is False

    assert await local_db["unsubscribed_emails"].count_documents({"email": email.lower()}) == 1

    lead = await local_db["leads"].find_one({"_id": inserted.inserted_id})
    assert lead["status"] == "unsubscribed"
    assert lead["do_not_email"] is True
