import sys
import time
import uuid
import logging
import asyncio
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, Request, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, FileResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles

from .core.config import settings
import os
if settings.debug or settings.app_env == "development":
    if settings.system_owner_email:
        os.environ.setdefault("SYSTEM_OWNER_EMAIL", settings.system_owner_email)
    if settings.system_owner_password:
        os.environ.setdefault("SYSTEM_OWNER_PASSWORD", settings.system_owner_password)
    if settings.system_owner_jwt_secret:
        os.environ.setdefault("SYSTEM_OWNER_JWT_SECRET", settings.system_owner_jwt_secret)
from .core.logging import app_logger
from .core.exceptions import (
    AppException, RequestValidationError,
    app_exception_handler, http_exception_handler,
    validation_exception_handler, generic_exception_handler,
)
from .core.middleware import register_middlewares
from .api.v1 import api_router
from .db.mongodb import MongoDB

logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    startup_start = time.perf_counter()
    app_logger.info("Outflo starting up", version=settings.app_version, env=settings.app_env)

    # Connect to MongoDB
    mongo_start = time.perf_counter()
    try:
        await MongoDB.connect()
        mongo_elapsed = (time.perf_counter() - mongo_start) * 1000
        app_logger.info(f"MongoDB connected in {mongo_elapsed:.1f}ms")
        try:
            from .services.system_owner_auth_service import SystemOwnerAuthService
            owner = await SystemOwnerAuthService.ensure_system_owner()
            if owner:
                app_logger.info("System owner account ready", email=owner.get("email"))
            try:
                from .services.billing_lifecycle_service import BillingLifecycleService
                await BillingLifecycleService.seed_billing_templates()
                app_logger.info("Billing email templates ready")
            except Exception as be:
                app_logger.warning(f"Billing templates seed skipped: {be}")
            try:
                from .services.plan_service import PlanService
                plans = await PlanService.ensure_default_plans()
                app_logger.info(f"Plan catalog ready ({len(plans)} plans)")
            except Exception as pe:
                app_logger.warning(f"Plan catalog seed skipped: {pe}")
        except Exception as e:
            app_logger.warning(f"System owner bootstrap skipped: {e}")

        try:
            from .services.ai.bootstrap import bootstrap_ai_providers
            active_ai = bootstrap_ai_providers()
            app_logger.info(f"AI provider ready: {active_ai}")
        except Exception as e:
            app_logger.warning(f"AI bootstrap skipped: {e}")

        try:
            from app.email_engine.services.template import TemplateService
            await TemplateService.seed_default_templates()
            app_logger.info("Email engine templates ready")
        except Exception as ee:
            app_logger.warning(f"Email engine seed skipped: {ee}")

        try:
            from app.db.seed_local import seed_initial_local_data
            await seed_initial_local_data()
        except Exception as se:
            app_logger.warning(f"Local demo seed skipped: {se}")
    except Exception as e:
        app_logger.warning(f"MongoDB connection skipped: {e}")

    # Lazy-load polling service after startup to speed up initial response
    async def start_polling():
        try:
            from .tasks import polling_service
            await polling_service.start()
            app_logger.info("Polling service started")
        except Exception as e:
            app_logger.warning(f"Polling service not available: {e}")

    # Start polling service in background (non-blocking)
    asyncio.create_task(start_polling())

    total_elapsed = (time.perf_counter() - startup_start) * 1000
    app_logger.info(f"Outflo startup completed in {total_elapsed:.1f}ms")

    yield

    app_logger.info("Outflo shutting down")
    try:
        from .tasks import polling_service
        await polling_service.stop()
    except Exception:
        pass
    try:
        await MongoDB.disconnect()
    except Exception:
        pass


app = FastAPI(
    title=settings.app_name,
    version=settings.app_version,
    description="AI Outreach Automation SaaS Platform",
    docs_url="/docs" if settings.debug else None,
    redoc_url="/redoc" if settings.debug else None,
    lifespan=lifespan,
)


# Register inner middlewares before CORSMiddleware so CORS wraps outermost (even on 429/500 responses)
register_middlewares(app)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["*"],
    expose_headers=["Content-Length", "Content-Type", "Authorization", "X-Request-ID"],
)


