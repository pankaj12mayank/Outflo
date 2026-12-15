"""
Outflo Desktop Launcher (Windows Local Executable Engine)
Powered by SSP • MIT Licensed

Boots:
  1. Persistent SQLite-backed LocalDB (in %LOCALAPPDATA%\\Outflo\\outflo_local.db)
     with automatic MongoDB upgrade if MONGODB_URL / OUTFLO_USE_MONGO=1 is enabled.
  2. FastAPI + APScheduler autonomous backend in-process on 127.0.0.1:8000.
  3. Next.js Standalone PWA server via bundled Node runtime on 127.0.0.1:3000.
  4. Native Desktop App Window via Edge/Chrome `--app` mode (or system browser).

CLI flags:
  --check       Verify API + UI boot, pass healthchecks, print JSON report, and exit cleanly.
  --no-browser  Start servers cleanly without opening a browser window.
"""

from __future__ import annotations

import argparse
import atexit
import json
import os
import shutil
import signal
import socket
import subprocess
import sys
import threading
import time
import urllib.error
import urllib.request
import webbrowser
import hashlib
import zipfile
from pathlib import Path
from typing import Optional


def _app_data_dir() -> Path:
    base = Path(os.environ.get("LOCALAPPDATA") or Path.home()) / "Outflo"
    base.mkdir(parents=True, exist_ok=True)
    return base


def _resource_root() -> Path:
    """Resolve root folder containing bundled `frontend` and `runtime` assets."""
    if getattr(sys, "frozen", False):
        exe_dir = Path(sys.executable).resolve().parent
        meipass = getattr(sys, "_MEIPASS", None)
        if meipass and (Path(meipass) / "frontend" / "server.js").exists():
            return Path(meipass)
        if (exe_dir / "_internal" / "frontend" / "server.js").exists():
            return exe_dir / "_internal"
        if (exe_dir / "frontend" / "server.js").exists():
            return exe_dir
        return exe_dir
    # Running from source tree: m:\GUC\Outflo\deploy\windows\outflo_desktop.py
    return Path(__file__).resolve().parents[2]


def _backend_root() -> Optional[Path]:
    root = _resource_root()
    if (root / "apps" / "backend" / "app" / "main.py").exists():
        return root / "apps" / "backend"
    return None


def _find_frontend_server() -> Optional[Path]:
    root = _resource_root()
    candidates = [
        root / "frontend" / "server.js",
        root / "apps" / "frontend" / ".next" / "standalone" / "server.js",
        root / "apps" / "frontend" / ".next" / "standalone" / "apps" / "frontend" / "server.js",
    ]
    for cand in candidates:
        if cand.exists():
            return cand
    return None


def _find_node_exe() -> Optional[str]:
    root = _resource_root()
    candidates = [
        root / "runtime" / "node" / "node.exe",
        root / "node.exe",
        Path(sys.executable).resolve().parent / "runtime" / "node" / "node.exe",
    ]
    for cand in candidates:
        if cand.exists():
            return str(cand)
    return shutil.which("node")


def _is_port_open(host: str, port: int) -> bool:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
        sock.settimeout(0.3)
        return sock.connect_ex((host, port)) == 0


def _probe_outflo_api(host: str, port: int) -> bool:
    try:
        req = urllib.request.Request(f"http://{host}:{port}/health", method="GET")
        with urllib.request.urlopen(req, timeout=1.0) as resp:
            if resp.status == 200:
                payload = json.loads(resp.read().decode("utf-8", errors="ignore"))
                return isinstance(payload, dict) and payload.get("status") == "healthy"
    except Exception:
        pass
    return False


def _find_free_port(preferred: int, host: str = "127.0.0.1") -> int:
    if not _is_port_open(host, preferred):
        try:
            with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
                s.bind((host, preferred))
                return preferred
        except OSError:
            pass
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind((host, 0))
        return int(s.getsockname()[1])


def _wait_http_ok(url: str, timeout: float = 35.0) -> bool:
    deadline = time.time() + timeout
    while time.time() < deadline:
        try:
            req = urllib.request.Request(url, method="GET")
            with urllib.request.urlopen(req, timeout=2.0) as resp:
                if 200 <= resp.status < 400:
                    return True
        except Exception:
            pass
        time.sleep(0.25)
    return False


