"""
Leads API Endpoints (MongoDB)
"""

from fastapi import APIRouter, Depends, HTTPException, status, UploadFile, File, Query
from typing import Any, List, Optional
from pydantic import BaseModel, field_validator
from datetime import datetime
import io
import csv

from app.middleware.rbac import require_permissions
from app.db.mongodb import MongoDB, serialize_doc

router = APIRouter(prefix="/leads", tags=["Leads"])

_DEFAULT_ENRICH_FIELDS = ["company_info", "job_title"]


class LeadResponse(BaseModel):
    id: str
    email: str = ""
    first_name: Optional[str] = None
    last_name: Optional[str] = None
    company: Optional[str] = None
    phone: Optional[str] = None
    job_title: Optional[str] = None
    linkedin_url: Optional[str] = None
    location: Optional[str] = None
    country: Optional[str] = None
    industry: Optional[str] = None
    status: Optional[str] = "new"
    source: Optional[str] = None
    score: Optional[int] = 0
    enriched_data: Optional[dict] = None
    created_at: Optional[str] = None
    updated_at: Optional[str] = None

    @field_validator("created_at", "updated_at", mode="before")
    @classmethod
    def _coerce_created_at(cls, v: Any) -> Optional[str]:
        if isinstance(v, datetime):
            return v.isoformat()
        return None if v is None else str(v)


class BulkIdsRequest(BaseModel):
    ids: List[str] = []


class DeduplicateRequest(BaseModel):
    ids: Optional[List[str]] = None


def _lead_service(org_id: str):
    from app.services.lead_service import LeadService
    return LeadService(org_id)


# --- Static paths (must be before /{lead_id}) ---

@router.post("/recalculate-scores")
async def recalculate_lead_scores(
    current_user: dict = Depends(require_permissions(["leads:update"])),
):
    """Recalculate all workspace lead scores using current AI scoring weights."""
    from app.services.automation_service import compute_lead_score

    org_id = current_user.get("organization_id")
    ai_doc = await MongoDB.get_collection("ai_settings").find_one({"organization_id": org_id})
    scoring_rules = (ai_doc or {}).get("scoring") or {}
    leads_coll = MongoDB.get_collection("leads")
    cursor = leads_coll.find({"organization_id": org_id, "deleted_at": None})
    updated = 0
    now = datetime.utcnow().isoformat()
    async for doc in cursor:
        new_score = compute_lead_score(doc, scoring_rules)
        await leads_coll.update_one(
            {"_id": doc["_id"]},
            {"$set": {"score": new_score, "updated_at": now}},
        )
        updated += 1
    return {"updated": updated, "scoring": scoring_rules}


@router.get("/stats")
async def get_lead_stats(
    current_user: dict = Depends(require_permissions(["leads:read"])),
):
    org_id = current_user.get("organization_id")
    return await _lead_service(org_id).get_stats()


@router.get("/export")
async def export_leads(
    format: str = "csv",
    current_user: dict = Depends(require_permissions(["leads:read"])),
):
    from fastapi.responses import StreamingResponse

    org_id = current_user.get("organization_id")
    coll = MongoDB.get_collection("leads")
    cursor = coll.find({"organization_id": org_id, "deleted_at": None}).limit(50000)
    leads = [serialize_doc(doc) async for doc in cursor]

    def _csv_safe(value):
        """Neutralize spreadsheet formula injection (=, +, -, @ prefixes)."""
        if isinstance(value, str) and value[:1] in ("=", "+", "-", "@", "\t", "\r"):
            return "'" + value
        return value

    leads = [{k: _csv_safe(v) for k, v in lead_row.items()} for lead_row in leads]
    if format == "csv":
        output = io.StringIO()
        if leads:
            fieldnames: List[str] = []
            seen_keys = set()
            for lead_row in leads:
                for key in lead_row.keys():
                    if key not in seen_keys:
                        seen_keys.add(key)
                        fieldnames.append(key)
            writer = csv.DictWriter(
                output,
                fieldnames=fieldnames,
                extrasaction="ignore",
                restval="",
            )
            writer.writeheader()
            writer.writerows(leads)
        else:
            writer = csv.writer(output)
            writer.writerow(["email"])
        output.seek(0)
        return StreamingResponse(
            iter([output.getvalue()]),
            media_type="text/csv",
            headers={"Content-Disposition": "attachment; filename=leads.csv"},
        )
    return leads


@router.get("/search", response_model=List[LeadResponse])
async def search_leads(
    q: str = Query(..., min_length=1),
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=500),
    current_user: dict = Depends(require_permissions(["leads:read"])),
):
    org_id = current_user.get("organization_id")
    return await _lead_service(org_id).search_leads(q, skip, limit)


@router.post("/bulk-enrich")
async def bulk_enrich_leads(
    data: BulkIdsRequest,
    current_user: dict = Depends(require_permissions(["leads:enrich"])),
):
    org_id = current_user.get("organization_id")
    lead_service = _lead_service(org_id)
    results = []
    for lid in data.ids:
        result = await lead_service.enrich_lead(lid, _DEFAULT_ENRICH_FIELDS)
        if result:
            results.append(result)
    return {"enriched": len(results), "leads": results}


