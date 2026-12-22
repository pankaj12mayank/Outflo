from fastapi import APIRouter, Depends, HTTPException, Query
from typing import List, Optional
from pydantic import BaseModel
from datetime import datetime

from app.middleware.rbac import require_permissions
from app.db.mongodb import MongoDB, serialize_doc, parse_object_id

router = APIRouter(prefix="/emails", tags=["Emails"])


class EmailResponse(BaseModel):
    id: str
    from_email: Optional[str] = None
    to_email: Optional[str] = None
    subject: Optional[str] = None
    status: Optional[str] = None
    created_at: Optional[str] = None


def _format_email_time(value) -> tuple[str, str]:
    if not value:
        return ("", "")
    if isinstance(value, str):
        try:
            dt = datetime.fromisoformat(value.replace("Z", "+00:00"))
        except ValueError:
            return (value[:10], "")
    else:
        dt = value
    return (dt.strftime("%Y-%m-%d"), dt.strftime("%I:%M %p").lstrip("0"))


def _map_inbox_item(doc: dict) -> dict:
    created = doc.get("created_at")
    date_str, time_str = _format_email_time(created)
    from_email = doc.get("from_email") or doc.get("sender_email") or ""
    from_name = doc.get("from_name") or doc.get("sender_name") or (
        from_email.split("@")[0] if from_email else "Unknown"
    )
    body = doc.get("body") or doc.get("html_body") or doc.get("text_body") or ""
    preview = doc.get("preview") or (body[:160] + "…" if len(body) > 160 else body)
    direction = doc.get("direction") or doc.get("folder")
    if doc.get("folder") == "archive" or doc.get("archived"):
        folder = "archive"
    elif direction in ("outbound", "sent"):
        folder = "sent"
    else:
        folder = "inbox"
    status = (doc.get("status") or "").lower()
    read = status not in ("unread", "pending", "queued") and doc.get("read", True)

    return {
        **serialize_doc(doc),
        "from": {
            "name": from_name,
            "email": from_email,
            "avatar": "".join(part[0] for part in from_name.split()[:2]).upper()[:2],
        },
        "subject": doc.get("subject") or "(No subject)",
        "preview": preview,
        "body": body,
        "date": date_str,
        "time": time_str,
        "read": read,
        "starred": bool(doc.get("starred", False)),
        "folder": folder,
        "classification": doc.get("classification"),
        "labels": doc.get("labels") or [],
        "lead_id": doc.get("lead_id"),
    }


@router.get("/inbox")
async def list_inbox(
    page: int = 1,
    limit: int = 100,
    current_user: dict = Depends(require_permissions(["campaigns:read"])),
):
    """Inbox threads/messages for the org (L16)."""
    await MongoDB.connect()
    org_id = current_user.get("organization_id")
    coll = MongoDB.get_collection("email_messages")
    cursor = (
        coll.find({"organization_id": org_id})
        .sort("created_at", -1)
        .skip((page - 1) * limit)
        .limit(limit)
    )
    results = []
    async for doc in cursor:
        results.append(_map_inbox_item(doc))
    return results


@router.get("", response_model=List[EmailResponse])
async def list_emails(
    campaign_id: Optional[str] = Query(None),
    lead_id: Optional[str] = Query(None),
    page: int = 1,
    limit: int = 50,
    current_user: dict = Depends(require_permissions(["campaigns:read"])),
):
    await MongoDB.connect()
    org_id = current_user.get("organization_id")
    coll = MongoDB.get_collection("email_messages")
    filter_query = {"organization_id": org_id}
    if campaign_id:
        filter_query["campaign_id"] = campaign_id
    if lead_id:
        filter_query["lead_id"] = lead_id
    cursor = coll.find(filter_query).sort("created_at", -1).skip((page - 1) * limit).limit(limit)
    results = []
    async for doc in cursor:
        results.append(serialize_doc(doc))
    return results


@router.get("/thread/{lead_id}", response_model=List[EmailResponse])
async def get_email_thread(
    lead_id: str,
    current_user: dict = Depends(require_permissions(["campaigns:read"])),
):
    await MongoDB.connect()
    org_id = current_user.get("organization_id")
    coll = MongoDB.get_collection("email_messages")
    cursor = coll.find({"organization_id": org_id, "lead_id": lead_id}).sort("created_at", 1)
    results = []
    async for doc in cursor:
        results.append(serialize_doc(doc))
    return results