def _find_desktop_browser() -> Optional[str]:
    edge_paths = [
        r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
        r"C:\Program Files\Microsoft\Edge\Application\msedge.exe",
    ]
    chrome_paths = [
        r"C:\Program Files\Google\Chrome\Application\chrome.exe",
        r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
    ]
    for p in edge_paths + chrome_paths:
        if Path(p).exists():
            return p
    return shutil.which("msedge") or shutil.which("chrome")


def _load_or_create_desktop_secrets(data_dir: Path) -> dict[str, str]:
    secrets_file = data_dir / "desktop_secrets.json"
    if secrets_file.exists():
        try:
            loaded = json.loads(secrets_file.read_text(encoding="utf-8"))
            if isinstance(loaded, dict) and loaded.get("SECRET_KEY") and loaded.get("SYSTEM_OWNER_JWT_SECRET"):
                return loaded
        except Exception:
            pass
    import secrets
    generated = {
        "SECRET_KEY": secrets.token_hex(32),
        "SYSTEM_OWNER_JWT_SECRET": secrets.token_hex(32),
    }
    try:
        secrets_file.write_text(json.dumps(generated, indent=2), encoding="utf-8")
    except Exception:
        pass
    return generated


def _configure_environment() -> None:
    data_dir = _app_data_dir()
    local_secrets = _load_or_create_desktop_secrets(data_dir)
    os.environ.setdefault("APP_ENV", "production")
    os.environ.setdefault("DEBUG", "false")
    os.environ.setdefault("SECRET_KEY", local_secrets["SECRET_KEY"])
    os.environ.setdefault("SYSTEM_OWNER_JWT_SECRET", local_secrets["SYSTEM_OWNER_JWT_SECRET"])
    os.environ.setdefault("SYSTEM_OWNER_EMAIL", "admin@outflo.com")
    os.environ.setdefault("SYSTEM_OWNER_PASSWORD", "Admin@123")
    os.environ.setdefault("USE_LOCAL_DB", "false" if os.environ.get("OUTFLO_USE_MONGO") == "1" else "true")
    os.environ.setdefault("LOCAL_DB_FALLBACK", "true")
    os.environ.setdefault("LOCAL_DB_PATH", str(data_dir / "outflo_local.db"))
    os.environ.setdefault("AUTO_SEED_DEMO", "true")
    os.environ.setdefault("OUTFLO_STORAGE_DIR", str(data_dir / "storage"))
    os.environ.setdefault("NEXT_PUBLIC_USE_INTERNAL_PROXY", "1")

    backend_dir = _backend_root()
    if backend_dir and str(backend_dir) not in sys.path:
        sys.path.insert(0, str(backend_dir))


GITHUB_REPO = "pankaj12mayank/Outflo"
LATEST_RELEASE_API = f"https://api.github.com/repos/{GITHUB_REPO}/releases/latest"
RELEASE_ZIP_ASSET = "Outflo-Windows-x64.zip"
RELEASE_SHA_ASSET = "Outflo-Windows-x64.zip.sha256"
UPDATE_CHECK_INTERVAL_SECONDS = 24 * 60 * 60


def _version_tuple(version: str) -> tuple:
    parts = str(version or "").lstrip("vV").split(".")
    out = []
    for part in parts:
        digits = "".join(ch for ch in part if ch.isdigit())
        out.append(int(digits) if digits else 0)
    return tuple(out)


def _is_newer(latest: str, current: str) -> bool:
    return _version_tuple(latest) > _version_tuple(current)


def _current_version() -> str:
    candidates = [
        _resource_root() / "frontend" / "version.json",
        _resource_root() / "version.json",
        Path(__file__).resolve().parent / "version.json",
        Path(__file__).resolve().parents[2] / "version.json",
    ]
    for candidate in candidates:
        try:
            if candidate.is_file():
                data = json.loads(candidate.read_text(encoding="utf-8-sig"))
                version = data.get("version") if isinstance(data, dict) else None
                if version:
                    return str(version).lstrip("vV")
        except Exception:
            continue
    try:
        pkg = json.loads((Path(__file__).resolve().parents[2] / "package.json").read_text(encoding="utf-8"))
        if pkg.get("version"):
            return str(pkg["version"]).lstrip("vV")
    except Exception:
        pass
    return (os.environ.get("OUTFLO_VERSION") or "1.0.0").lstrip("vV")


