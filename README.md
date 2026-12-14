<div align="center">

# ⚡ Outflo — Autonomous AI Outreach Platform

### **Powered by SSP** · Local Windows Desktop App (`.exe`) · Progressive Web App (PWA)

[![License: MIT](https://img.shields.io/badge/License-MIT-7c3aed.svg)](LICENSE)
[![Powered by SSP](https://img.shields.io/badge/Powered%20by-SSP-6d28d9.svg)](#credits--license)
[![Platform](https://img.shields.io/badge/Platform-Windows%20.exe%20%7C%20PWA%20%7C%20Web-059669.svg)](#quick-start)
[![Backend](https://img.shields.io/badge/Backend-FastAPI%20%2B%20LocalDB%2FMongoDB-0284c7.svg)](docs/ARCHITECTURE.md)
[![Frontend](https://img.shields.io/badge/Frontend-Next.js%2014%20App%20Router-111827.svg)](docs/ARCHITECTURE.md)

An end-to-end B2B lead discovery, real website enrichment, AI copywriting, multi-step drip sequencing, and outreach automation workspace — architected to eliminate **90%+ of manual outbound setup** via the **Zero-Touch Autopilot** engine, packaged for **offline-ready PWA** browsers and a **standalone Local Windows `.exe`**.

</div>

---

## ✨ Key Capabilities

- **🤖 Zero-Touch Autopilot (`/app/automation`):** One-click end-to-end pipeline connecting scraping/discovery → automatic CRM ingest & deduplication → domain/website metadata enrichment → AI personalization → sequence creation & lead enrollment → background APScheduler email drip execution.
- **🎯 Multi-Source Lead Discovery (`/app/scraping`):** Google Maps Business Scraper, Website Contact Crawler, LinkedIn Enrichment, and Smart CSV Column Mapper — auto-ingesting directly into deduplicated CRM leads.
- **📊 Deep Obsidian Cobalt-Emerald UI:** Interactive `OrbitalGlobeCanvas` hero, `Card3D` volumetric glass bento surfaces (`#0f172a/60`, `20px` blur), `Plus Jakarta Sans` + `Inter` + `JetBrains Mono` bundled offline fonts, Cobalt-to-Emerald CTAs (`#2563eb -> #059669`), Split-Vault Auth pages, global React Query network progress bar, consolidated bottom-right toast stack, Radix UI Portal dropdowns/selects/modals (eliminating all table clipping), Inbox Compose/Reply/Forward/Archive workflows, animated Analytics tabs with CSV export, and `⌘K` / `Ctrl+K` Command Palette.
- **🗄️ Zero-Config Persistent `LocalDB` + Optional MongoDB:** Automatic pure-Python SQLite Motor-compatible storage (`%LOCALAPPDATA%\Outflo\outflo_local.db`) with WAL tuning, `start_session()` transaction shim, and automatic fallback when `mongod` is unavailable.
- **🌐 100% True Offline Engine (Web PWA + `.exe`):** Offline-first Service Worker (`/sw.js`) caches authenticated `/app/*` workspace shells, static chunks, and offline fallback; Axios read-cache (`localStorage`) + automatic offline mutation queue (`OfflineStatusBanner`) replay edits cleanly on reconnect; backend scrapers (`Edge/Chrome` fallback) & enrichment synthesize deterministic offline intelligence when external DNS/SMTP is unreachable; desktop `.exe` auto-negotiates free ports and detects already-running instances.
- **🤝 Connected Habit-Forming UX Workflows:** 1-click **Create Workspace Now** onboarding on `/register`, interactive Dashboard **Connected Revenue Pipeline** checklist, clickable **Lead Intelligence Modal** (`Enrich Now` · `Launch Autopilot` · `Book Meeting`), unified Radix dialogs across Campaigns/Sequences/Calendar/Leads, and 1-click **Schedule Follow-Up** in Inbox.
- **🖥️ Standalone Windows `.exe` + Installable PWA:** Ships as a self-contained Windows desktop bundle (`deploy/windows/build_exe.ps1` → `dist/Outflo/Outflo.exe`) launching FastAPI + Next.js Standalone + Edge/Chrome App Window mode, plus full PWA support (`/manifest.webmanifest`, `/sw.js`, `/offline`).
- **🔐 Role-Based Access & System Owner Console:** Fine-grained RBAC across `organization_admin`, `team_member`, and isolated `system_owner` admin console (`/system-owner/dashboard`, billing, SMTP, email engine templates/triggers, CMS, AI providers, and health diagnostics).

---

## 📸 Platform Screenshots (Redesigned 3D UI)

### Public Landing & Volumetric Obsidian Auth

| Landing Page (`Powered by SSP` · `MIT`) | Sign In (`3D Obsidian Card`) |
|---|---|
| ![Outflo Landing Page](docs/screenshots/01-landing.png) | ![Outflo Login](docs/screenshots/02-login.png) |

### Organization Workspace & Zero-Touch Automation

| Executive Dashboard | Zero-Touch Autopilot (`92% Automated`) |
|---|---|
| ![Outflo Dashboard](docs/screenshots/03-dashboard.png) | ![Outflo Autopilot](docs/screenshots/04-autopilot.png) |

| Leads CRM + Bottom-Right Toast Stack | Outreach Campaigns (`FilterBar` + `Pagination`) |
|---|---|
| ![Outflo Leads CRM](docs/screenshots/05-leads.png) | ![Outflo Campaigns](docs/screenshots/06-campaigns.png) |

| Automated Drip Sequences | Analytics (`6 Animated Tabs`) |
|---|---|
| ![Outflo Sequences](docs/screenshots/07-sequences.png) | ![Outflo Analytics](docs/screenshots/08-analytics.png) |

| Unified Inbox (`Compose/Reply/Forward/Archive`) | `⌘K` Global Command Palette |
|---|---|
| ![Outflo Inbox](docs/screenshots/10-inbox.png) | ![Outflo Command Palette](docs/screenshots/08-command-palette.png) |

### System Owner Operations Console

| System Owner Dashboard (`admin@outflo.com`) |
|---|
| ![Outflo System Owner Dashboard](docs/screenshots/09-system-owner.png) |

---

## 🚀 Quick Start

### Option 1 — Local Windows Desktop App (`Outflo.exe`, Zero External Dependencies)

**Download Prebuilt Release (Recommended):**
Download **`Outflo-Windows-x64.zip`** from [**GitHub Releases**](https://github.com/pankaj12mayank/Outflo/releases), extract it anywhere on Windows, and double-click **`Outflo.exe`** (automatically built & verified via `.github/workflows/release-windows.yml`).

**Or build from source:**

```powershell
# From repository root
powershell -ExecutionPolicy Bypass -File deploy\windows\build_exe.ps1
```

Launch the desktop app (opens native Edge/Chrome `--app` window and persists all data in `%LOCALAPPDATA%\Outflo\outflo_local.db`):

```powershell
.\dist\Outflo\Outflo.exe
```

Useful CLI flags for CI/diagnostics:
- `.\dist\Outflo\Outflo.exe --check` — Starts FastAPI + Standalone UI + LocalDB, runs `/health` and `/api/v1/ready`, prints JSON verification report, and exits cleanly.
- `.\dist\Outflo\Outflo.exe --no-browser` — Keeps local API (`127.0.0.1:8000`) & PWA UI (`127.0.0.1:3000`) running headlessly without opening a browser window.

---

### Option 2 — Development Mode (Web + PWA)

**1. Install dependencies:**

```powershell
# Backend (Python 3.11+)
pip install -r apps/backend/requirements.txt

# Frontend (Node.js 18+)
cd apps/frontend
npm install
```

**2. Run Backend & Frontend (zero external MongoDB required — `LocalDB` activates automatically if MongoDB is absent):**

```powershell
# Terminal 1: FastAPI API + APScheduler
cd apps/backend
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload

# Terminal 2: Next.js UI + PWA
cd apps/frontend
npm run dev
```

Open [http://127.0.0.1:3000](http://127.0.0.1:3000) (or install as a PWA directly from Chrome/Edge's address bar icon or sidebar topbar **Install App** button).

---

## 🔑 Default Development Credentials

Zero-touch seeding initializes a ready workspace automatically on first run:

| Persona | Email | Password | Portal |
|---|---|---|---|
| **Organization Admin** | `orgadmin@test.com` | `Test@1234` | `/app/dashboard` |
| **Team Member** | `teammember@test.com` | `Test@1234` | `/app/dashboard` |
| **System Owner** | `admin@outflo.com` | `Admin@123` (dev only) | `/system-owner/dashboard` |

> [!IMPORTANT]
> For non-desktop/public deployments (`APP_ENV=production`), explicitly configure `SECRET_KEY`, `SYSTEM_OWNER_JWT_SECRET`, and `SYSTEM_OWNER_PASSWORD` via environment variables. Local `.exe` installs automatically generate and persist random 64-char machine secrets in `%LOCALAPPDATA%\Outflo\desktop_secrets.json`.

---

## 🧭 Automation Workflow (90%+ Effort Reduction)

1. **Discover** prospects via Google Maps / Website Crawler / CSV Import / LinkedIn (`/app/scraping`).
2. **Auto-Ingest & Score** — completed jobs automatically deduplicate and score leads (`0–100`) into `leads`.
3. **One-Click Autopilot** (`/app/automation`) — creates a Campaign, builds a 3-step AI-personalized Drip Sequence, generates bespoke openers/subjects via active AI provider (or deterministic template fallback), enrolls qualified leads, and queues scheduler tasks.
4. **Execute & Triage** — `APScheduler` background worker enriches pending domains, sends SMTP or simulated outreach, tracks opens/clicks/bounces, and auto-pauses sequences upon prospect reply.

---

## 🧪 Verification & Quality Checks

```powershell
# 1. Platform structure & RBAC validation (68 checks)
python validate_platform.py

# 2. Backend test suite (FastAPI, LocalDB, RBAC, Automation, API)
cd apps/backend
python -m pytest -q

# 3. Frontend unit tests, ESLint, and Next.js production build
cd apps/frontend
npm run test -- --run
npm run lint
npm run build
```

See [MANUAL_QA_CHECKLIST.md](MANUAL_QA_CHECKLIST.md) and [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for full operational details.

---

## 📜 Credits & License

- **Platform Attribution:** **Powered by SSP**
- **License:** Distributed under the **MIT License** — see [LICENSE](LICENSE) for full text.
