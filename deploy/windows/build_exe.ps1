<#
.SYNOPSIS
  Build Outflo Local Windows Desktop Executable (Outflo.exe) + PWA Standalone Bundle
  Powered by SSP • MIT Licensed
#>
param(
  [switch]$SkipFrontendBuild
)

$ErrorActionPreference = "Stop"

# Native tools (npm, PyInstaller, Outflo.exe) write progress logs to stderr.
# Windows PowerShell 5.1 turns redirected stderr into a terminating error when
# ErrorActionPreference is "Stop", so run them with a local "Continue" and
# validate their exit code explicitly instead.
function Invoke-Native {
  param(
    [scriptblock]$Command,
    [string]$FailureMessage
  )
  $PreviousPreference = $ErrorActionPreference
  $ErrorActionPreference = "Continue"
  try {
    & $Command 2>&1 | ForEach-Object { Write-Host "$_" }
  } finally {
    $ErrorActionPreference = $PreviousPreference
  }
  if ($LASTEXITCODE -ne 0) { throw $FailureMessage }
}

$Root = (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path
$FrontendDir = Join-Path $Root "apps\frontend"
$BackendDir = Join-Path $Root "apps\backend"
$StageDir = Join-Path $Root "build\windows-stage"
$DistDir = Join-Path $Root "dist"

Write-Host "==> [1/5] Preparing staging directory: $StageDir"
if (Test-Path $StageDir) { Remove-Item -Recurse -Force $StageDir }
New-Item -ItemType Directory -Force -Path $StageDir | Out-Null

if (-not $SkipFrontendBuild) {
  Write-Host "==> [2/5] Building Next.js standalone PWA frontend (internal single-origin proxy mode)..."
  Push-Location $FrontendDir
  try {
    $env:NEXT_PUBLIC_USE_INTERNAL_PROXY = "1"
    $env:NEXT_PUBLIC_API_URL = ""
    Invoke-Native { npm run build } "Frontend build failed"
  } finally {
    Remove-Item Env:NEXT_PUBLIC_USE_INTERNAL_PROXY -ErrorAction SilentlyContinue
    Remove-Item Env:NEXT_PUBLIC_API_URL -ErrorAction SilentlyContinue
    Pop-Location
  }
}

$StandaloneRoot = Join-Path $FrontendDir ".next\standalone"
if (-not (Test-Path $StandaloneRoot)) {
  throw "Next.js standalone output missing at $StandaloneRoot (ensure next.config.js has output: 'standalone')."
}

Write-Host "==> [3/5] Staging standalone frontend, static assets, and Node runtime..."
$FrontendStage = Join-Path $StageDir "frontend"
New-Item -ItemType Directory -Force -Path $FrontendStage | Out-Null

# Handle monorepo nested vs flat standalone layout cleanly
$NestedFrontend = Join-Path $StandaloneRoot "apps\frontend"
if (Test-Path (Join-Path $NestedFrontend "server.js")) {
  Copy-Item -Recurse -Force (Join-Path $NestedFrontend "*") $FrontendStage
  $StandaloneNodeModules = Join-Path $StandaloneRoot "node_modules"
  if (Test-Path $StandaloneNodeModules) {
    Copy-Item -Recurse -Force $StandaloneNodeModules (Join-Path $FrontendStage "node_modules")
  }
} else {
  Copy-Item -Recurse -Force (Join-Path $StandaloneRoot "*") $FrontendStage
}

$NextStaticSrc = Join-Path $FrontendDir ".next\static"
$NextStaticDst = Join-Path $FrontendStage ".next\static"
if (Test-Path $NextStaticSrc) {
  if (Test-Path $NextStaticDst) { Remove-Item -Recurse -Force $NextStaticDst }
  New-Item -ItemType Directory -Force -Path $NextStaticDst | Out-Null
  Copy-Item -Recurse -Force (Join-Path $NextStaticSrc "*") $NextStaticDst
}

$PublicSrc = Join-Path $FrontendDir "public"
$PublicDst = Join-Path $FrontendStage "public"
if (Test-Path $PublicSrc) {
  if (Test-Path $PublicDst) { Remove-Item -Recurse -Force $PublicDst }
  New-Item -ItemType Directory -Force -Path $PublicDst | Out-Null
  Copy-Item -Recurse -Force (Join-Path $PublicSrc "*") $PublicDst
}

# Bake the release version so the desktop launcher can check GitHub for updates.
$AppVersion = if ($env:OUTFLO_VERSION) {
  $env:OUTFLO_VERSION
} else {
  (Get-Content (Join-Path $Root "package.json") -Raw | ConvertFrom-Json).version
}
$AppVersion = "$AppVersion".Trim().TrimStart("v")
$VersionJson = @{ version = $AppVersion; built_at = (Get-Date).ToUniversalTime().ToString("o") } | ConvertTo-Json
# No BOM: json.loads() rejects a leading BOM and the updater would misread the version.
[System.IO.File]::WriteAllText(
  (Join-Path $FrontendStage "version.json"),
  $VersionJson,
  (New-Object System.Text.UTF8Encoding($false))
)
Write-Host "    Version baked into bundle: $AppVersion"

$NodeExe = (Get-Command node).Source
$RuntimeNodeDir = Join-Path $StageDir "runtime\node"
New-Item -ItemType Directory -Force -Path $RuntimeNodeDir | Out-Null
Copy-Item -Force $NodeExe (Join-Path $RuntimeNodeDir "node.exe")

Write-Host "==> [4/5] Compiling Outflo.exe with PyInstaller..."
$LauncherPy = Join-Path $PSScriptRoot "outflo_desktop.py"
$IconIco = Join-Path $FrontendDir "public\icons\outflo.ico"

Push-Location $Root
try {
  Invoke-Native {
    python -m PyInstaller `
      --noconfirm `
      --clean `
      --onedir `
      --noconsole `
      --name "Outflo" `
      --icon "$IconIco" `
      --paths $BackendDir `
      --add-data "$FrontendStage;frontend" `
      --add-data "$RuntimeNodeDir;runtime\node" `
      --hidden-import "app.main" `
      --hidden-import "app.db.local_store" `
      --hidden-import "app.db.seed_local" `
      --hidden-import "app.services.automation_service" `
      --hidden-import "app.tasks.scheduler" `
      --hidden-import "aiosmtplib" `
      --hidden-import "apscheduler" `
      --hidden-import "email.mime.text" `
      --hidden-import "email.mime.multipart" `
      --hidden-import "email_validator" `
      --hidden-import "bcrypt" `
      --hidden-import "pydantic_settings" `
      --hidden-import "uvicorn.logging" `
      --hidden-import "uvicorn.loops.auto" `
      --hidden-import "uvicorn.protocols.http.auto" `
      --hidden-import "uvicorn.lifespan.on" `
      --collect-submodules "app" `
      --collect-data "reportlab" `
      --collect-data "playwright_stealth" `
      --distpath $DistDir `
      --workpath (Join-Path $Root "build\pyinstaller-work") `
      --specpath $PSScriptRoot `
      $LauncherPy
  } "PyInstaller build failed"
} finally {
  Pop-Location
}

$ExePath = Join-Path $DistDir "Outflo\Outflo.exe"
if (-not (Test-Path $ExePath)) {
  throw "Expected executable not found at $ExePath"
}

Write-Host "==> [5/5] Self-testing built executable: $ExePath --check"
Invoke-Native { & $ExePath --check } "Outflo.exe --check self-verification failed!"

$ZipPath = Join-Path $DistDir "Outflo-Windows-x64.zip"
$ShaPath = "$ZipPath.sha256"
Add-Type -AssemblyName System.IO.Compression.FileSystem
$ZipOk = $false
for ($Attempt = 1; $Attempt -le 3 -and -not $ZipOk; $Attempt++) {
  Start-Sleep -Seconds 2
  if (Test-Path $ZipPath) { Remove-Item $ZipPath -Force -ErrorAction SilentlyContinue }
  try {
    Compress-Archive -Path "$DistDir\Outflo\*" -DestinationPath $ZipPath -Force -ErrorAction Stop
    $VerifyZip = [System.IO.Compression.ZipFile]::OpenRead($ZipPath)
    $HasBaseLib = @($VerifyZip.Entries | Where-Object { $_.FullName -like "*_internal\base_library.zip" }).Count -gt 0
    $VerifyZip.Dispose()
    if ($HasBaseLib) { $ZipOk = $true }
    else { Write-Host "  ZIP retry $Attempt - missing _internal\base_library.zip" }
  } catch {
    Write-Host "  ZIP retry $Attempt failed: $($_.Exception.Message)"
  }
}
if (-not $ZipOk) { throw "Failed to build a complete + integrity-checked zip at $ZipPath" }
$Hash = (Get-FileHash -Path $ZipPath -Algorithm SHA256).Hash.ToLowerInvariant()
Set-Content -Path $ShaPath -Value "$Hash  Outflo-Windows-x64.zip" -Encoding Ascii

Write-Host ""
Write-Host "SUCCESS: Windows desktop package built & verified at $ExePath"
Write-Host "INSTALLER: $ZipPath (SHA256: $Hash)"
