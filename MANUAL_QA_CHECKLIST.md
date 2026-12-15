# Outflo — Pull & Verify Checklist

> **Use this after every `git pull`** (or before release) to confirm the platform (**Powered by SSP**, MIT License) works cleanly across Web, PWA, and Windows `.exe`.  
> **Related:** `README.md` · `AUDIT_REPORT.md` · `SYSTEM_FIX_PLAN.md` · `docs/ARCHITECTURE.md`

---

## 1. Prerequisites

| Requirement | Check |
|---|---|
| Database | Automatic SQLite `LocalDB` fallback (`%LOCALAPPDATA%\Outflo\outflo_local.db`), or optional `mongodb://localhost:27017` |
| Backend `.env` | Optional in local dev (`AUTO_SEED_DEMO=true` seeds demo workspace automatically) |
| Node 18+ & Python 3.11+ | Installed (plus PyInstaller 6+ for Windows `.exe` builds) |

**Start stack cleanly (from repo root):**

```powershell
# Terminal 1 — FastAPI API + APScheduler
cd apps\backend
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload

# Terminal 2 — Next.js UI + PWA
cd apps\frontend
npm run dev
```

Or run the packaged desktop app:

```powershell
.\dist\Outflo\Outflo.exe --check
```

| URL | Purpose |
|---|---|
| http://127.0.0.1:3000/landing | Public landing & PWA entry |
| http://127.0.0.1:3000/app/dashboard | Organization Workspace |
| http://127.0.0.1:3000/system-owner/dashboard | System Owner Console |
| http://127.0.0.1:8000/docs | API Swagger (debug mode) |

**Default local accounts:**
- Org Admin: `orgadmin@test.com` / `Test@1234`
- Team Member: `teammember@test.com` / `Test@1234`
- System Owner (dev/desktop): `admin@outflo.com` / `Admin@123`

---

## 2. Automated Gate (Run After Edits)

### 2.1 Platform structure
```powershell
python validate_platform.py
# Expected: 68 successes, 0 warnings, 0 errors
```

### 2.2 Backend tests (`pytest`)
```powershell
cd apps\backend
python -m pytest -q
```

### 2.3 Frontend tests, lint & standalone build
```powershell
cd apps\frontend
npm run test -- --run
npm run lint
npm run build
```

### 2.4 Windows `.exe` package & self-check
```powershell
powershell -ExecutionPolicy Bypass -File deploy\windows\build_exe.ps1
# Verifies Outflo.exe --check -> api_healthy: true, db_ready: true, ui_healthy: true
# Also builds dist\Outflo-Windows-x64.zip + .sha256 for single-origin standalone use
```

---

## 3. Manual browser checklist

Mark each row after testing. **Pass** = works as described · **N/A** = hidden/disabled by design for that role.

### 3.1 Anonymous visitor

| # | Step | URL | Pass? | Notes |
|---|------|-----|-------|-------|
| A1 | Marketing home loads + 3D Globe | `/landing` | ☐ | WebGL Earth canvas + Download Windows `.exe` section |
| A2 | Pricing & Installer Info | `/landing` | ☐ | Plans + `Outflo-Windows-x64.zip` size/SHA256 |
| A3 | CMS slug (published page) | `/landing/{slug}` | ☐ | No login prompt; 404 OK if slug missing |
| A4 | Register (`Create Workspace Now` or 5-step wizard) | `/register` | ☐ | Finish → lands on `/app/dashboard` |
| A5 | Login page & unified Favicon | `/login` | ☐ | Unified Cobalt-Emerald Lightning icon |

### 3.2 Organization admin (new or existing admin)

Use account from A4 or existing org admin.

