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

Reliability:
  - A Windows Job Object ties every child process (Node frontend + app browser
    window) to this launcher, so nothing is ever left orphaned if the launcher
    exits, crashes or is killed.
  - A single-instance mutex guarantees a double-click never spawns a second
    conflicting backend; it simply focuses the running app instead.
  - Existing-instance detection is based on the API health endpoint (not the
    UI port), so a stale/orphaned frontend can never masquerade as "running".
  - Startup diagnostics are always appended to
    %LOCALAPPDATA%\\Outflo\\logs\\launcher.log and fatal errors are shown in a
    native dialog instead of failing silently.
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


# Keep the Job Object handle alive for the lifetime of the process. Windows
# closes it automatically on exit, which terminates every process in the job.
_KILL_JOB: object = None
_MUTEX_HANDLE: object = None


def _app_data_dir() -> Path:
    base = Path(os.environ.get("LOCALAPPDATA") or Path.home()) / "Outflo"
    base.mkdir(parents=True, exist_ok=True)
    return base


def _launcher_log_path() -> Path:
    return _app_data_dir() / "logs" / "launcher.log"


def _log(message: str) -> None:
    try:
        log_path = _launcher_log_path()
        log_path.parent.mkdir(parents=True, exist_ok=True)
        with open(log_path, "a", encoding="utf-8") as fh:
            fh.write(f"{time.strftime('%Y-%m-%d %H:%M:%S')} | {message}\n")
    except Exception:
        pass


def _ensure_log_streams() -> None:
    """Windowed/no-console launches can have None stdio; redirect to the log."""
    try:
        if sys.stdout is None or sys.stderr is None:
            log_path = _launcher_log_path()
            log_path.parent.mkdir(parents=True, exist_ok=True)
            stream = open(log_path, "a", encoding="utf-8", buffering=1)
            if sys.stdout is None:
                sys.stdout = stream
            if sys.stderr is None:
                sys.stderr = stream
    except Exception:
        pass


def _attach_parent_console() -> bool:
    """For CLI flags in a GUI-subsystem exe, print to the calling terminal."""
    if os.name != "nt":
        return False
    try:
        import ctypes
        if not ctypes.windll.kernel32.AttachConsole(-1):  # ATTACH_PARENT_PROCESS
            return False
        sys.stdout = open("CONOUT$", "w", encoding="utf-8", buffering=1)
        sys.stderr = open("CONOUT$", "w", encoding="utf-8", buffering=1)
        return True
    except Exception:
        return False


def _show_error_dialog(title: str, message: str) -> None:
    if os.name != "nt":
        return
    try:
        import ctypes
        ctypes.windll.user32.MessageBoxW(None, message, title, 0x10)
    except Exception:
        pass


def _hide_console_window_if_owned() -> None:
    """Hide the console Windows created for a double-click, but keep a shell's."""
    if os.name != "nt":
        return
    try:
        import ctypes
        from ctypes import wintypes
        kernel32 = ctypes.windll.kernel32
        arr = (wintypes.DWORD * 4)()
        count = kernel32.GetConsoleProcessList(arr, 4)
        # Only hide when we are the sole process attached (double-click launch).
        if 0 < count <= 1:
            hwnd = kernel32.GetConsoleWindow()
            if hwnd:
                ctypes.windll.user32.ShowWindow(hwnd, 0)  # SW_HIDE
    except Exception:
        pass


