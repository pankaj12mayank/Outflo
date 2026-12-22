"""
Outflo - Background Scheduler & Automation Worker (APScheduler + MongoDB/LocalDB).
"""

import logging
from datetime import datetime, timedelta
from bson import ObjectId

from apscheduler.schedulers.asyncio import AsyncIOScheduler
from apscheduler.triggers.interval import IntervalTrigger

from app.db.mongodb import MongoDB
from app.services.scraping.runner import requeue_stale_jobs, run_pending_scraping_jobs
from app.services.task_service import TaskService

logger = logging.getLogger(__name__)


class PollingService:
    def __init__(self):
        self.scheduler = AsyncIOScheduler()
        self._running = False

    async def start(self):
        try:
            await requeue_stale_jobs()
        except Exception as e:
            logger.warning(f"Error requeueing stale scraping jobs: {e}")

        self.scheduler.add_job(
            self.check_pending_tasks,
            trigger=IntervalTrigger(seconds=5),
            id="check_pending_tasks",
            replace_existing=True,
            max_instances=1,
        )
        self.scheduler.add_job(
            self.check_scraping_jobs,
            trigger=IntervalTrigger(seconds=5),
            id="check_scraping_jobs",
            replace_existing=True,
            max_instances=1,
        )
        self.scheduler.add_job(
            self.check_campaign_schedules,
            trigger=IntervalTrigger(seconds=30),
            id="check_campaign_schedules",
            replace_existing=True,
            max_instances=1,
        )
        self.scheduler.add_job(
            self.check_email_statuses,
            trigger=IntervalTrigger(minutes=2),
            id="check_email_statuses",
            replace_existing=True,
            max_instances=1,
        )
        self.scheduler.add_job(
            self.retry_queued_emails,
            trigger=IntervalTrigger(minutes=2),
            id="retry_queued_emails",
            replace_existing=True,
            max_instances=1,
        )
        self.scheduler.start()
        self._running = True

    async def stop(self):
        if self._running:
            self.scheduler.shutdown(wait=False)
        self._running = False

    def get_active_count(self) -> int:
        return len(self.scheduler.get_jobs()) if self._running else 0

    async def check_pending_tasks(self):
        try:
            task_service = TaskService()
            tasks = await task_service.get_pending_tasks(10)
            for task in tasks:
                await self.process_task(task, task_service)
        except Exception as e:
            logger.warning(f"Error checking pending tasks: {e}")

    async def check_scraping_jobs(self):
        """Claim and run pending scraping jobs (single execution path)."""
        try:
            await run_pending_scraping_jobs(limit=1)
        except Exception as e:
            logger.warning(f"Error running scraping jobs: {e}")

    async def process_task(self, task: dict, task_service: TaskService):
        task_id = task.get("id")
        if not task_id:
            return
        try:
            claimed = await task_service.mark_task_started(task_id)
            if not claimed:
                # Another worker claimed this task first; do not double-send.
                return
            task_type = task.get("task_name") or task.get("task_type")
            if task_type == "send_email":
                await self._process_send_email(task)
            elif task_type == "personalize_content":
                await self._process_personalize_content(task)
            elif task_type == "enrich_lead":
                await self._process_enrich_lead(task)
            elif task_type == "scrape_data":
                await run_pending_scraping_jobs(limit=1)
            await task_service.mark_task_completed(task_id, {"status": "completed"})
        except Exception as e:
            await task_service.mark_task_failed(task_id, str(e))

    async def _process_send_email(self, task: dict):
        from app.services.automation_service import dispatch_email_or_record, personalize_lead_real

        payload = task.get("payload") or {}
        campaign_id = payload.get("campaign_id")
        lead_id = payload.get("lead_id")
        task_org_id = str(task.get("organization_id") or "")
        if not lead_id or not task_org_id:
            return

        leads_coll = MongoDB.get_collection("leads")
        try:
            lead = await leads_coll.find_one({"_id": ObjectId(str(lead_id))})
        except Exception:
            lead = None
        if not lead or not lead.get("email"):
            return

        lead_org_id = str(lead.get("organization_id") or "")
        if lead_org_id != task_org_id:
            logger.warning(
                f"Skipping email task {task.get('id')}: lead {lead_id} does not belong to organization {task_org_id}"
            )
            return

        campaign = None
        if campaign_id:
            try:
                campaign = await MongoDB.get_collection("campaigns").find_one({"_id": ObjectId(str(campaign_id))})
            except Exception:
                campaign = None
            if not campaign or str(campaign.get("organization_id") or "") != task_org_id:
                logger.warning(
                    f"Skipping email task {task.get('id')}: campaign {campaign_id} does not belong to organization {task_org_id}"
                )
                return

        # The verified lead organization is authoritative; payload.organization_id is never trusted.
        org_id = lead_org_id

        cl_coll = MongoDB.get_collection("campaign_leads")
        cl = await cl_coll.find_one({"campaign_id": str(campaign_id), "lead_id": str(lead_id)}) if campaign_id else None
        personalized = (cl or {}).get("ai_personalized_content")
        if not isinstance(personalized, dict):
            personalized = await personalize_lead_real(lead, campaign, org_id)

        subject = payload.get("subject") or personalized.get("subject") or f"Quick question for {lead.get('company') or 'you'}"
        body = payload.get("body") or personalized.get("body") or personalized.get("opener") or "Hello!"

        result = await dispatch_email_or_record(
            org_id=org_id,
            to_email=lead["email"],
            subject=subject,
            body=body,
            campaign_id=str(campaign_id) if campaign_id else None,
            lead_id=str(lead_id),
            sequence_id=payload.get("sequence_id"),
            step_index=int(payload.get("step_index") or 0),
        )

        if campaign_id:
            await cl_coll.update_one(
                {"campaign_id": str(campaign_id), "lead_id": str(lead_id)},
                {"$set": {
                    "status": "completed" if result["status"] == "sent" else result["status"],
                    "last_dispatched_at": datetime.utcnow(),
                    "updated_at": datetime.utcnow(),
                }},
                upsert=True,
            )

    async def _process_personalize_content(self, task: dict):
        from app.services.automation_service import personalize_lead_real

        payload = task.get("payload") or {}
        campaign_lead_id = payload.get("campaign_lead_id")
        campaign_id = payload.get("campaign_id")
        lead_id = payload.get("lead_id")
        task_org_id = str(task.get("organization_id") or "")
        if not task_org_id:
            return

        cl_coll = MongoDB.get_collection("campaign_leads")
        leads_coll = MongoDB.get_collection("leads")

        if campaign_lead_id and not lead_id:
            try:
                cl_doc = await cl_coll.find_one({"_id": ObjectId(str(campaign_lead_id))})
                if cl_doc:
                    cl_org_id = str(cl_doc.get("organization_id") or "")
                    if cl_org_id and cl_org_id != task_org_id:
                        logger.warning(
                            f"Skipping personalize task {task.get('id')}: campaign lead {campaign_lead_id} does not belong to organization {task_org_id}"
                        )
                        return
                    lead_id = cl_doc.get("lead_id")
                    campaign_id = campaign_id or cl_doc.get("campaign_id")
            except Exception:
                pass

        if not lead_id:
            return

        try:
            lead = await leads_coll.find_one({"_id": ObjectId(str(lead_id))})
        except Exception:
            lead = None
        if not lead:
            return

        lead_org_id = str(lead.get("organization_id") or "")
        if lead_org_id != task_org_id:
            logger.warning(
                f"Skipping personalize task {task.get('id')}: lead {lead_id} does not belong to organization {task_org_id}"
            )
            return

        campaign = None
        if campaign_id:
            try:
                campaign = await MongoDB.get_collection("campaigns").find_one({"_id": ObjectId(str(campaign_id))})
            except Exception:
                campaign = None
            if not campaign or str(campaign.get("organization_id") or "") != task_org_id:
                logger.warning(
                    f"Skipping personalize task {task.get('id')}: campaign {campaign_id} does not belong to organization {task_org_id}"
                )
                return

        # The verified lead organization is authoritative; payload.organization_id is never trusted.
        org_id = lead_org_id

        content = await personalize_lead_real(lead, campaign, org_id)
        await leads_coll.update_one(
            {"_id": lead["_id"]},
            {"$set": {"ai_personalized_content": content, "updated_at": datetime.utcnow()}},
        )

        filter_q = {"_id": ObjectId(campaign_lead_id)} if campaign_lead_id else {
            "campaign_id": str(campaign_id or ""),
            "lead_id": str(lead_id),
        }
        await cl_coll.update_one(
            filter_q,
            {"$set": {"ai_personalized_content": content, "updated_at": datetime.utcnow()}},
            upsert=bool(campaign_id),
        )

    async def _process_enrich_lead(self, task: dict):
        from app.services.automation_service import enrich_lead_real

        payload = task.get("payload") or {}
        lead_id = payload.get("lead_id")
        task_org_id = str(task.get("organization_id") or "")
        if not lead_id or not task_org_id:
            return

        leads_coll = MongoDB.get_collection("leads")
        try:
            lead = await leads_coll.find_one({"_id": ObjectId(str(lead_id))})
        except Exception:
            lead = None
        if not lead or str(lead.get("organization_id") or "") != task_org_id:
            logger.warning(
                f"Skipping enrich task {task.get('id')}: lead {lead_id} does not belong to organization {task_org_id}"
            )
            return

        # The verified lead organization is authoritative; payload.organization_id is never trusted.
        await enrich_lead_real(str(lead_id), task_org_id)

    async def check_campaign_schedules(self):
        try:
            now = datetime.utcnow()
            # 1. Process Mongo-persisted due sequence enrollments
            enroll_coll = MongoDB.get_collection("sequence_enrollments")
            due_cursor = enroll_coll.find({"status": "active", "next_send_at": {"$lte": now}}).limit(20)
            due_enrollments = await due_cursor.to_list(length=20)
            for enr in due_enrollments:
                await self._advance_sequence_enrollment(enr)

            # 2. Process scheduled campaigns
            coll = MongoDB.get_collection("campaigns")
            cursor = coll.find({"status": "active", "next_run_at": {"$lte": now}})
            campaigns = await cursor.to_list(length=50)
            for campaign in campaigns:
                await self.process_campaign(campaign)
        except Exception as e:
            logger.warning(f"Error checking campaign schedules: {e}")

    async def _advance_sequence_enrollment(self, enrollment: dict):
        from app.services.automation_service import dispatch_email_or_record, personalize_lead_real

        enroll_coll = MongoDB.get_collection("sequence_enrollments")
        seq_id = enrollment.get("sequence_id")
        lead_id = enrollment.get("lead_id")
        org_id = enrollment.get("organization_id") or ""
        step_idx = int(enrollment.get("current_step") or 0)

        try:
            seq = await MongoDB.get_collection("campaign_sequences").find_one({"_id": ObjectId(str(seq_id))})
        except Exception:
            seq = None

        steps = (seq or {}).get("steps") or []
        if step_idx >= len(steps):
            await enroll_coll.update_one(
                {"_id": enrollment["_id"]},
                {"$set": {"status": "completed", "completed_at": datetime.utcnow(), "updated_at": datetime.utcnow()}},
            )
            return

        step = steps[step_idx]
        step_type = step.get("type", "email")
        now = datetime.utcnow()

        if step_type == "delay":
            days = int((step.get("config") or {}).get("days") or step.get("delay_days") or 1)
            await enroll_coll.update_one(
                {"_id": enrollment["_id"]},
                {"$set": {"current_step": step_idx + 1, "next_send_at": now + timedelta(days=days), "updated_at": now}},
            )
            return

        if step_type == "email":
            try:
                lead = await MongoDB.get_collection("leads").find_one({"_id": ObjectId(str(lead_id))})
            except Exception:
                lead = None
            if lead and lead.get("email"):
                copy_data = lead.get("ai_personalized_content") or await personalize_lead_real(lead, None, org_id)
                subj = (step.get("config") or {}).get("subject") or step.get("subject") or copy_data["subject"]
                subj = subj.replace("{{company}}", lead.get("company") or "your team").replace("{{first_name}}", lead.get("first_name") or "there")
                await dispatch_email_or_record(
                    org_id=org_id,
                    to_email=lead["email"],
                    subject=subj,
                    body=copy_data["body"],
                    campaign_id=enrollment.get("campaign_id"),
                    lead_id=str(lead_id),
                    sequence_id=str(seq_id),
                    step_index=step_idx,
                )
            next_idx = step_idx + 1
            done = next_idx >= len(steps)
            await enroll_coll.update_one(
                {"_id": enrollment["_id"]},
                {"$set": {
                    "current_step": next_idx,
                    "status": "completed" if done else "active",
                    "completed_at": now if done else None,
                    "next_send_at": now + timedelta(hours=1),
                    "updated_at": now,
                }},
            )
            return

        await enroll_coll.update_one(
            {"_id": enrollment["_id"]},
            {"$set": {"current_step": step_idx + 1, "next_send_at": now, "updated_at": now}},
        )

    async def process_campaign(self, campaign: dict):
        coll = MongoDB.get_collection("campaigns")
        campaign_id = campaign.get("_id")
        seq_coll = MongoDB.get_collection("campaign_sequences")
        sequences = await seq_coll.find({"campaign_id": str(campaign_id)}).to_list(length=10)
        next_run = datetime.utcnow() + timedelta(minutes=15)
        if sequences:
            steps = sequences[0].get("steps") or []
            if steps:
                delay_days = int(steps[0].get("delay_days") or 0)
                if delay_days > 0:
                    next_run = datetime.utcnow() + timedelta(days=delay_days)
        await coll.update_one(
            {"_id": campaign_id},
            {"$set": {"last_run_at": datetime.utcnow(), "next_run_at": next_run, "updated_at": datetime.utcnow()}},
        )

    async def check_email_statuses(self):
        """Auto-pause active sequence enrollments for leads that bounced or replied."""
        try:
            bounces = await MongoDB.get_collection("bounced_emails").find({}).to_list(length=200)
            bounced_emails = {b.get("email") for b in bounces if b.get("email")}
            if bounced_emails:
                leads = await MongoDB.get_collection("leads").find({"email": {"$in": list(bounced_emails)}}).to_list(length=200)
                lead_ids = [str(l["_id"]) for l in leads]
                if lead_ids:
                    await MongoDB.get_collection("sequence_enrollments").update_many(
                        {"lead_id": {"$in": lead_ids}, "status": "active"},
                        {"$set": {"status": "paused_bounce", "updated_at": datetime.utcnow()}},
                    )
        except Exception as e:
            logger.warning(f"Error checking email statuses: {e}")

    async def retry_queued_emails(self):
        """Deliver emails that were queued while SMTP was missing/offline.

        Claims each message atomically so two workers can never send it twice.
        """
        from pymongo import ReturnDocument
        from app.email_engine.services.email_delivery import EmailDeliveryService

        coll = MongoDB.get_collection("email_messages")

        # Recover messages stuck in "sending" after a crash.
        stale_cutoff = datetime.utcnow() - timedelta(minutes=15)
        await coll.update_many(
            {"status": "sending", "updated_at": {"$lt": stale_cutoff}},
            {"$set": {"status": "queued_offline", "updated_at": datetime.utcnow()}},
        )

        for _ in range(10):
            try:
                doc = await coll.find_one_and_update(
                    {
                        "status": {"$in": ["queued_no_smtp", "queued_offline"]},
                        "$and": [
                            {"$or": [
                                {"retry_count": {"$exists": False}},
                                {"retry_count": {"$lt": 5}},
                            ]},
                            {"$or": [
                                {"next_retry_at": {"$exists": False}},
                                {"next_retry_at": {"$lte": datetime.utcnow()}},
                            ]},
                        ],
                    },
                    {"$set": {"status": "sending", "updated_at": datetime.utcnow()}},
                    sort=[("created_at", 1)],
                    return_document=ReturnDocument.AFTER,
                )
            except Exception as e:
                logger.warning(f"Queued email retry claim failed: {e}")
                return
            if not doc:
                return

            try:
                delivery = await EmailDeliveryService.send_email(
                    to_email=doc.get("to_email"),
                    subject=doc.get("subject") or "(no subject)",
                    html_content=doc.get("body") or "",
                    text_content=doc.get("body") or "",
                    from_email=doc.get("from_email") or "noreply@outflo.com",
                    from_name=doc.get("from_name") or "Outflo",
                    organization_id=doc.get("organization_id"),
                )
            except Exception as e:
                delivery = {"success": False, "error": str(e)}

            if delivery.get("success"):
                await coll.update_one(
                    {"_id": doc["_id"]},
                    {"$set": {
                        "status": "sent",
                        "sent_at": datetime.utcnow(),
                        "delivery_note": "delivered_via_retry",
                        "updated_at": datetime.utcnow(),
                    }},
                )
            else:
                err = str(delivery.get("error") or "").lower()
                next_status = "queued_no_smtp" if "no smtp" in err else "queued_offline"
                await coll.update_one(
                    {"_id": doc["_id"]},
                    {
                        "$inc": {"retry_count": 1},
                        "$set": {
                            "status": next_status,
                            "next_retry_at": datetime.utcnow() + timedelta(minutes=5),
                            "delivery_note": (str(delivery.get("error")) or "delivery failed")[:300],
                            "updated_at": datetime.utcnow(),
                        },
                    },
                )


polling_service = PollingService()
