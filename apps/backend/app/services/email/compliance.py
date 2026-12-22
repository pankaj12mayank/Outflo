"""
Outflo - Email Compliance Helpers.

Signed unsubscribe tokens plus a centralized suppression check used before
any outbound email is dispatched. Tokens are HMAC-SHA256 signed with the
application secret so an unsubscribe link can be validated without a
database lookup or an authenticated session.
"""

from __future__ import annotations

import base64
import hashlib
import hmac
import re
from typing import Any, Dict, Optional

from app.core.config import settings
from app.db.mongodb import MongoDB


def _b64encode(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).decode("ascii").rstrip("=")


def _b64decode(value: str) -> bytes:
    padding = "=" * (-len(value) % 4)
    return base64.urlsafe_b64decode(f"{value}{padding}")


def _sign(payload: bytes) -> str:
    key = (settings.secret_key or "").encode("utf-8")
    return _b64encode(hmac.new(key, payload, hashlib.sha256).digest())


def email_match_pattern(email: str) -> Dict[str, str]:
    """Case-insensitive exact-match filter for an email field."""
    return {"$regex": f"^{re.escape((email or '').strip().lower())}$", "$options": "i"}


def build_unsubscribe_token(email: str, organization_id: Optional[str] = None) -> str:
    """Create a signed, URL-safe unsubscribe token for an email/org pair."""
    payload = f"{(email or '').strip().lower()}|{organization_id or ''}".encode("utf-8")
    return f"{_b64encode(payload)}.{_sign(payload)}"


def parse_unsubscribe_token(token: str) -> Optional[Dict[str, Optional[str]]]:
    """Validate a token and return {email, organization_id} or None when invalid."""
    if not token or "." not in token:
        return None
    try:
        payload_b64, signature = token.rsplit(".", 1)
        payload = _b64decode(payload_b64)
    except Exception:
        return None

    if not hmac.compare_digest(_sign(payload), signature):
        return None

    try:
        email, organization_id = payload.decode("utf-8").split("|", 1)
    except Exception:
        return None

    email = email.strip().lower()
    if "@" not in email:
        return None
    return {"email": email, "organization_id": organization_id or None}


async def is_suppressed(email: str, organization_id: Optional[str] = None) -> bool:
    """True when the address unsubscribed or previously bounced.

    When an organization is provided, organization-scoped records and global
    records (no organization) both apply.
    """
    email = (email or "").strip().lower()
    if not email:
        return False

    query: Dict[str, Any] = {"email": email_match_pattern(email)}
    if organization_id:
        query["$or"] = [
            {"organization_id": organization_id},
            {"organization_id": None},
        ]

    for collection in ("unsubscribed_emails", "bounced_emails"):
        if await MongoDB.get_collection(collection).find_one(query):
            return True
    return False
