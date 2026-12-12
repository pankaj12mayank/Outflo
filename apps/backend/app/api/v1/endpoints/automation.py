"""
Automation & Zero-Touch Autopilot API Endpoints.
"""

from datetime import datetime
from typing import Any, Dict, List, Optional
from bson import ObjectId
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from app.db.mongodb import MongoDB, serialize_doc
from app.middleware.rbac import require_permissions
from app.services.automation_service import run_autopilot_pipeline

router = APIRouter(prefix="/automation", tags=["Automation"])


class AutopilotLaunchRequest(BaseModel):
    name: Optional[str] = None
    goal: Optional[str] = "Book 15-minute discovery calls with qualified B2B leads"
    source_type: str = "existing_leads"
    url: Optional[str] = None
    query: Optional[str] = None
    location: Optional[str] = None
    limit: int = 15
    lead_ids: List[str] = []
    auto_enrich: bool = True
    auto_personalize: bool = True
    auto_launch: bool = True
    steps: Optional[List[Dict[str, Any]]] = None


@router.get("/overview")
async def get_automation_overview(
    current_user: dict = Depends(require_permissions(["campaigns:read"])),
):
    await MongoDB.connect()
    org_id = current_user.get("organization_id")
    runs_coll = MongoDB.get_collection("automation_runs")
    leads_coll = MongoDB.get_collection("leads")
    enroll_coll = MongoDB.get_collection("sequence_enrollments")
    tasks_coll = MongoDB.get_collection("background_tasks")

    total_runs = await runs_coll.count_documents({"organization_id": org_id})
    active_runs = await runs_coll.count_documents({"organization_id": org_id, "status": "running"})
    enriched_leads = await leads_coll.count_documents({"organization_id": org_id, "status": "enriched"})
    active_enrollments = await enroll_coll.count_documents({"organization_id": org_id, "status": "active"})
    completed_tasks = await tasks_coll.count_documents({"organization_id": org_id, "status": "completed"})

    runs = await runs_coll.find({"organization_id": org_id}).to_list(length=100)
    total_minutes_saved = round(sum(float(r.get("estimated_minutes_saved") or 0) for r in runs), 1)

    return {
        "total_runs": total_runs,
        "active_runs": active_runs,
        "enriched_leads": enriched_leads,
        "active_enrollments": active_enrollments,
        "completed_tasks": completed_tasks,
        "total_minutes_saved": total_minutes_saved,
        "automation_ratio_pct": 92 if (total_runs > 0 or completed_tasks > 0) else 90,
    }


@router.get("/runs")
async def list_automation_runs(
    limit: int = 25,
    current_user: dict = Depends(require_permissions(["campaigns:read"])),
):
    await MongoDB.connect()
    org_id = current_user.get("organization_id")
    cursor = MongoDB.get_collection("automation_runs").find(
        {"organization_id": org_id}
    ).sort("created_at", -1).limit(max(1, min(limit, 100)))
    return [serialize_doc(doc) async for doc in cursor]


@router.post("/autopilot")
async def launch_autopilot(
    body: AutopilotLaunchRequest,
    current_user: dict = Depends(require_permissions(["campaigns:create"])),
):
    await MongoDB.connect()
    org_id = current_user.get("organization_id")
    user_id = str(current_user.get("sub") or "")
    if not org_id:
        raise HTTPException(status_code=400, detail="Organization context required")
    run = await run_autopilot_pipeline(org_id, user_id, body.model_dump())
    return run


@router.post("/runs/{run_id}/toggle")
async def toggle_autopilot_run(
    run_id: str,
    current_user: dict = Depends(require_permissions(["campaigns:update"])),
):
    await MongoDB.connect()
    org_id = current_user.get("organization_id")
    try:
        oid = ObjectId(run_id)
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid run id")

    coll = MongoDB.get_collection("automation_runs")
    run = await coll.find_one({"_id": oid, "organization_id": org_id})
    if not run:
        raise HTTPException(status_code=404, detail="Automation run not found")

    next_status = "paused" if run.get("status") == "running" else "running"
    await coll.update_one({"_id": oid}, {"$set": {"status": next_status, "updated_at": datetime.utcnow()}})

    if run.get("campaign_id"):
        try:
            await MongoDB.get_collection("campaigns").update_one(
                {"_id": ObjectId(run["campaign_id"])},
                {"$set": {"status": "active" if next_status == "running" else "paused", "updated_at": datetime.utcnow()}},
            )
        except Exception:
            pass
    if run.get("sequence_id"):
        await MongoDB.get_collection("sequence_enrollments").update_many(
            {"sequence_id": run["sequence_id"]},
            {"$set": {"status": "active" if next_status == "running" else "paused", "updated_at": datetime.utcnow()}},
        )

    updated = await coll.find_one({"_id": oid})
    return serialize_doc(updated)
