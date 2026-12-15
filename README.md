<div align="center">

<img src="apps/frontend/app/icon.svg" alt="Outflo Logo" width="72" height="72" />

# ⚡ Outflo — Autonomous AI Outreach Platform

### **Powered by SSP** · Standalone Windows Desktop App (`Outflo.exe`) · Progressive Web App (PWA)

[![License: MIT](https://img.shields.io/badge/License-MIT-7c3aed.svg)](LICENSE)
[![Powered by SSP](https://img.shields.io/badge/Powered%20by-SSP-2563eb.svg)](#credits--license)
[![Release](https://img.shields.io/badge/Release-Windows%20.exe%20Installer-059669.svg)](https://github.com/pankaj12mayank/Outflo/releases/latest)
[![AI Engine](https://img.shields.io/badge/AI-Free%20Keyless%20%2B%20OpenAI%20%2B%20Anthropic-0ea5e9.svg)](#free-keyless-ai--dynamic-scoring-engine)
[![Architecture](https://img.shields.io/badge/Stack-Next.js%2014%20Standalone%20%2B%20FastAPI%20%2B%20LocalDB-111827.svg)](docs/ARCHITECTURE.md)

An end-to-end B2B lead discovery, real website enrichment, **keyless built-in AI copywriting**, multi-step drip sequencing, and outreach automation workspace — architected to eliminate **90%+ of manual outbound setup** via the **Zero-Touch Autopilot** engine. Runs **100% standalone on Windows (`Outflo.exe`) with zero external servers** and installs cleanly as an **offline-first PWA**.

</div>

---

## ✨ Key Highlights

- **🖥️ Zero-External-Server Standalone Desktop (`Outflo.exe`):** Ships with an embedded FastAPI backend, `APScheduler` automation worker, persistent SQLite-backed `LocalDB`, bundled Node.js + Next.js Standalone runtime, and runtime **single-origin proxy (`/api/[...path]`, `/static/[...path]`)**. Even if default ports are busy, `Outflo.exe` automatically binds free loopback ports and runs completely self-contained with zero Docker, MongoDB, Python, or Node.js installation required.
- **🤖 Built-in Free Keyless AI + Live Provider Sync (`/app/ai`, `/app/ai-providers`):** Works out of the box **without any API key** via **Outflo Free AI (`outflo-free-v1`, `outflo-free-pro`, `pollinations-openai-free`)** for cold email generation, personalization, reply classification, and website analysis. Dynamically switches between Free AI, OpenAI, Anthropic, or Custom OpenAI-compatible endpoints and syncs live across every workspace page via `AIStatusRibbon`.
- **🌌 Deep Obsidian 3D UI & Interactive WebGL Earth Globe:** Matching the modern obsidian glass aesthetic (`#050508` base, `#0f172a/60` frosted `Card3D` panels, Cobalt-to-Emerald `#2563eb -> #059669` CTAs), rotating photographic WebGL globe (`OrbitalGlobeCanvas`), unified squircle Lightning icon across browser favicon / PWA / `.exe`, Radix Portal dropdowns/modals (zero table clipping), global `⌘K` Command Palette, and consolidated bottom-right toast stack.
- **🚀 Zero-Touch Autopilot (`90%+` Automated):** One-click pipeline connecting multi-source lead discovery → CRM auto-ingest & deduplication → dynamic lead scoring (`Hot ≥ 75` / `Warm ≥ 50`) → AI personalization → multi-step sequence enrollment → background email dispatch & reply auto-pause.
- **🌐 100% True Offline Engine:** Offline-first Service Worker (`/sw.js`), Axios read-through cache, queued offline mutation replay (`OfflineStatusBanner`), and local-first Edge/Chrome scraping & enrichment fallbacks.
- **🔐 Role-Based Portals:** Fine-grained RBAC across `organization_admin`, `team_member`, and isolated `system_owner` operations (`/system-owner/dashboard`, billing, SMTP, email templates/triggers, CMS, AI providers, and health diagnostics).

---

## 📸 Live Application Screenshots

### Landing Experience, 3D WebGL Globe & Direct `.exe` Installer

| Landing Hero (`OrbitalGlobeCanvas` · `Powered by SSP`) | Dedicated Windows `.exe` Installer Section (`#download`) |
|---|---|
| ![Outflo Landing Page](docs/screenshots/01-landing.png) | ![Outflo Windows Installer](docs/screenshots/01b-landing-download.png) |

### Obsidian Vault Auth & Executive Workspace

| Split-Vault Sign In (`/login`) | Executive Dashboard (`/app/dashboard`) |
|---|---|
| ![Outflo Login](docs/screenshots/02-login.png) | ![Outflo Dashboard](docs/screenshots/03-dashboard.png) |

| Zero-Touch Autopilot (`/app/automation`) | Leads CRM + Portal Menu + Toast (`/app/leads`) |
|---|---|
| ![Outflo Autopilot](docs/screenshots/04-autopilot.png) | ![Outflo Leads CRM](docs/screenshots/05-leads.png) |

| Outreach Campaigns (`/app/campaigns`) | Automated Drip Sequences (`/app/sequences`) |
|---|---|
| ![Outflo Campaigns](docs/screenshots/06-campaigns.png) | ![Outflo Sequences](docs/screenshots/07-sequences.png) |

### AI Studio (Keyless Free AI), Analytics, Unified Inbox & Command Palette

| AI Studio & Live Test Bench (`Outflo Free AI`) | Analytics (`6 Animated Tabs` + CSV Export) |
|---|---|
| ![Outflo AI Studio](docs/screenshots/11-ai-studio.png) | ![Outflo Analytics](docs/screenshots/08-analytics.png) |

| Unified Inbox (`Compose/Reply/Forward/Archive`) | `⌘K` Global Command Palette |
|---|---|
| ![Outflo Inbox](docs/screenshots/10-inbox.png) | ![Outflo Command Palette](docs/screenshots/08-command-palette.png) |

### System Owner Operations Portal

| System Owner Dashboard (`admin@outflo.com`) |
|---|
| ![Outflo System Owner Dashboard](docs/screenshots/09-system-owner.png) |

---

## 🚀 Quick Start

### Option 1 — Standalone Windows Desktop App (`Outflo.exe`, Recommended)

No external backend server, database, Python, or Node.js required.

1. Download **`Outflo-Windows-x64.zip`** directly from the [**Landing Page (`#download`)**](/landing#download) or [**GitHub Releases**](https://github.com/pankaj12mayank/Outflo/releases/latest).
2. Extract anywhere on Windows and double-click **`Outflo.exe`**.
   - Embedded FastAPI + `APScheduler` + SQLite `LocalDB` (`%LOCALAPPDATA%\Outflo\outflo_local.db`) + Next.js Standalone boot internally on a single loopback origin (`OUTFLO_INTERNAL_API_URL`) and launch a native desktop app window (`msedge --app` / `chrome --app`).

**Or build `Outflo.exe` + `.zip` + `.sha256` from source:**

```powershell
# From repository root
powershell -ExecutionPolicy Bypass -File deploy\windows\build_exe.ps1
```

Useful Desktop CLI commands:
```powershell
# Launch desktop app window
.\dist\Outflo\Outflo.exe

# Run headless self-check (prints JSON report: api_healthy, db_ready, ui_healthy)
.\dist\Outflo\Outflo.exe --check

# Run cleanly on custom internal ports without opening a window
.\dist\Outflo\Outflo.exe --no-browser --api-port 18088 --ui-port 13088

# Check for (or stage) the latest GitHub release update
.\dist\Outflo\Outflo.exe --check-update
.\dist\Outflo\Outflo.exe --update
```

Installed desktop builds also check GitHub once per day on startup, verify the release SHA-256, and apply the update automatically when the app closes.

---

### Option 2 — Local Developer Mode (Web + PWA)

**1. Install dependencies:**

```powershell
# Backend (Python 3.11+)
pip install -r apps/backend/requirements.txt

# Frontend (Node.js 18+/20+)
cd apps/frontend
npm install
```

**2. Run Backend & Frontend (`LocalDB` activates automatically if MongoDB is not running):**

```powershell
# Terminal 1: FastAPI API + APScheduler
cd apps/backend
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload

# Terminal 2: Next.js UI + PWA
cd apps/frontend
npm run dev
```

Open [http://127.0.0.1:3000/landing](http://127.0.0.1:3000/landing) (or install as a PWA from Edge/Chrome).

---

## 🤖 Free Keyless AI & Dynamic Scoring Engine

Outflo ships with **Outflo Free AI (Keyless)** enabled out of the box alongside support for OpenAI, Anthropic, and Custom OpenAI-compatible gateways:

- **Zero-Key Models:**
  - `outflo-free-v1` — fast offline cold email generation, personalization, website analysis, and reply intent classification.
  - `outflo-free-pro` — multi-angle B2B personalization and objection-aware outreach copy.
  - `pollinations-openai-free` — keyless cloud inference (`text.pollinations.ai`) with automatic offline fallback.
- **Live Workspace Synchronization:** Switching providers or models in `/app/ai-providers`, `/system-owner/ai-providers`, or `/app/ai` synchronizes `ai_settings`, `ai_providers`, `/api/v1/ai/status`, `/api/v1/ai/models`, and the global **`AIStatusRibbon`** across all views automatically.
- **Custom Lead Scoring:** Customize `hot_threshold` (`≥ 75`), `warm_threshold` (`≥ 50`), and signal weights in `/app/ai` and recalculate lead scores in bulk via `POST /api/v1/leads/recalculate-scores`.

---

## 🔑 Default Credentials (Zero-Touch Local Seeding)

| Persona | Email | Password | Portal |
|---|---|---|---|
| **Organization Admin** | `orgadmin@test.com` | `Test@1234` | `/app/dashboard` |
| **Team Member** | `teammember@test.com` | `Test@1234` | `/app/dashboard` |
| **System Owner** | `admin@outflo.com` | `Admin@123` (dev/desktop) | `/system-owner/dashboard` |

> [!IMPORTANT]
> In non-desktop cloud deployments (`APP_ENV=production`), configure `SECRET_KEY`, `SYSTEM_OWNER_JWT_SECRET`, and `SYSTEM_OWNER_PASSWORD` via environment variables. Local `.exe` builds automatically generate and persist random 64-char machine secrets in `%LOCALAPPDATA%\Outflo\desktop_secrets.json`.

---

## 🧪 Verification & Quality Gates

```powershell
# 1. Platform structure, RBAC & hygiene validation
python validate_platform.py

# 2. Backend test suite (FastAPI, LocalDB, RBAC, Automation, Free Keyless AI)
cd apps/backend
python -m pytest -q

# 3. Frontend unit tests, ESLint, and Next.js production build
cd apps/frontend
npm run test -- --run
npm run lint
npm run build
```

---

## 📚 Additional Documentation

- [Technical Architecture (`docs/ARCHITECTURE.md`)](docs/ARCHITECTURE.md)
- [Database Architecture (`docs/DATABASE_ARCHITECTURE.md`)](docs/DATABASE_ARCHITECTURE.md)
- [Authentication & RBAC (`docs/AUTH_ARCHITECTURE.md`)](docs/AUTH_ARCHITECTURE.md)
- [Cloud Deployment Guide — Vercel + Render (`docs/DEPLOY_VERCEL_RENDER.md`)](docs/DEPLOY_VERCEL_RENDER.md)
- [Audit & Closure Report (`AUDIT_REPORT.md`)](AUDIT_REPORT.md)
- [Pull & Verify QA Checklist (`MANUAL_QA_CHECKLIST.md`)](MANUAL_QA_CHECKLIST.md)

---

## 📜 Credits & License

- **Platform Attribution:** **Powered by SSP**
- **License:** Distributed under the **MIT License** — see [LICENSE](LICENSE) for full text.