def _create_kill_on_close_job():
    """Create a Job Object with KILL_ON_JOB_CLOSE and add this process to it.

    Every child process (Node frontend, Edge/Chrome app window) inherits the
    job. When this launcher exits for any reason the OS terminates them all,
    so no orphan can ever hold a port or stay on screen.
    """
    if os.name != "nt":
        return None
    try:
        import ctypes
        from ctypes import wintypes

        kernel32 = ctypes.WinDLL("kernel32", use_last_error=True)
        kernel32.CreateJobObjectW.restype = wintypes.HANDLE
        kernel32.CreateJobObjectW.argtypes = [wintypes.LPVOID, wintypes.LPCWSTR]
        kernel32.SetInformationJobObject.restype = wintypes.BOOL
        kernel32.SetInformationJobObject.argtypes = [
            wintypes.HANDLE, ctypes.c_int, wintypes.LPVOID, wintypes.DWORD,
        ]
        kernel32.GetCurrentProcess.restype = wintypes.HANDLE
        kernel32.AssignProcessToJobObject.restype = wintypes.BOOL
        kernel32.AssignProcessToJobObject.argtypes = [wintypes.HANDLE, wintypes.HANDLE]
        kernel32.CloseHandle.argtypes = [wintypes.HANDLE]

        class _BASIC(ctypes.Structure):
            _fields_ = [
                ("PerProcessUserTimeLimit", ctypes.c_longlong),
                ("PerJobUserTimeLimit", ctypes.c_longlong),
                ("LimitFlags", wintypes.DWORD),
                ("MinimumWorkingSetSize", ctypes.c_size_t),
                ("MaximumWorkingSetSize", ctypes.c_size_t),
                ("ActiveProcessLimit", wintypes.DWORD),
                ("Affinity", ctypes.c_size_t),
                ("PriorityClass", wintypes.DWORD),
                ("SchedulingClass", wintypes.DWORD),
            ]

        class _IO(ctypes.Structure):
            _fields_ = [
                ("ReadOperationCount", ctypes.c_ulonglong),
                ("WriteOperationCount", ctypes.c_ulonglong),
                ("OtherOperationCount", ctypes.c_ulonglong),
                ("ReadTransferCount", ctypes.c_ulonglong),
                ("WriteTransferCount", ctypes.c_ulonglong),
                ("OtherTransferCount", ctypes.c_ulonglong),
            ]

        class _EXTENDED(ctypes.Structure):
            _fields_ = [
                ("BasicLimitInformation", _BASIC),
                ("IoInfo", _IO),
                ("ProcessMemoryLimit", ctypes.c_size_t),
                ("JobMemoryLimit", ctypes.c_size_t),
                ("PeakProcessMemoryUsed", ctypes.c_size_t),
                ("PeakJobMemoryUsed", ctypes.c_size_t),
            ]

        job = kernel32.CreateJobObjectW(None, None)
        if not job:
            _log(f"Job Object create failed: {ctypes.get_last_error()}")
            return None
        info = _EXTENDED()
        info.BasicLimitInformation.LimitFlags = 0x2000  # JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE
        if not kernel32.SetInformationJobObject(job, 9, ctypes.byref(info), ctypes.sizeof(info)):
            _log(f"Job Object SetInformation failed: {ctypes.get_last_error()}")
            kernel32.CloseHandle(job)
            return None
        if not kernel32.AssignProcessToJobObject(job, kernel32.GetCurrentProcess()):
            _log(f"Job Object AssignProcess failed: {ctypes.get_last_error()}")
            kernel32.CloseHandle(job)
            return None
        _log("Job Object created (children tied to launcher lifetime)")
        return job
    except Exception as exc:
        _log(f"Job Object unavailable: {exc}")
        return None


def _acquire_single_instance_mutex():
    """Return ('ok', handle) for the first instance or ('exists', None)."""
    if os.name != "nt":
        return "ok", None
    try:
        import ctypes
        from ctypes import wintypes
        kernel32 = ctypes.WinDLL("kernel32", use_last_error=True)
        kernel32.CreateMutexW.restype = wintypes.HANDLE
        kernel32.CreateMutexW.argtypes = [wintypes.LPVOID, wintypes.BOOL, wintypes.LPCWSTR]
        kernel32.CloseHandle.argtypes = [wintypes.HANDLE]
        handle = kernel32.CreateMutexW(None, False, "Local\\OutfloDesktopLauncher")
        last_error = ctypes.get_last_error()
        if not handle:
            return "ok", None
        if last_error == 183:  # ERROR_ALREADY_EXISTS
            kernel32.CloseHandle(handle)
            return "exists", None
        return "ok", handle
    except Exception:
        return "ok", None


