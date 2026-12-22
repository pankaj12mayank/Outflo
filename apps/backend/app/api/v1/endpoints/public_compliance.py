"""
Outflo - Public compliance endpoints.

Unauthenticated unsubscribe handling used by List-Unsubscribe headers and
footer links. Tokens are HMAC-signed by app.services.email.compliance, so no
session is required and the email address is never exposed in the clear.
"""

from __future__ import annotations

import html
import json
from datetime import datetime
from typing import Any, Dict, Optional
from urllib.parse import parse_qs

from fastapi import APIRouter, Query, Request
from fastapi.responses import HTMLResponse, JSONResponse

from app.db.mongodb import MongoDB
from app.services.email.compliance import email_match_pattern, parse_unsubscribe_token

router = APIRouter(prefix="/unsubscribe", tags=["Compliance"])


def _page(title: str, message: str, status_hint: str = "") -> str:
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>{html.escape(title)} · Outflo</title>
  <style>
    :root {{ color-scheme: dark; }}
    * {{ box-sizing: border-box; }}
    body {{
      margin: 0; min-height: 100vh; display: flex; align-items: center; justify-content: center;
      padding: 24px; background: #050508; color: #f8fafc;
      font-family: "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      background-image:
        radial-gradient(ellipse 75% 48% at 50% -12%, rgba(37, 99, 235, 0.16), transparent 72%),
        radial-gradient(ellipse 52% 42% at 92% 18%, rgba(16, 185, 129, 0.08), transparent 65%);
    }}
    .card {{
      width: 100%; max-width: 480px; padding: 40px 36px; text-align: center;
      background: rgba(15, 23, 42, 0.6); border: 1px solid rgba(255, 255, 255, 0.08);
      border-radius: 20px; box-shadow: 0 8px 32px rgba(0, 0, 0, 0.4), inset 0 1px 0 rgba(255, 255, 255, 0.08);
      backdrop-filter: blur(20px); -webkit-backdrop-filter: blur(20px);
    }}
    .mark {{
      width: 52px; height: 52px; margin: 0 auto 20px; border-radius: 16px;
      display: flex; align-items: center; justify-content: center;
      background: linear-gradient(135deg, rgba(37, 99, 235, 0.22), rgba(5, 150, 105, 0.22));
      border: 1px solid rgba(56, 189, 248, 0.3); font-size: 24px;
    }}
    h1 {{
      margin: 0 0 12px; font-size: 24px; letter-spacing: -0.025em;
      background: linear-gradient(135deg, #38bdf8 0%, #10b981 100%);
      -webkit-background-clip: text; background-clip: text; color: transparent;
    }}
    p {{ margin: 0; color: #94a3b8; font-size: 14px; line-height: 1.65; }}
    .hint {{ margin-top: 18px; font-size: 12px; color: #64748b; font-family: ui-monospace, monospace; }}
    a {{ color: #38bdf8; text-decoration: none; }}
    a:hover {{ text-decoration: underline; }}
  </style>
</head>
<body>
  <main class="card">
    <div class="mark">✉</div>
    <h1>{html.escape(title)}</h1>
    <p>{message}</p>
    {f'<p class="hint">{html.escape(status_hint)}</p>' if status_hint else ''}
    <p class="hint"><a href="https://outflo.com">outflo.com</a></p>
  </main>
</body>
</html>"""


async def _token_from_request(request: Request, token: Optional[str]) -> str:
    if token and token.strip():
        return token.strip()

    query_token = request.query_params.get("token")
    if query_token:
        return query_token.strip()

    try:
        raw = await request.body()
    except Exception:
        return ""
    if not raw:
        return ""

    text = raw.decode("utf-8", errors="ignore")
    content_type = request.headers.get("content-type", "")
    if "application/json" in content_type:
        try:
            data = json.loads(text)
            return str((data or {}).get("token") or "").strip()
        except Exception:
            return ""

    try:
        values = parse_qs(text)
        return str((values.get("token") or [""])[0]).strip()
    except Exception:
        return ""


async def _apply_unsubscribe(token: str, source: str) -> Optional[Dict[str, Any]]:
    parsed = parse_unsubscribe_token(token)
    if not parsed:
        return None

    email = parsed["email"]
    organization_id = parsed["organization_id"]
    now = datetime.utcnow()

    await MongoDB.connect()

    await MongoDB.get_collection("unsubscribed_emails").update_one(
        {"email": email, "organization_id": organization_id},
        {
            "$set": {
                "email": email,
                "organization_id": organization_id,
                "source": source,
                "updated_at": now,
            },
            "$setOnInsert": {"unsubscribed_at": now},
        },
        upsert=True,
    )

    lead_query: Dict[str, Any] = {"email": email_match_pattern(email)}
    if organization_id:
        lead_query["organization_id"] = organization_id
    await MongoDB.get_collection("leads").update_many(
        lead_query,
        {
            "$set": {
                "status": "unsubscribed",
                "do_not_email": True,
                "updated_at": now,
            }
        },
    )

    return {"email": email, "organization_id": organization_id}


@router.get("", response_class=HTMLResponse)
async def unsubscribe_get(
    request: Request,
    token: str = Query("", description="Signed unsubscribe token"),
):
    """One-click unsubscribe landing page (no authentication required)."""
    result = await _apply_unsubscribe(token, source="link")
    if not result:
        return HTMLResponse(
            _page(
                "Invalid unsubscribe link",
                "This link is invalid or has been modified. If you keep receiving "
                "emails, reply to any message and our team will remove you manually.",
                "Token could not be verified",
            ),
            status_code=400,
        )
    return HTMLResponse(
        _page(
            "You're unsubscribed",
            f"<strong>{html.escape(result['email'])}</strong> will no longer receive "
            "outreach emails from this workspace. The change takes effect immediately.",
            "No further action is needed",
        )
    )


@router.post("")
async def unsubscribe_post(
    request: Request,
    token: Optional[str] = Query(None, description="Signed unsubscribe token"),
):
    """One-click unsubscribe target for List-Unsubscribe-Post (RFC 8058)."""
    resolved = await _token_from_request(request, token)
    result = await _apply_unsubscribe(resolved, source="one_click")
    if not result:
        return JSONResponse({"success": False, "error": "invalid_token"}, status_code=400)
    return {"success": True}