@router.post("/bulk-delete")
async def bulk_delete_leads(
    data: BulkIdsRequest,
    current_user: dict = Depends(require_permissions(["leads:delete"])),
):
    org_id = current_user.get("organization_id")
    return await _lead_service(org_id).bulk_delete_leads(data.ids)


@router.post("/deduplicate")
async def deduplicate_leads(
    data: DeduplicateRequest,
    current_user: dict = Depends(require_permissions(["leads:update"])),
):
    org_id = current_user.get("organization_id")
    return await _lead_service(org_id).deduplicate_leads(data.ids)


@router.post("/import", status_code=201)
async def import_leads(
    file: UploadFile = File(...),
    current_user: dict = Depends(require_permissions(["leads:create"])),
):
    from app.core.config import settings

    org_id = current_user.get("organization_id")
    raw = await file.read()
    max_bytes = settings.upload_max_size_mb * 1024 * 1024
    if len(raw) > max_bytes:
        raise HTTPException(status_code=413, detail=f"File too large (max {settings.upload_max_size_mb} MB)")
    try:
        content = raw.decode("utf-8-sig")
    except UnicodeDecodeError:
        raise HTTPException(status_code=400, detail="CSV must be UTF-8 encoded")

    reader = csv.DictReader(io.StringIO(content))
    coll = MongoDB.get_collection("leads")
    rows = [row for row in reader if (row.get("email") or "").strip()]
    if len(rows) > 50000:
        raise HTTPException(status_code=400, detail="CSV exceeds the 50,000 row import limit")

    from app.middleware.plan_limiter import enforce_limit

    existing_emails = {
        (doc.get("email") or "").lower()
        async for doc in coll.find(
            {"organization_id": org_id, "email": {"$in": [r["email"].strip() for r in rows]}},
            {"email": 1},
        )
    }
    skipped = 0
    new_rows = []
    for row in rows:
        email = row["email"].strip().lower()
        if email in existing_emails:
            skipped += 1
            continue
        existing_emails.add(email)
        row["email"] = email
        row["organization_id"] = org_id
        row["created_at"] = datetime.utcnow()
        row["updated_at"] = datetime.utcnow()
        row["deleted_at"] = None
        new_rows.append(row)

    # Check the whole batch before inserting so a limit never leaves a partial import.
    await enforce_limit(org_id, "leads_limit", len(new_rows))
    for row in new_rows:
        await coll.insert_one(row)
    return {"imported": len(new_rows), "skipped_duplicates": skipped}


@router.get("", response_model=List[LeadResponse])
async def list_leads(
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=500),
    current_user: dict = Depends(require_permissions(["leads:read"])),
):
    org_id = current_user.get("organization_id")
    return await _lead_service(org_id).get_leads(skip, limit)


@router.post("", response_model=LeadResponse, status_code=status.HTTP_201_CREATED)
async def create_lead(
    lead_in: dict,
    current_user: dict = Depends(require_permissions(["leads:create"])),
):
    email = (lead_in.get("email") or "").strip().lower()
    if not email or "@" not in email:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="A valid lead email is required",
        )
    org_id = current_user.get("organization_id")
    from app.middleware.plan_limiter import enforce_limit

    await enforce_limit(org_id, "leads_limit")
    existing = await MongoDB.get_collection("leads").find_one(
        {"organization_id": org_id, "email": email, "deleted_at": None}
    )
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A lead with this email already exists",
        )
    payload = {**lead_in, "email": email}
    return await _lead_service(org_id).create_lead(payload)


# --- Dynamic /{lead_id} paths ---

@router.get("/{lead_id}", response_model=LeadResponse)
async def get_lead(
    lead_id: str,
    current_user: dict = Depends(require_permissions(["leads:read"])),
):
    org_id = current_user.get("organization_id")
    lead = await _lead_service(org_id).get_lead(lead_id)
    if not lead:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Lead not found")
    return lead


@router.put("/{lead_id}", response_model=LeadResponse)
@router.patch("/{lead_id}", response_model=LeadResponse)
async def update_lead(
    lead_id: str,
    lead_in: dict,
    current_user: dict = Depends(require_permissions(["leads:update"])),
):
    org_id = current_user.get("organization_id")
    lead = await _lead_service(org_id).update_lead(lead_id, lead_in)
    if not lead:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Lead not found")
    return lead


@router.delete("/{lead_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_lead(
    lead_id: str,
    current_user: dict = Depends(require_permissions(["leads:delete"])),
):
    org_id = current_user.get("organization_id")
    result = await _lead_service(org_id).delete_lead(lead_id)
    if not result:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Lead not found")
    return None


@router.post("/{lead_id}/enrich")
async def enrich_lead(
    lead_id: str,
    current_user: dict = Depends(require_permissions(["leads:enrich"])),
):
    org_id = current_user.get("organization_id")
    result = await _lead_service(org_id).enrich_lead(lead_id, _DEFAULT_ENRICH_FIELDS)
    if not result:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Lead not found")
    return result


@router.post("/{lead_id}/verify")
async def verify_lead(
    lead_id: str,
    current_user: dict = Depends(require_permissions(["leads:update"])),
):
    org_id = current_user.get("organization_id")
    result = await _lead_service(org_id).verify_lead_email(lead_id)
    if not result:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Lead not found")
    return result