def _check_latest_release() -> Optional[dict]:
    """Query GitHub for the latest published Windows release (never raises)."""
    current = _current_version()
    request = urllib.request.Request(
        LATEST_RELEASE_API,
        headers={
            "User-Agent": f"Outflo-Desktop/{current}",
            "Accept": "application/vnd.github+json",
        },
    )
    try:
        with urllib.request.urlopen(request, timeout=6.0) as resp:
            data = json.loads(resp.read().decode("utf-8", errors="ignore"))
    except Exception:
        return None
    tag = str(data.get("tag_name") or "").lstrip("vV")
    assets = {
        str(asset.get("name")): asset.get("browser_download_url")
        for asset in (data.get("assets") or [])
    }
    return {
        "current_version": current,
        "latest_version": tag,
        "update_available": bool(tag) and _is_newer(tag, current),
        "html_url": data.get("html_url"),
        "assets": assets,
    }


def _update_check_due() -> bool:
    stamp = _app_data_dir() / "last_update_check"
    try:
        return (time.time() - float(stamp.read_text(encoding="utf-8").strip())) > UPDATE_CHECK_INTERVAL_SECONDS
    except Exception:
        return True


def _mark_update_checked() -> None:
    try:
        (_app_data_dir() / "last_update_check").write_text(str(time.time()), encoding="utf-8")
    except Exception:
        pass


def _download_file(url: str, destination: Path) -> None:
    destination.parent.mkdir(parents=True, exist_ok=True)
    request = urllib.request.Request(url, headers={"User-Agent": f"Outflo-Desktop/{_current_version()}"})
    with urllib.request.urlopen(request, timeout=120.0) as resp, open(destination, "wb") as fh:
        shutil.copyfileobj(resp, fh)


def _stage_update(info: dict) -> Optional[Path]:
    """Download + verify + extract the release zip. Returns the staged directory."""
    version = str(info.get("latest_version") or "")
    zip_url = (info.get("assets") or {}).get(RELEASE_ZIP_ASSET)
    if not version or not zip_url:
        return None

    updates_dir = _app_data_dir() / "updates"
    updates_dir.mkdir(parents=True, exist_ok=True)
    zip_path = updates_dir / f"Outflo-{version}.zip"

    try:
        _download_file(zip_url, zip_path)

        sha_url = (info.get("assets") or {}).get(RELEASE_SHA_ASSET)
        if sha_url:
            sha_path = updates_dir / f"Outflo-{version}.zip.sha256"
            _download_file(sha_url, sha_path)
            expected = sha_path.read_text(encoding="utf-8", errors="ignore").strip().split()[0].lower()
            actual = hashlib.sha256(zip_path.read_bytes()).hexdigest().lower()
            if expected and expected != actual:
                zip_path.unlink(missing_ok=True)
                return None

        staged = updates_dir / f"staged-{version}"
        if staged.exists():
            shutil.rmtree(staged, ignore_errors=True)
        with zipfile.ZipFile(zip_path) as archive:
            target_root = staged.resolve()
            for member in archive.infolist():
                member_path = (staged / member.filename).resolve()
                if not str(member_path).startswith(str(target_root)):
                    raise ValueError("Unsafe path in release archive")
            archive.extractall(staged)
        zip_path.unlink(missing_ok=True)
        return staged
    except Exception:
        return None


def _apply_update(staged: Path) -> bool:
    """Hand the swap to a detached PowerShell helper that waits for this process to exit."""
    if not getattr(sys, "frozen", False):
        return False  # running from source: never self-modify
    install_dir = Path(sys.executable).resolve().parent
    script = staged.parent / "apply_update.ps1"
    staged_ps = str(staged).replace("'", "''")
    install_ps = str(install_dir).replace("'", "''")
    exe_ps = str(install_dir / "Outflo.exe").replace("'", "''")
    try:
        script.write_text(
            "$ErrorActionPreference = 'SilentlyContinue'\n"
            "Start-Sleep -Seconds 2\n"
            f"Wait-Process -Id {os.getpid()} -Timeout 300\n"
            f"robocopy '{staged_ps}' '{install_ps}' /E /R:1 /W:1 /NFL /NDL /NJH /NJS | Out-Null\n"
            f"Start-Process -FilePath '{exe_ps}'\n",
            encoding="utf-8",
        )
        subprocess.Popen(
            [
                "powershell",
                "-NoProfile",
                "-ExecutionPolicy",
                "Bypass",
                "-WindowStyle",
                "Hidden",
                "-File",
                str(script),
            ],
            creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
            close_fds=True,
        )
        return True
    except Exception:
        return False


