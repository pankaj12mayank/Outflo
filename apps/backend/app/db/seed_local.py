"""
Outflo - Zero-Touch Local Bootstrap Seeder.

Runs once on startup when LocalDB is active (or DB has zero users) so
developers and Windows desktop (.exe) users can sign in immediately without
manual CLI initialization scripts.
"""

from datetime import datetime
import logging
import os
from app.core.security import get_password_hash
from app.core.config import settings
from app.db.mongodb import MongoDB

logger = logging.getLogger(__name__)


async def _ensure_free_ai_provider(org_id: str | None) -> None:
    from app.services.ai.providers import FREE_BUILTIN_MODELS

    coll = MongoDB.get_collection("ai_providers")
    now_iso = datetime.utcnow().isoformat()

    if await coll.count_documents({"organization_id": None}) == 0:
        await coll.insert_one({
            "organization_id": None,
            "name": "Outflo Free AI (Keyless)",
            "provider_type": "free",
            "base_url": "https://text.pollinations.ai",
            "api_key": None,
            "is_active": True,
            "is_default": True,
            "models": list(FREE_BUILTIN_MODELS),
            "selected_model": "outflo-free-v1",
            "created_at": now_iso,
            "updated_at": now_iso,
        })

    if org_id and await coll.count_documents({"organization_id": org_id}) == 0:
        await coll.insert_one({
            "organization_id": org_id,
            "name": "Outflo Free AI (Keyless)",
            "provider_type": "free",
            "base_url": "https://text.pollinations.ai",
            "api_key": None,
            "is_active": True,
            "is_default": True,
            "models": list(FREE_BUILTIN_MODELS),
            "selected_model": "outflo-free-v1",
            "created_at": now_iso,
            "updated_at": now_iso,
        })


async def seed_initial_local_data() -> None:
    if not getattr(settings, "auto_seed_demo", False):
        return
    # Never seed demo accounts with known passwords into a production deployment
    # unless the operator explicitly opts in (the Windows desktop launcher does).
    if settings.app_env == "production" and os.environ.get("AUTO_SEED_DEMO", "").lower() != "true":
        logger.info("Demo seeding skipped in production (set AUTO_SEED_DEMO=true to opt in)")
        return

    users_coll = MongoDB.get_collection("users")
    orgs_coll = MongoDB.get_collection("organizations")
    now = datetime.utcnow()

    # Backfill earlier local seeds that lacked `is_active` or `password_hash`
    await orgs_coll.update_many(
        {"slug": "ssp-demo-org", "is_active": {"$exists": False}},
        {"$set": {"is_active": True}},
    )
    existing_admin = await users_coll.find_one({"email": "orgadmin@test.com"})
    if existing_admin:
        if not existing_admin.get("password_hash") and existing_admin.get("hashed_password"):
            await users_coll.update_one(
                {"_id": existing_admin["_id"]},
                {"$set": {
                    "password_hash": existing_admin["hashed_password"],
                    "first_name": existing_admin.get("first_name", "Alex"),
                    "last_name": existing_admin.get("last_name", "Morgan"),
                    "is_verified": True,
                }},
            )
        await _ensure_free_ai_provider(
            str(existing_admin["organization_id"]) if existing_admin.get("organization_id") else None
        )
        return

    existing_org = await orgs_coll.find_one({"slug": "ssp-demo-org"})
    if existing_org:
        org_id = str(existing_org["_id"])
        if not existing_org.get("is_active"):
            await orgs_coll.update_one({"_id": existing_org["_id"]}, {"$set": {"is_active": True}})
    else:
        org_res = await orgs_coll.insert_one({
            "name": "SSP Growth Labs",
            "slug": "ssp-demo-org",
            "website": "https://outflo.ssp.dev",
            "industry": "SaaS & Technology",
            "company_size": "11-50",
            "plan": "professional",
            "status": "active",
            "is_active": True,
            "created_at": now,
            "updated_at": now,
        })
        org_id = str(org_res.inserted_id)

    org_admin_hash = await get_password_hash("Test@1234")
    team_hash = await get_password_hash("Test@1234")

    await users_coll.insert_many([
        {
            "email": "orgadmin@test.com",
            "first_name": "Alex",
            "last_name": "Morgan",
            "full_name": "Alex Morgan",
            "password_hash": org_admin_hash,
            "role": "organization_admin",
            "organization_id": org_id,
            "is_active": True,
            "is_verified": True,
            "is_email_verified": True,
            "created_at": now,
            "updated_at": now,
        },
        {
            "email": "teammember@test.com",
            "first_name": "Jordan",
            "last_name": "Lee",
            "full_name": "Jordan Lee",
            "password_hash": team_hash,
            "role": "team_member",
            "organization_id": org_id,
            "is_active": True,
            "is_verified": True,
            "is_email_verified": True,
            "created_at": now,
            "updated_at": now,
        },
    ])

    plans_coll = MongoDB.get_collection("plans")
    if await plans_coll.count_documents({}) == 0:
        await plans_coll.insert_many([
            {
                "name": "Starter",
                "slug": "starter",
                "monthly_price": 49.0,
                "yearly_price": 490.0,
                "features": ["5,000 emails/month", "1,000 lead enrichments", "5 active campaigns", "AI Studio"],
                "is_active": True,
                "sort_order": 1,
                "created_at": now,
            },
            {
                "name": "Professional",
                "slug": "professional",
                "monthly_price": 149.0,
                "yearly_price": 1490.0,
                "features": ["25,000 emails/month", "10,000 enrichments", "Unlimited campaigns", "Autopilot Sequences"],
                "popular": True,
                "is_active": True,
                "sort_order": 2,
                "created_at": now,
            },
            {
                "name": "Enterprise",
                "slug": "enterprise",
                "monthly_price": 499.0,
                "yearly_price": 4990.0,
                "features": ["Unlimited emails", "Unlimited enrichments", "Custom AI Gateways", "Dedicated SLA"],
                "is_active": True,
                "sort_order": 3,
                "created_at": now,
            },
        ])

    await _ensure_free_ai_provider(org_id)

    logger.info("Seeded initial demo organization, users, plans, and keyless Free AI provider for zero-touch startup")
