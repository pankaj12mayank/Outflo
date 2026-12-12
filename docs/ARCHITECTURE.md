# Outflo — Technical Architecture

> **Platform:** Outflo (**Powered by SSP**)  
> **License:** MIT License (`LICENSE`)  
> **Architecture Stack:** Next.js 14 (App Router + Standalone PWA) · FastAPI + APScheduler · MongoDB / SQLite `LocalDB` · PyInstaller Windows Desktop Bundle (`Outflo.exe`)

---

## 1. High-Level Topology

```text
+-----------------------------------------------------------------------+
|                       Client Surface (Browser / PWA / .exe)           |
|  Next.js 14 App Router (apps/frontend)                                |
|  - SSP Obsidian 3D UI, Radix Select & Dialog Portals, FilterBar       |
|  - Command Palette (Cmd/Ctrl+K), Bottom-Right Toast Stack             |
|  - PWA: manifest.webmanifest, public/sw.js, /offline fallback         |
+-----------------------------------+-----------------------------------+
                                    | HTTPS / REST JSON (Bearer JWT)
+-----------------------------------v-----------------------------------+
|                     Backend API & Scheduler (apps/backend)            |
|  FastAPI + ASGI Middlewares (CORSMiddleware outermost -> RateLimit -> |
|  RequestLogging -> ErrorHandling -> SecurityHeaders)                  |
|  - 349 Versioned Endpoints (/api/v1/*)                                |
|  - Dual Auth: Organization RBAC + Isolated System Owner JWT           |
|  - Automation Engine (services/automation_service.py)                 |
|  - APScheduler Worker (tasks/scheduler.py)                            |
+-----------------------------------+-----------------------------------+
                                    | Motor Async API
              +---------------------+---------------------+
              |                                           |
+-------------v-------------+               +-------------v-------------+
|   Primary MongoDB         |   Fallback    |   LocalDB (SQLite JSON)   |
|   mongodb://localhost     +-------------->|   %LOCALAPPDATA%\Outflo\  |
|   (Motor AsyncIO Driver)  |  (150ms probe)|   outflo_local.db         |
+---------------------------+               +---------------------------+
```

---

## 2. Repository Layout

```text
Outflo/
├── apps/
│   ├── backend/
│   │   ├── app/
│   │   │   ├── api/                    # Legacy & v1 FastAPI routers (349 routes)
│   │   │   ├── core/                   # config.py, security.py, middleware.py, logging
│   │   │   ├── db/
│   │   │   │   ├── mongodb.py          # Async driver + automatic LocalDB fallback
│   │   │   │   ├── local_store.py      # Motor-compatible SQLite JSON storage
│   │   │   │   └── seed_local.py       # Idempotent zero-touch demo/plan seeder
│   │   │   ├── email_engine/           # Platform transactional templates & triggers
│   │   │   ├── middleware/             # RBAC role_permissions & auth dependencies
│   │   │   ├── models/                 # Pydantic/Mongo models
│   │   │   ├── repositories/           # Org-scoped CRM & campaign repositories
│   │   │   ├── services/               # Business logic, AI studio, scraping, automation
│   │   │   ├── tasks/                  # APScheduler background worker jobs
│   │   │   └── main.py                 # FastAPI entrypoint & lifespan hooks
│   │   └── tests/                      # Pytest suite (unit, schema, RBAC, E2E, autopilot)
│   └── frontend/
│       ├── app/
│       │   ├── app/                    # Authenticated workspace (/app/*)
│       │   ├── system-owner/           # Platform operator portal (/system-owner/*)
│       │   ├── components/
│       │   │   ├── global/             # Card3D, FilterBar, CommandPalette
│       │   │   ├── ui/                 # Accessible Radix Select, Button, Input, Card
│       │   │   ├── premium/            # Radix Modal, ConfirmModal, Pagination, Sections
│       │   │   └── toast/              # Bottom-right Portal ToastViewport + Store
│       │   ├── hooks/                  # React Query hooks & unified useAuth / usePermission
│       │   ├── lib/                    # Axios API client, public route classification
│       │   ├── manifest.ts             # Dynamic PWA /manifest.webmanifest
│       │   ├── offline/                # Offline PWA fallback page
│       │   └── landing/, login/, register/
│       ├── middleware.ts               # Host-preserving Edge redirect & cookie gate
│       ├── next.config.js              # Standalone output enabled for Windows packaging
│       ├── public/sw.js & icons/       # Service worker + PNG PWA icons (192x192, 512x512)
│       └── tests/                      # Vitest unit & component tests
├── deploy/
│   └── windows/
│       ├── outflo_desktop.py           # PyInstaller launcher (FastAPI + Node + Edge/Chrome app)
│       └── build_exe.ps1               # End-to-end Windows packaging + --check verifier
├── docs/
│   ├── ARCHITECTURE.md
│   └── screenshots/                    # Verified 1440x900 UI screenshots
├── LICENSE                             # MIT License (SSP)
├── README.md
└── validate_platform.py                # Automated repo hygiene, RBAC & structure gate
```