def _prompt_update(info: dict) -> bool:
    if os.name != "nt":
        return False
    try:
        import ctypes

        message = (
            f"Outflo {info.get('latest_version')} is available "
            f"(installed: {info.get('current_version')}).\n\n"
            "Download and install it now? The app will restart automatically."
        )
        answer = ctypes.windll.user32.MessageBoxW(None, message, "Outflo Update", 0x4 | 0x40)
        return answer == 6  # IDYES
    except Exception:
        return False


def _maybe_self_update(auto_confirm: bool = False) -> bool:
    """Returns True when an update was staged and the app should exit now."""
    if not getattr(sys, "frozen", False):
        print("[Outflo] Self-update is only available in the packaged desktop app.")
        return False
    info = _check_latest_release()
    if not info:
        return False
    _mark_update_checked()
    if not info.get("update_available"):
        return False
    print(f"[Outflo] Update available: {info.get('latest_version')} (installed {info.get('current_version')})")
    if not auto_confirm and not _prompt_update(info):
        return False
    staged = _stage_update(info)
    if not staged or not _apply_update(staged):
        print("[Outflo] Update could not be staged; continuing on the installed version.", file=sys.stderr)
        return False
    print("[Outflo] Update staged. It will be applied when Outflo closes.")
    return True


class DesktopSupervisor:
    def __init__(self, api_port: int = 8000, ui_port: int = 3000) -> None:
        self.api_port = api_port
        self.ui_port = ui_port
        self.ui_proc: Optional[subprocess.Popen] = None
        self.uvicorn_server = None
        self._stop_event = threading.Event()

    def start_backend(self) -> None:
        import uvicorn
        from app.main import app as fastapi_app

        config = uvicorn.Config(
            fastapi_app,
            host="127.0.0.1",
            port=self.api_port,
            log_level="warning",
            access_log=False,
        )
        self.uvicorn_server = uvicorn.Server(config)

        thread = threading.Thread(target=self.uvicorn_server.run, name="outflo-api", daemon=True)
        thread.start()

    def start_frontend(self) -> bool:
        server_js = _find_frontend_server()
        node_exe = _find_node_exe()
        if not server_js or not node_exe:
            return False

        env = os.environ.copy()
        env["PORT"] = str(self.ui_port)
        env["HOSTNAME"] = "127.0.0.1"
        env["NODE_ENV"] = "production"
        env["OUTFLO_INTERNAL_API_URL"] = f"http://127.0.0.1:{self.api_port}"
        env["NEXT_PUBLIC_API_URL"] = f"http://127.0.0.1:{self.api_port}"

        creationflags = getattr(subprocess, "CREATE_NO_WINDOW", 0)
        self.ui_proc = subprocess.Popen(
            [node_exe, str(server_js)],
            cwd=str(server_js.parent),
            env=env,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
            creationflags=creationflags,
        )
        return True

    def stop(self) -> None:
        self._stop_event.set()
        if self.uvicorn_server is not None:
            self.uvicorn_server.should_exit = True
        if self.ui_proc is not None and self.ui_proc.poll() is None:
            try:
                self.ui_proc.terminate()
                self.ui_proc.wait(timeout=5)
            except Exception:
                try:
                    self.ui_proc.kill()
                except Exception:
                    pass