@router.post("/send")
async def send_inbox_email(
    data: dict,
    current_user: dict = Depends(require_permissions(["campaigns:update"])),
):
    """Send or reply/forward an email from Inbox (graceful SMTP or local queued record)."""
    await MongoDB.connect()
    to_email = str(data.get("to") or data.get("to_email") or "").strip()
    subject = str(data.get("subject") or "").strip()
    body = str(data.get("body") or data.get("text") or "").strip()
    if not to_email or "@" not in to_email:
        raise HTTPException(status_code=422, detail="Valid recipient email is required")
    if not subject:
        raise HTTPException(status_code=422, detail="Email subject is required")
    if not body:
        raise HTTPException(status_code=422, detail="Email body is required")

    org_id = current_user.get("organization_id")
    from_email = current_user.get("email") or "noreply@outflo.com"
    from_name = current_user.get("full_name") or "Outflo Workspace"

    from app.services.email.compliance import is_suppressed

    if await is_suppressed(to_email, org_id):
        now = datetime.utcnow()
        msg_doc = {
            "organization_id": org_id,
            "direction": "outbound",
            "folder": "sent",
            "from_email": from_email,
            "from_name": from_name,
            "to_email": to_email,
            "subject": subject,
            "body": body,
            "lead_id": data.get("lead_id"),
            "in_reply_to": data.get("in_reply_to"),
            "mode": data.get("mode") or "compose",
            "status": "suppressed",
            "delivery_note": "recipient_suppressed",
            "read": True,
            "starred": False,
            "created_at": now,
            "updated_at": now,
        }
        res = await MongoDB.get_collection("email_messages").insert_one(msg_doc)
        created = await MongoDB.get_collection("email_messages").find_one({"_id": res.inserted_id})
        return {
            "success": False,
            "status": "suppressed",
            "suppressed": True,
            "message": "Recipient has unsubscribed or previously bounced; email was not sent.",
            "delivery": {"success": False, "error": "recipient_suppressed"},
            "email": _map_inbox_item(created) if created else None,
        }

    from app.email_engine.services.email_delivery import EmailDeliveryService

    html_body = "".join(f"<p>{line}</p>" for line in body.splitlines() if line.strip()) or f"<p>{body}</p>"
    delivery = await EmailDeliveryService.send_email(
        to_email=to_email,
        subject=subject,
        html_content=html_body,
        text_content=body,
        from_email=from_email,
        from_name=from_name,
        organization_id=org_id,
    )

    now = datetime.utcnow()
    err_str = str(delivery.get("error") or "").lower()
    if delivery.get("success"):
        status_val = "sent"
    elif "no smtp" in err_str:
        status_val = "queued_no_smtp"
    else:
        status_val = "queued_offline"

    msg_doc = {
        "organization_id": org_id,
        "direction": "outbound",
        "folder": "sent",
        "from_email": from_email,
        "from_name": from_name,
        "to_email": to_email,
        "subject": subject,
        "body": body,
        "lead_id": data.get("lead_id"),
        "in_reply_to": data.get("in_reply_to"),
        "mode": data.get("mode") or "compose",
        "status": status_val,
        "delivery_note": delivery.get("error") if not delivery.get("success") else "delivered_via_smtp",
        "read": True,
        "starred": False,
        "created_at": now,
        "updated_at": now,
    }
    res = await MongoDB.get_collection("email_messages").insert_one(msg_doc)
    await MongoDB.get_collection("sent_emails").insert_one(dict(msg_doc))
    created = await MongoDB.get_collection("email_messages").find_one({"_id": res.inserted_id})
    return {
        "success": True,
        "status": status_val,
        "delivery": delivery,
        "email": _map_inbox_item(created) if created else None,
    }


@router.get("/{email_id}", response_model=EmailResponse)
async def get_email(
    email_id: str,
    current_user: dict = Depends(require_permissions(["campaigns:read"])),
):
    await MongoDB.connect()
    org_id = current_user.get("organization_id")
    coll = MongoDB.get_collection("email_messages")
    oid = parse_object_id(email_id, "Email")
    doc = await coll.find_one({"_id": oid, "organization_id": org_id})
    if not doc:
        raise HTTPException(status_code=404, detail="Email not found")
    return serialize_doc(doc)


@router.post("/{email_id}/track")
async def track_email(
    email_id: str,
    current_user: dict = Depends(require_permissions(["campaigns:read"])),
):
    await MongoDB.connect()
    org_id = current_user.get("organization_id")
    coll = MongoDB.get_collection("email_messages")
    oid = parse_object_id(email_id, "Email")
    result = await coll.update_one(
        {"_id": oid, "organization_id": org_id},
        {"$set": {"opened_at": datetime.utcnow(), "status": "opened"}},
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Email not found")
    return {"success": True}


@router.patch("/{email_id}")
async def update_inbox_email(
    email_id: str,
    data: dict,
    current_user: dict = Depends(require_permissions(["campaigns:read"])),
):
    """Update inbox metadata (read, starred, folder, archived)."""
    await MongoDB.connect()
    org_id = current_user.get("organization_id")
    coll = MongoDB.get_collection("email_messages")
    oid = parse_object_id(email_id, "Email")
    allowed = {k: v for k, v in data.items() if k in ("read", "starred", "folder", "archived")}
    if "archived" in allowed and "folder" not in allowed:
        allowed["folder"] = "archive" if allowed["archived"] else "inbox"
    if not allowed:
        raise HTTPException(status_code=400, detail="No valid fields to update")
    allowed["updated_at"] = datetime.utcnow()
    result = await coll.update_one({"_id": oid, "organization_id": org_id}, {"$set": allowed})
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Email not found")
    doc = await coll.find_one({"_id": oid, "organization_id": org_id})
    return _map_inbox_item(doc) if doc else {"success": True}


@router.delete("/{email_id}")
async def delete_inbox_email(
    email_id: str,
    current_user: dict = Depends(require_permissions(["campaigns:update"])),
):
    """Delete an inbox/sent email message."""
    await MongoDB.connect()
    org_id = current_user.get("organization_id")
    coll = MongoDB.get_collection("email_messages")
    oid = parse_object_id(email_id, "Email")
    result = await coll.delete_one({"_id": oid, "organization_id": org_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Email not found")
    return {"success": True}
