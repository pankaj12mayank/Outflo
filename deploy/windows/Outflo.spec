# -*- mode: python ; coding: utf-8 -*-
from PyInstaller.utils.hooks import collect_data_files
from PyInstaller.utils.hooks import collect_submodules

datas = [('M:/GUC/Outflo/build/windows-stage/frontend', 'frontend'), ('M:/GUC/Outflo/build/windows-stage/runtime/node', 'runtime/node')]
hiddenimports = ['app.main', 'app.db.local_store', 'app.db.seed_local', 'app.services.automation_service', 'app.tasks.scheduler', 'aiosmtplib', 'apscheduler', 'email.mime.text', 'email.mime.multipart', 'email_validator', 'bcrypt', 'pydantic_settings', 'uvicorn.logging', 'uvicorn.loops.auto', 'uvicorn.protocols.http.auto', 'uvicorn.lifespan.on']
datas += collect_data_files('reportlab')
datas += collect_data_files('playwright_stealth')
hiddenimports += collect_submodules('app')


a = Analysis(
    ['M:/GUC/Outflo/deploy/windows/outflo_desktop.py'],
    pathex=['M:/GUC/Outflo/apps/backend'],
    binaries=[],
    datas=datas,
    hiddenimports=hiddenimports,
    hookspath=[],
    hooksconfig={},
    runtime_hooks=[],
    excludes=[],
    noarchive=False,
    optimize=0,
)
pyz = PYZ(a.pure)

exe = EXE(
    pyz,
    a.scripts,
    [],
    exclude_binaries=True,
    name='Outflo',
    debug=False,
    bootloader_ignore_signals=False,
    strip=False,
    upx=True,
    console=False,
    disable_windowed_traceback=False,
    argv_emulation=False,
    target_arch=None,
    codesign_identity=None,
    entitlements_file=None,
    icon=['M:/GUC/Outflo/apps/frontend/public/icons/outflo.ico'],
)
coll = COLLECT(
    exe,
    a.binaries,
    a.datas,
    strip=False,
    upx=True,
    upx_exclude=[],
    name='Outflo',
)