def _instance_file() -> Path:
    return _app_data_dir() / "instance.json"


def _save_instance(api_port: int, ui_port: int) -> None:
    try:
        _instance_file().write_text(
            json.dumps({"api_port": api_port, "ui_port": ui_port, "pid": os.getpid()}),
            encoding="utf-8",
        )
    except Exception:
        pass


def _load_instance() -> Optional[dict]:
    try:
        data = json.loads(_instance_file().read_text(encoding="utf-8"))
        if isinstance(data, dict) and data.get("api_port"):
            return data
    except Exception:
        pass
    return None


def _clear_instance() -> None:
    try:
        _instance_file().unlink(missing_ok=True)
    except Exception:
        pass


def _port_owner_pid(port: int) -> Optional[int]:
    if os.name != "nt":
        return None
    try:
        out = subprocess.run(
            ["netstat", "-ano", "-p", "TCP"],
            capture_output=True, text=True, timeout=5,
            creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
        ).stdout
        for line in out.splitlines():
            parts = line.split()
            if len(parts) >= 5 and parts[0].upper().startswith("TCP"):
                local, state, pid = parts[1], parts[3].upper(), parts[-1]
                if local.endswith(f":{port}") and state == "LISTENING" and pid.isdigit():
                    return int(pid)
    except Exception:
        pass
    return None


def _kill_pid(pid: int) -> None:
    if os.name != "nt" or pid <= 0:
        return
    try:
        subprocess.run(
            ["taskkill", "/PID", str(pid), "/T", "/F"],
            capture_output=True, text=True, timeout=5,
            creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
        )
    except Exception:
        pass


def _cleanup_orphans(ui_port: int) -> None:
    """Kill leftovers from a crashed/closed previous run (no live API)."""
    if os.name != "nt":
        return
    pid = _port_owner_pid(ui_port)
    if pid and pid != os.getpid():
        _log(f"Reclaiming orphaned process on UI port {ui_port} (pid {pid})")
        _kill_pid(pid)

    server_js = _find_frontend_server()
    profile = str(_app_data_dir() / "browser-profile")
    srv = str(server_js) if server_js else ""
    if not srv:
        return
    # Kill orphaned bundled Node frontends and orphaned app-profile browsers.
    srv_ps = srv.replace("'", "''").lower()
    prof_ps = profile.replace("'", "''").lower()
    ps = (
        "$srv = '" + srv_ps + "'; $prof = '" + prof_ps + "'; "
        "Get-CimInstance Win32_Process -Filter \"Name='node.exe' OR Name='msedge.exe' OR Name='chrome.exe'\" | "
        "ForEach-Object { $cl = ([string]$_.CommandLine).ToLower(); "
        "if ($cl -and ($cl.Contains($srv) -or $cl.Contains($prof))) { "
        "Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue } }"
    )
    try:
        subprocess.run(
            ["powershell", "-NoProfile", "-ExecutionPolicy", "Bypass", "-Command", ps],
            capture_output=True, text=True, timeout=15,
            creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
        )
    except Exception:
        pass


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
    # Bundled backend modules live inside the PyInstaller archive.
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