| # | Step | URL | Pass? | Notes |
|---|------|-----|-------|-------|
| O1 | Dashboard stats | `/app/dashboard` | ☐ | Leads/campaigns/emails load |
| O2 | Leads list + delete/edit | `/app/leads` | ☐ | Actions hit API (not toast-only) |
| O3 | Campaigns CRUD + Detail Route (`/app/campaigns/[id]`) | `/app/campaigns` | ☐ | Click `...` → `View` renders detail cleanly |
| O4 | Sequences | `/app/sequences` | ☐ | List from API, not static mock |
| O5 | Scraping hub + jobs tab | `/app/scraping` | ☐ | Jobs from API |
| O6 | Scraping jobs redirect | `/app/scraping/jobs` | ☐ | Redirects to `?tab=jobs`, no fake jobs |
| O7 | Analytics (6 animated tabs) | `/app/analytics` | ☐ | Animated `Card3D` + CSV export |
| O8 | AI Studio & Free Keyless AI | `/app/ai` | ☐ | Live `Test Email AI` works without key; `AIStatusRibbon` updates dynamically |
| O8b | AI Providers Configuration | `/app/ai-providers` | ☐ | `Outflo Free AI (Keyless)` active or switchable to OpenAI/Anthropic/Custom |
| O9 | Inbox (Compose/Reply/Forward/Archive) | `/app/inbox` | ☐ | Messages & reply actions persist via API |
| O10 | Calendar | `/app/calendar` | ☐ | Meetings load |
| O11 | Billing plans | `/app/billing` | ☐ | Plans from API; subscribe flow |
| O12 | Settings save | `/app/settings` | ☐ | Org name change persists after refresh |
| O13 | Team | `/app/team` | ☐ | Members from API |

### 3.3 Team member

Invite or use a `team_member` account in same org.

| # | Step | URL | Pass? | Notes |
|---|------|-----|-------|-------|
| T1 | Sidebar hides billing/analytics | `/app/dashboard` | ☐ | Or items disabled |
| T2 | Direct URL analytics blocked | `/app/analytics` | ☐ | Redirect or permission denied |
| T3 | Campaign create hidden/disabled | `/app/campaigns` | ☐ | No false “success” on launch |
| T4 | Scraping create denied | `/app/scraping` | ☐ | Read OK; create 403 or hidden |
| T5 | Leads read works | `/app/leads` | ☐ | |

### 3.4 System owner

Login with `admin@outflo.com` (routes to SO auth).

| # | Step | URL | Pass? | Notes |
|---|------|-----|-------|-------|
| S1 | SO dashboard | `/system-owner/dashboard` | ☐ | Stats load |
| S2 | System Health in nav (≤2 clicks) | `/system-owner/health` | ☐ | Replaces Setup; run health-check |
| S2b | Purge demo CRM data (optional) | `/system-owner/health` | ☐ | Dashboard counts reset |
| S3 | Notifications (≤2 clicks) | `/system-owner/notifications` | ☐ | **No 401** with SO session |
| S4 | Email → Bounces (≤2 clicks) | `/system-owner/email/bounces` | ☐ | Stats load |
| S5 | Email sub-routes | queue, analytics, templates, triggers | ☐ | Nav expandable |
| S6 | Organizations list loads | `/system-owner/organizations` | ☐ | No “Access denied”; rows visible |
| S6b | Delete org (modal) | `/system-owner/organizations` | ☐ | Click row → Delete → confirm |
| S7 | Plans / SMTP / CMS | respective routes | ☐ | |

---

## 4. Sign-off

| Check | Date | Name |
|-------|------|------|
| Automated §2 all green | | |
| Manual §3 all Pass/N/A | | |
| Audit #4 IDs still 0 open | | |

**Production-ready (`v1.0.3`):**

- §2: `validate_platform.py`, `pytest`, `vitest`, `next lint`, `next build`, and `Outflo.exe --check` all pass
- §3: no ❌ on org admin, team member, or system owner critical paths
- No open HIGH/MEDIUM issues in `AUDIT_REPORT.md`

---

## 5. Quick troubleshooting

| Symptom | Fix |
|---|---|
| Desktop ports already occupied | `Outflo.exe` auto-negotiates free ports + internal `/api/*` single-origin proxy |
| Register fails against MongoDB | Standalone Mongo: non-transaction fallback; or `LocalDB` offline SQLite automatic |
| SO notifications 500 | Ensure latest `notification_service.py` (single `NotificationService` class) |
| Offline mode mutations | Queued cleanly in `localStorage` and replayed on reconnect via `OfflineStatusBanner` |

---

## 6. One-liner summary (copy to PR)

```
validate_platform.py OK · pytest 160 passed · vitest 49/49 · build_exe.ps1 OK · Playwright QA 42/42 · manual checklist §3 done
```
