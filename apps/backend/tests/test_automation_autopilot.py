"""
End-to-end tests for Zero-Touch Automation & Autopilot Pipeline.
"""

import pytest
from fastapi.testclient import TestClient

from app.core.security import create_access_token
from app.main import app
from app.services.automation_service import auto_ingest_scrape_results


def _org_admin_headers(org_id: str = "autopilot-test-org"):
    token = create_access_token(
        {
            "sub": "user-auto-1",
            "email": "orgadmin@test.com",
            "organization_id": org_id,
            "role": "organization_admin",
        }
    )
    return {"Authorization": f"Bearer {token}"}


@pytest.mark.asyncio
async def test_auto_ingest_deduplicates_and_scores():
    from app.db.mongodb import MongoDB

    await MongoDB.connect()
    org_id = "auto-ingest-org-1"
    await MongoDB.get_collection("leads").delete_many({"organization_id": org_id})

    job = {"organization_id": org_id, "job_type": "website_crawl"}
    results = [
        {"email": "ceo@acme.io", "business_name": "Acme IO", "website": "https://acme.io", "phone": "+1 415 555 0100"},
        {"email": "ceo@acme.io", "business_name": "Acme IO Duplicate", "website": "https://acme.io"},
    ]
    summary = await auto_ingest_scrape_results(job, results, auto_enrich=False)
    assert summary["ingested"] == 1
    assert summary["skipped_duplicates"] == 1


def test_autopilot_launch_overview_and_toggle():
    with TestClient(app) as client:
        headers = _org_admin_headers()
        res = client.post(
            "/api/v1/automation/autopilot",
            headers=headers,
            json={
                "name": "QA Autopilot Run",
                "goal": "Book enterprise demos",
                "source_type": "existing_leads",
                "auto_enrich": True,
                "auto_personalize": True,
                "auto_launch": True,
            },
        )
        assert res.status_code == 200, res.text
        run = res.json()
        assert run["name"] == "QA Autopilot Run"
        assert run["automation_ratio_pct"] >= 90
        run_id = run["id"]

        ov = client.get("/api/v1/automation/overview", headers=headers)
        assert ov.status_code == 200
        assert ov.json()["total_runs"] >= 1

        tog = client.post(f"/api/v1/automation/runs/{run_id}/toggle", headers=headers)
        assert tog.status_code == 200
        assert tog.json()["status"] == "paused"