def _open_browser_window(url: str) -> Optional[subprocess.Popen]:
    """Open the app in a dedicated browser app window. Returns the process or None."""
    browser = _find_desktop_browser()
    if browser:
        data_profile = _app_data_dir() / "browser-profile"
        data_profile.mkdir(parents=True, exist_ok=True)
        try:
            return subprocess.Popen([
                browser,
                f"--app={url}",
                "--window-size=1440,920",
                f"--user-data-dir={data_profile}",
                "--no-first-run",
                "--no-default-browser-check",
            ])
        except Exception as exc:
            _log(f"Browser launch failed, falling back to system browser: {exc}")
    try:
        webbrowser.open(url)
    except Exception as exc:
        _log(f"System browser open failed: {exc}")
    return None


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
    os.environ.setdefault("OUTFLO_LOG_DIR", str(data_dir / "logs"))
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
            _log(f"Frontend start failed: server_js={server_js} node_exe={node_exe}")
            return False

        env = os.environ.copy()
        env["PORT"] = str(self.ui_port)
        env["HOSTNAME"] = "127.0.0.1"
        env["NODE_ENV"] = "production"
        env["OUTFLO_INTERNAL_API_URL"] = f"http://127.0.0.1:{self.api_port}"
        env["NEXT_PUBLIC_API_URL"] = f"http://127.0.0.1:{self.api_port}"

        creationflags = getattr(subprocess, "CREATE_NO_WINDOW", 0)
        try:
            self.ui_proc = subprocess.Popen(
                [node_exe, str(server_js)],
                cwd=str(server_js.parent),
                env=env,
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
                creationflags=creationflags,
            )
        except Exception as exc:
            _log(f"Frontend spawn failed: {exc}")
            return False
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


def _open_existing_instance(args) -> bool:
    """Wait for a running instance and open its app window. Returns True if opened."""
    info = _load_instance() or {}
    ui_port = info.get("ui_port") or args.ui_port
    api_port = info.get("api_port") or args.api_port
    deadline = time.time() + 20.0
    while time.time() < deadline:
        if _probe_outflo_api("127.0.0.1", int(api_port)) and _wait_http_ok(
            f"http://127.0.0.1:{int(ui_port)}/landing", timeout=1.0
        ):
            _log(f"Reusing running instance (api {api_port}, ui {ui_port})")
            url = f"http://127.0.0.1:{int(ui_port)}/app/dashboard"
            if not args.no_browser:
                _open_browser_window(url)
            print(f"Outflo is already running -> {url}")
            return True
        time.sleep(0.5)
    return False