@app.middleware("http")
async def add_process_time_header(request: Request, call_next):
    start_time = time.perf_counter()
    response = await call_next(request)
    process_time = time.time() - start_time
    response.headers["X-Process-Time"] = str(round(process_time * 1000, 2)) + "ms"
    return response


app.add_exception_handler(AppException, app_exception_handler)
app.add_exception_handler(HTTPException, http_exception_handler)
app.add_exception_handler(RequestValidationError, validation_exception_handler)
app.add_exception_handler(Exception, generic_exception_handler)


app.include_router(api_router, prefix="/api/v1")

import sys
_storage_env = os.environ.get("OUTFLO_STORAGE_DIR")
if _storage_env:
    _branding_storage = Path(_storage_env) / "branding"
elif getattr(sys, "frozen", False):
    _local_base = Path(os.environ.get("LOCALAPPDATA") or Path.home()) / "Outflo" / "storage"
    _branding_storage = _local_base / "branding"
else:
    _branding_storage = Path(__file__).resolve().parent.parent / "storage" / "branding"
_branding_storage.mkdir(parents=True, exist_ok=True)
app.mount(
    "/api/v1/cms/landing/assets",
    StaticFiles(directory=str(_branding_storage)),
    name="landing_branding_assets",
)


@app.get("/")
async def root():
    return {"message": "Outflo API", "version": settings.app_version, "status": "healthy"}


@app.get("/health")
async def health():
    """Lightweight health check (no DB dependency) for load balancers / uptime monitors."""
    return {
        "status": "healthy",
        "service": settings.app_name,
        "version": settings.app_version,
        "timestamp": time.time(),
    }


@app.get("/api/v1/ready")
async def readiness_check():
    checks = {"api": "ok", "database": "unknown"}
    try:
        from .db.mongodb import MongoDB
        mongo_status = await MongoDB.health_check()
        if mongo_status.get("healthy"):
            checks["database"] = "ok"
        else:
            checks["database"] = f"error: {mongo_status.get('error', 'unknown')}"
    except Exception as e:
        checks["database"] = f"error: {e}"

    all_ok = all(v == "ok" for v in checks.values())
    return JSONResponse(
        status_code=200 if all_ok else 503,
        content={
            "ready": all_ok,
            "checks": checks,
            "timestamp": time.time(),
        },
    )


GITHUB_WINDOWS_RELEASE_URL = (
    "https://github.com/pankaj12mayank/Outflo/releases/latest/download/Outflo-Windows-x64.zip"
)


def _resolve_windows_installer_zip() -> Path | None:
    candidates = [
        Path(__file__).resolve().parents[3] / "dist" / "Outflo-Windows-x64.zip",
        Path(sys.executable).resolve().parent.parent / "Outflo-Windows-x64.zip",
        Path(sys.executable).resolve().parent / "Outflo-Windows-x64.zip",
    ]
    for candidate in candidates:
        if candidate.is_file():
            return candidate
    return None


@app.get("/api/v1/downloads/windows-installer/info")
async def windows_installer_info():
    zip_path = _resolve_windows_installer_zip()
    size_bytes = zip_path.stat().st_size if zip_path else None
    sha_path = Path(f"{zip_path}.sha256") if zip_path else None
    sha256 = None
    if sha_path and sha_path.is_file():
        try:
            sha256 = sha_path.read_text(encoding="utf-8").strip().split()[0]
        except Exception:
            sha256 = None

    return {
        "available_locally": zip_path is not None,
        "filename": "Outflo-Windows-x64.zip",
        "size_bytes": size_bytes,
        "size_mb": round(size_bytes / (1024 * 1024), 1) if size_bytes else None,
        "version": settings.app_version,
        "sha256": sha256,
        "download_url": "/api/v1/downloads/windows-installer",
        "github_release_url": GITHUB_WINDOWS_RELEASE_URL,
    }


@app.get("/api/v1/downloads/windows-installer")
async def download_windows_installer():
    zip_path = _resolve_windows_installer_zip()
    if zip_path is not None:
        return FileResponse(
            path=str(zip_path),
            filename="Outflo-Windows-x64.zip",
            media_type="application/zip",
        )
    return RedirectResponse(url=GITHUB_WINDOWS_RELEASE_URL, status_code=302)


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(
        "app.main:app",
        host=settings.host,
        port=settings.port,
        reload=settings.debug,
        workers=1 if settings.debug else settings.workers,
    )