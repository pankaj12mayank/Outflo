"""
Layer 15 — Lead enrich/delete routes and enrich field defaults.
"""

import inspect

from fastapi.testclient import TestClient

from app.api.v1.endpoints import leads as leads_mod
from app.main import app

client = TestClient(app)


def test_lead_enrich_route_registered():
    paths = list((app.openapi().get("paths") or {}).keys())
    assert any("/leads/{lead_id}/enrich" in p or p.endswith("/enrich") for p in paths)


def test_lead_delete_route_registered():
    paths = list((app.openapi().get("paths") or {}).keys())
    assert any("{lead_id}" in p and "leads" in p for p in paths)


def test_enrich_endpoint_passes_default_fields():
    source = inspect.getsource(leads_mod.enrich_lead)
    assert "_DEFAULT_ENRICH_FIELDS" in source


def test_bulk_enrich_passes_default_fields():
    source = inspect.getsource(leads_mod.bulk_enrich_leads)
    assert "_DEFAULT_ENRICH_FIELDS" in source


def test_leads_create_unauthenticated_rejected():
    response = client.post("/api/v1/leads/", json={"email": "a@b.com"})
    assert response.status_code in (401, 403)


def test_lead_recalculate_scores_route_and_custom_weights():
    from app.services.automation_service import compute_lead_score

    paths = list((app.openapi().get("paths") or {}).keys())
    assert any("/leads/recalculate-scores" in p for p in paths)
    high = compute_lead_score(
        {"email": "ceo@acme.io", "phone": "+1234", "website": "acme.io"},
        {"weight_email": 40, "weight_phone": 20, "weight_website": 20},
    )
    assert high == 100
    low = compute_lead_score({"email": "a@b.io"}, {"weight_email": 10})
    assert low == 30