def main() -> int:
    parser = argparse.ArgumentParser(description="Outflo Desktop Application (Powered by SSP)")
    parser.add_argument("--check", action="store_true", help="Verify backend & frontend health then exit")
    parser.add_argument("--no-browser", action="store_true", help="Do not launch desktop browser window")
    parser.add_argument("--api-port", type=int, default=8000)
    parser.add_argument("--ui-port", type=int, default=3000)
    parser.add_argument("--version", action="store_true", help="Print the installed version and exit")
    parser.add_argument("--check-update", action="store_true", help="Check GitHub for a newer release (JSON) and exit")
    parser.add_argument("--update", action="store_true", help="Download and stage the latest release update, then exit")
    parser.add_argument("--no-update-check", action="store_true", help="Skip the automatic startup update check")
    args = parser.parse_args()

    _configure_environment()

    if args.version:
        print(_current_version())
        return 0

    if args.check_update:
        print(json.dumps(_check_latest_release() or {"error": "update check unavailable"}, indent=2))
        return 0

    if args.update:
        if _maybe_self_update(auto_confirm=True):
            return 0
        print("[Outflo] Already up to date (or update unavailable).")
        return 0

    if (
        not args.no_update_check
        and not args.check
        and getattr(sys, "frozen", False)
        and _update_check_due()
    ):
        if _maybe_self_update():
            return 0

    existing_api = _probe_outflo_api("127.0.0.1", args.api_port)
    existing_ui = _wait_http_ok(f"http://127.0.0.1:{args.ui_port}/landing", timeout=1.0) if _is_port_open("127.0.0.1", args.ui_port) else False

    if existing_api and existing_ui:
        api_port = args.api_port
        ui_port = args.ui_port
    else:
        api_port = args.api_port if existing_api else _find_free_port(args.api_port)
        ui_port = _find_free_port(args.ui_port)

    os.environ["OUTFLO_INTERNAL_API_URL"] = f"http://127.0.0.1:{api_port}"
    os.environ["NEXT_PUBLIC_API_URL"] = f"http://127.0.0.1:{api_port}"

    supervisor = DesktopSupervisor(api_port=api_port, ui_port=ui_port)
    atexit.register(supervisor.stop)

    def _handle_signal(_signum, _frame):
        supervisor.stop()
        sys.exit(0)

    signal.signal(signal.SIGINT, _handle_signal)
    if hasattr(signal, "SIGTERM"):
        signal.signal(signal.SIGTERM, _handle_signal)

    if not existing_api:
        supervisor.start_backend()

    api_ok = _wait_http_ok(f"http://127.0.0.1:{api_port}/health", timeout=35.0)
    ready_ok = _wait_http_ok(f"http://127.0.0.1:{api_port}/api/v1/ready", timeout=15.0)

    ui_started = True
    if not (existing_api and existing_ui):
        ui_started = supervisor.start_frontend()

    ui_ok = _wait_http_ok(f"http://127.0.0.1:{ui_port}/landing", timeout=30.0) if ui_started else False

    if args.check:
        report = {
            "app": "Outflo Desktop",
            "powered_by": "SSP",
            "license": "MIT",
            "local_db_path": os.environ.get("LOCAL_DB_PATH"),
            "api_url": f"http://127.0.0.1:{api_port}",
            "ui_url": f"http://127.0.0.1:{ui_port}",
            "reused_existing": bool(existing_api and existing_ui),
            "api_healthy": api_ok,
            "db_ready": ready_ok,
            "ui_healthy": ui_ok,
        }
        print(json.dumps(report, indent=2))
        supervisor.stop()
        return 0 if (api_ok and ready_ok and ui_ok) else 1

    if not api_ok:
        print("[Outflo] Backend failed to start on port", api_port, file=sys.stderr)
        supervisor.stop()
        return 1

    target_url = f"http://127.0.0.1:{ui_port}/app/dashboard" if ui_ok else f"http://127.0.0.1:{api_port}/docs"
    print(f"Outflo Desktop running -> {target_url}")
    print(f"LocalDB persisted at -> {os.environ.get('LOCAL_DB_PATH')}")

    if not args.no_browser:
        browser = _find_desktop_browser()
        if browser:
            data_profile = _app_data_dir() / "browser-profile"
            data_profile.mkdir(parents=True, exist_ok=True)
            launched_at = time.time()
            proc = subprocess.Popen([
                browser,
                f"--app={target_url}",
                "--window-size=1440,920",
                f"--user-data-dir={data_profile}",
            ])
            if not (existing_api and existing_ui):
                proc.wait()
                # If browser delegated immediately to an existing instance (< 3s), keep internal engine running cleanly
                if (time.time() - launched_at) >= 3.0:
                    supervisor.stop()
                    return 0
            else:
                return 0
        else:
            webbrowser.open(target_url)

    if existing_api and existing_ui:
        return 0

    try:
        while not supervisor._stop_event.is_set():
            time.sleep(0.5)
    except KeyboardInterrupt:
        pass
    finally:
        supervisor.stop()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