---

## 3. Core Subsystems

### 3.1 Dual Authentication & Middleware Ordering
- **Organization Users (`users`):** JWT (`access_token` + `refresh_token`) checked via `/api/v1/auth/me` and cookie middleware (`apps/frontend/middleware.ts`). Host header is preserved across redirects so `127.0.0.1` and `localhost` never split origins.
- **System Owner (`system_owner_users`):** Strictly isolated JWT secret (`SYSTEM_OWNER_JWT_SECRET`), session table, and `/api/v1/system-owner-auth/*` routes.
- **CORS & Rate Limiting (`main.py`, `middleware.py`):** `CORSMiddleware` wraps outermost around `RateLimitMiddleware`, ensuring even `429` or `500` responses carry CORS headers. Read-only identity checks (`/auth/me`, `/refresh`, `/system-owner-auth/me`) are exempt from brute-force login rate buckets.

### 3.2 Persistent `LocalDB` Engine (`db/local_store.py`)
- Implements `AsyncIOMotorClient` semantics over SQLite WAL (`documents(collection, doc_id, data)`):
  - Supports `$set`, `$unset`, `$inc`, `$push`, `$addToSet`, `$pull`, `$or`, `$and`, `$in`, `$nin`, `$ne`, `$gt/$gte/$lt/$lte`, `$regex`, `$exists`, `find_one_and_update`, `sort`/`skip`/`limit`, and `aggregate` (`$match`, `$unwind`, `$group`, `$year`, `$month`, `$dayOfMonth`, `$dateToString`, `$ifNull`, `$cond`, composite `_id` keys).
- On startup, `MongoDB.connect()` performs a fast 150ms TCP probe on localhost (unless `USE_LOCAL_DB=true`); if MongoDB is unavailable and `LOCAL_DB_FALLBACK=true`, the entire platform runs seamlessly against `%LOCALAPPDATA%\Outflo\outflo_local.db`.

### 3.3 90%+ Automation Pipeline (`services/automation_service.py`, `tasks/scheduler.py`)
- `scraping/runner.py` triggers `auto_ingest_scrape_results()` automatically when scraping jobs finish, scoring and deduplicating contacts into `leads`.
- `automation/autopilot` creates a Campaign + 3-step Drip Sequence, enriches leads (`enrich_lead_real`), generates personalized messages (`personalize_lead_real`), enrolls leads into `sequence_enrollments`, and enqueues background worker tasks dispatched by APScheduler.

### 3.4 Standalone Windows Executable (`deploy/windows/`)
- `build_exe.ps1` compiles Next.js in `output: "standalone"` mode, stages `.next/static`, `public/`, and Node.js runtime, and packages everything via PyInstaller (`--onedir`) alongside `app.main` and `local_store`.
- `outflo_desktop.py` generates per-install random `SECRET_KEY` and `SYSTEM_OWNER_JWT_SECRET` in `%LOCALAPPDATA%\Outflo\desktop_secrets.json`, boots FastAPI in-process, starts Next.js standalone on `127.0.0.1:3000`, and opens Microsoft Edge or Chrome in desktop app mode (`--app`).