def _run() -> int:
    global _KILL_JOB, _MUTEX_HANDLE
    _ensure_log_streams()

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

    # The packaged app uses the Windows GUI subsystem (no console window).
    # CLI invocations from cmd/PowerShell re-attach to the parent terminal.
    if args.check or args.version or args.check_update or args.update:
        _attach_parent_console()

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

    # Hide the console window for a normal double-click launch (keep it for CLI).
    if not args.check and not args.version and not args.check_update and not args.update and not args.no_browser:
        _hide_console_window_if_owned()

    _log(f"Launcher start (version {_current_version()}, api {args.api_port}, ui {args.ui_port})")

    # Tie all child processes to this launcher so none can outlive it.
    _KILL_JOB = _create_kill_on_close_job()

    existing_api = False
    existing_api_port = 0

    if not args.check:
        # Single-instance guard: a second launch just focuses the running app.
        mutex_state, handle = _acquire_single_instance_mutex()
        if mutex_state == "exists":
            if _open_existing_instance(args):
                return 0
            _log("Another instance holds the launcher mutex but did not answer; continuing")
        else:
            _MUTEX_HANDLE = handle

        # Existing-instance detection is based on the API, never the UI port.
        inst = _load_instance()
        instance_api_port = int(inst.get("api_port") or 0) if inst else 0
        if instance_api_port and _probe_outflo_api("127.0.0.1", instance_api_port):
            existing_api = True
            existing_api_port = instance_api_port
        elif _probe_outflo_api("127.0.0.1", args.api_port):
            existing_api = True
            existing_api_port = args.api_port

        if existing_api:
            if _open_existing_instance(args):
                return 0
            # API answers but frontend is gone: fall through to a clean local start.
            _log("Existing API answered but UI was not reachable; starting fresh")

        # No live backend: clean up anything a previous run may have left behind.
        _cleanup_orphans(args.ui_port)

    # --check is an isolated self-test: never reuse or disturb a running instance.
    api_port = existing_api_port if existing_api else _find_free_port(args.api_port)
    ui_port = _find_free_port(args.ui_port)

    os.environ["OUTFLO_INTERNAL_API_URL"] = f"http://127.0.0.1:{api_port}"
    os.environ["NEXT_PUBLIC_API_URL"] = f"http://127.0.0.1:{api_port}"

    supervisor = DesktopSupervisor(api_port=api_port, ui_port=ui_port)
    atexit.register(supervisor.stop)
    atexit.register(_clear_instance)

    def _handle_signal(_signum, _frame):
        supervisor.stop()
        _clear_instance()
        sys.exit(0)

    signal.signal(signal.SIGINT, _handle_signal)
    if hasattr(signal, "SIGTERM"):
        signal.signal(signal.SIGTERM, _handle_signal)

    if not existing_api:
        supervisor.start_backend()

    api_ok = _wait_http_ok(f"http://127.0.0.1:{api_port}/health", timeout=35.0)
    ready_ok = _wait_http_ok(f"http://127.0.0.1:{api_port}/api/v1/ready", timeout=15.0)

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
            "reused_existing": bool(existing_api),
            "api_healthy": api_ok,
            "db_ready": ready_ok,
            "ui_healthy": ui_ok,
        }
        report_json = json.dumps(report, indent=2)
        print(report_json)
        _log("Check report: " + json.dumps(report))
        supervisor.stop()
        _clear_instance()
        return 0 if (api_ok and ready_ok and ui_ok) else 1

    if not api_ok:
        msg = f"Outflo backend failed to start on port {api_port}. See {_launcher_log_path()}"
        _log(msg)
        print("[Outflo] " + msg, file=sys.stderr)
        _show_error_dialog("Outflo failed to start", msg)
        supervisor.stop()
        _clear_instance()
        return 1

    if not ui_ok:
        msg = f"Outflo interface failed to start on port {ui_port}. See {_launcher_log_path()}"
        _log(msg)
        print("[Outflo] " + msg, file=sys.stderr)
        _show_error_dialog("Outflo failed to start", msg)
        supervisor.stop()
        _clear_instance()
        return 1

    _save_instance(api_port, ui_port)
    target_url = f"http://127.0.0.1:{ui_port}/app/dashboard"
    print(f"Outflo Desktop running -> {target_url}")
    print(f"LocalDB persisted at -> {os.environ.get('LOCAL_DB_PATH')}")
    _log(f"Services ready: api {api_port}, ui {ui_port} -> {target_url}")

    if not args.no_browser:
        launched_at = time.time()
        proc = _open_browser_window(target_url)
        if proc is not None:
            # Anchor the app lifetime to the app window; if the browser handed
            # off to an existing window immediately (< 3s), keep serving.
            try:
                proc.wait()
            except Exception:
                pass
            if (time.time() - launched_at) >= 3.0:
                supervisor.stop()
                _clear_instance()
                _log("App window closed; launcher stopping")
                return 0
            _log("Browser delegated to an existing window; keeping servers alive")

    try:
        while not supervisor._stop_event.is_set():
            time.sleep(0.5)
    except KeyboardInterrupt:
        pass
    finally:
        supervisor.stop()
        _clear_instance()
    return 0


def main() -> int:
    try:
        return _run()
    except SystemExit:
        raise
    except KeyboardInterrupt:
        return 0
    except Exception as exc:
        import traceback
        tb = traceback.format_exc()
        _log("FATAL: " + tb)
        message = (
            "Outflo could not start due to an unexpected error.\n\n"
            f"{exc}\n\n"
            f"Diagnostics were written to:\n{_launcher_log_path()}"
        )
        _show_error_dialog("Outflo failed to start", message)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
