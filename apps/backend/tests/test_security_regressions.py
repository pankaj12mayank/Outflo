"""Security regression tests.

These tests pin down the *intended* behaviour of privilege and tenant
boundaries. They run against the in-process ASGI app backed by the persistent
LocalDB engine (``USE_LOCAL_DB=true``, selected by ``tests/conftest.py``), so no
PostgreSQL or MongoDB server is required.

Unlike the legacy SQLAlchemy fixtures in ``conftest.py``, the fixture below
connects the Mongo-compatible layer directly; every test gets its own throwaway
database file.
"""

import asyncio
from datetime import datetime

import pytest
from bson import ObjectId
from fastapi.testclient import TestClient

pytestmark = pytest.mark.security

_ORIGINAL_HASH = "$2b$12$" + "x" * 53


def _run(coro):
    """Run a coroutine from a synchronous TestClient-based test."""
    return asyncio.run(coro)


@pytest.fixture()
def api(tmp_path, monkeypatch):
    from app.core.config import settings
    from app.db.mongodb import MongoDB

    # Force the zero-dependency LocalDB engine regardless of ambient services.
    monkeypatch.setattr(settings, "use_local_db", True)
    monkeypatch.setattr(settings, "local_db_fallback", True)
    monkeypatch.setattr(settings, "local_db_path", str(tmp_path / "security-regressions.db"))
    monkeypatch.setenv("OUTFLO_USE_LOCAL_DB", "true")

    _run(MongoDB.disconnect())
    _run(MongoDB.connect())

    from app.main import app

    client = TestClient(app, raise_server_exceptions=False)
    try:
        yield client
    finally:
        client.close()
        _run(MongoDB.disconnect())


def _insert_user(org_id: str, role: str = "organization_admin", **overrides) -> dict:
    from app.db.mongodb import MongoDB

    async def _insert():
        now = datetime.utcnow()
        doc = {
            "email": f"{ObjectId()}@example.com",
            "full_name": "Security Test User",
            "password_hash": _ORIGINAL_HASH,
            "role": role,
            "organization_id": org_id,
            "is_active": True,
            "is_email_verified": True,
            "created_at": now,
            "updated_at": now,
        }
        doc.update(overrides)
        result = await MongoDB.get_collection("users").insert_one(doc)
        doc["_id"] = result.inserted_id
        return doc

    return _run(_insert())


def _find_one(collection: str, query: dict):
    from app.db.mongodb import MongoDB

    return _run(MongoDB.get_collection(collection).find_one(query))


def _auth_headers(user: dict) -> dict:
    from app.core.security import create_access_token

    token = create_access_token(
        {
            "sub": str(user["_id"]),
            "email": user["email"],
            "role": user.get("role", "team_member"),
            "organization_id": user.get("organization_id"),
        }
    )
    return {"Authorization": f"Bearer {token}"}


@pytest.mark.parametrize("method", ["put", "patch"])
def test_org_admin_cannot_promote_member_to_system_owner(api, method):
    """An organization admin must never mint a platform-level system_owner."""
    org_id = str(ObjectId())
    admin = _insert_user(org_id, role="organization_admin")
    member = _insert_user(org_id, role="team_member")

    response = getattr(api, method)(
        f"/api/v1/team/members/{member['_id']}",
        json={"role": "system_owner"},
        headers=_auth_headers(admin),
    )

    assert response.status_code in (400, 403), response.text
    stored = _find_one("users", {"_id": member["_id"]})
    assert stored["role"] == "team_member"


def test_org_admin_cannot_write_password_hash_via_member_update(api):
    """Mass assignment of password_hash through the team API must be blocked."""
    org_id = str(ObjectId())
    admin = _insert_user(org_id, role="organization_admin")
    member = _insert_user(org_id, role="team_member")

    response = api.patch(
        f"/api/v1/team/members/{member['_id']}",
        json={"password_hash": "$2b$12$attacker-controlled-hash"},
        headers=_auth_headers(admin),
    )

    assert response.status_code != 500, response.text
    stored = _find_one("users", {"_id": member["_id"]})
    assert stored["password_hash"] == _ORIGINAL_HASH


def test_create_task_returns_document_and_forces_org_from_jwt(api):
    """POST /tasks must return a task document and ignore a spoofed org id."""
    org_id = str(ObjectId())
    spoofed_org_id = str(ObjectId())
    user = _insert_user(org_id, role="team_member")

    response = api.post(
        "/api/v1/tasks",
        json={
            "title": "Send pricing email",
            "task_type": "send_email",
            "description": "Email the enterprise pricing sheet",
            "priority": "high",
            "organization_id": spoofed_org_id,
        },
        headers=_auth_headers(user),
    )

    assert response.status_code == 200, response.text
    body = response.json()
    assert body.get("id"), body
    assert body.get("title"), body

    stored = _find_one("background_tasks", {"_id": ObjectId(body["id"])})
    assert stored is not None
    assert stored["organization_id"] == org_id
    assert stored["organization_id"] != spoofed_org_id
    assert stored["task_type"] == "send_email"


def test_impersonate_verify_requires_system_owner_token(api):
    """Impersonation token verification is a system-owner-only operation."""
    anonymous = api.get("/api/v1/impersonate/verify", params={"token": "not-a-token"})
    assert anonymous.status_code in (401, 403), anonymous.text

    org_id = str(ObjectId())
    org_admin = _insert_user(org_id, role="organization_admin")
    non_owner = api.get(
        "/api/v1/impersonate/verify",
        params={"token": "not-a-token"},
        headers=_auth_headers(org_admin),
    )
    assert non_owner.status_code in (401, 403), non_owner.text


def test_email_open_webhook_only_updates_callers_organization(api):
    """A webhook call may only mutate sent_emails owned by the caller's org."""
    org_id = str(ObjectId())
    other_org_id = str(ObjectId())
    caller = _insert_user(org_id, role="organization_admin")
    own_message_id = f"own-{ObjectId()}"
    foreign_message_id = f"foreign-{ObjectId()}"

    async def _seed_emails():
        from app.db.mongodb import MongoDB

        coll = MongoDB.get_collection("sent_emails")
        own = await coll.insert_one(
            {"organization_id": org_id, "message_id": own_message_id, "status": "sent"}
        )
        foreign = await coll.insert_one(
            {"organization_id": other_org_id, "message_id": foreign_message_id, "status": "sent"}
        )
        return own.inserted_id, foreign.inserted_id

    own_id, foreign_id = _run(_seed_emails())
    headers = _auth_headers(caller)

    foreign_response = api.post(
        "/api/v1/polls/webhook/email-open",
        json={"message_id": foreign_message_id},
        headers=headers,
    )
    assert foreign_response.status_code in (200, 403, 404), foreign_response.text
    foreign_doc = _find_one("sent_emails", {"_id": foreign_id})
    assert foreign_doc["status"] == "sent", "another organization's email was mutated"

    own_response = api.post(
        "/api/v1/polls/webhook/email-open",
        json={"message_id": own_message_id},
        headers=headers,
    )
    assert own_response.status_code == 200, own_response.text
    own_doc = _find_one("sent_emails", {"_id": own_id})
    assert own_doc["status"] == "opened"
