"""Installieren, Aktualisieren und Entfernen von MultiChat (nur Windows).

Die Setup-Datei ist dieselbe EXE unter dem Namen MultiChat-Setup.exe.
"""
import ctypes
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.request
from pathlib import Path

import obs
from sprache import tr

VERSION = "2.1.0"
REPO = "Backofenkartoffell/MultiChat"
ASSET = "MultiChat-Setup.exe"
UNINSTALL_KEY = r"Software\Microsoft\Windows\CurrentVersion\Uninstall\MultiChat"
MAX_SIZE = 200_000_000


def frozen():
    return bool(getattr(sys, "frozen", False))


def default_dir():
    return Path(os.environ["LOCALAPPDATA"]) / "Programs" / "MultiChat"


def message(text, error=False):
    ctypes.windll.user32.MessageBoxW(None, text, "MultiChat", 0x40010 if error else 0x40040)


def _spawn(args):
    # Ohne RESET_ENVIRONMENT wuerde die neue EXE die entpackten Dateien der alten benutzen.
    env = {k: v for k, v in os.environ.items() if not k.startswith("_PYI")}
    env["PYINSTALLER_RESET_ENVIRONMENT"] = "1"
    subprocess.Popen(args, env=env, cwd=tempfile.gettempdir(), close_fds=True)


# ---------- Updates ----------

def _get(url, timeout=20):
    return urllib.request.urlopen(urllib.request.Request(
        url, headers={"User-Agent": "MultiChat", "Accept": "application/vnd.github+json"}), timeout=timeout)


def _version(text):
    m = re.fullmatch(r"v?(\d+)\.(\d+)\.(\d+)", str(text))
    return tuple(map(int, m.groups())) if m else None


def find_update():
    """Neueste Version auf GitHub, oder None wenn diese hier aktuell ist."""
    try:
        with _get(f"https://api.github.com/repos/{REPO}/releases/latest") as r:
            d = json.load(r)
    except urllib.error.HTTPError as e:
        if e.code == 404:
            return None
        raise OSError(tr("GitHub antwortet mit Fehler {0}", e.code))
    new = _version(d.get("tag_name"))
    if not new or new <= _version(VERSION):
        return None
    for a in d.get("assets", []):
        url, digest = str(a.get("browser_download_url")), str(a.get("digest"))
        if (a.get("name") == ASSET and re.fullmatch(r"sha256:[0-9a-f]{64}", digest)
                and url.startswith(f"https://github.com/{REPO}/releases/download/")):
            return {"version": ".".join(map(str, new)), "url": url, "sha256": digest[7:]}
    return None


def start_update(update, show=True):
    """Laedt die neue Version, prueft sie und startet deren Setup. Danach muss sich die App beenden."""
    if not getattr(sys, "frozen", False):
        raise OSError(tr("Updates gehen nur in der EXE. Im Quellcode bitte 'git pull' benutzen."))
    path = Path(tempfile.mkdtemp(prefix="multichat-")) / ASSET
    h, size = hashlib.sha256(), 0
    with _get(update["url"], 60) as r, open(path, "wb") as f:
        while chunk := r.read(1 << 16):
            size += len(chunk)
            if size > MAX_SIZE:
                raise OSError(tr("Update-Datei ist unerwartet groß"))
            h.update(chunk)
            f.write(chunk)
    if h.hexdigest() != update["sha256"]:
        shutil.rmtree(path.parent, ignore_errors=True)
        raise OSError(tr("Update-Datei ist beschädigt und wurde verworfen"))
    _spawn([str(path), "--install", "--update", "--ziel", str(Path(sys.executable).parent),
            *([] if show else ["--still"])])


# ---------- Installation ----------

SHORTCUTS = r"""
$ErrorActionPreference = 'Stop'
$s = New-Object -ComObject WScript.Shell
foreach ($d in 'Programs', 'Desktop') {
  $l = $s.CreateShortcut((Join-Path ([Environment]::GetFolderPath($d)) 'MultiChat.lnk'))
  $l.TargetPath = $env:MC_EXE; $l.WorkingDirectory = $env:MC_DIR; $l.Description = 'Read and moderate Twitch and Kick chat'
  $l.Save()
}
"""
REMOVE_SHORTCUTS = r"""
$s = New-Object -ComObject WScript.Shell
foreach ($d in 'Programs', 'Desktop') {
  $p = Join-Path ([Environment]::GetFolderPath($d)) 'MultiChat.lnk'
  if ((Test-Path -LiteralPath $p) -and $s.CreateShortcut($p).TargetPath -eq $env:MC_EXE) { Remove-Item -LiteralPath $p }
}
"""


def _powershell(script, exe):
    ps = Path(os.environ["SystemRoot"]) / "System32/WindowsPowerShell/v1.0/powershell.exe"
    subprocess.run([str(ps), "-NoProfile", "-NonInteractive", "-Command", script], check=True,
                   capture_output=True, timeout=60,
                   creationflags=subprocess.CREATE_NO_WINDOW, env={**os.environ, "MC_EXE": str(exe), "MC_DIR": str(exe.parent)})


def _quit_running(port):
    """Bittet eine laufende App, sich zu beenden."""
    try:
        urllib.request.urlopen(urllib.request.Request(
            f"http://localhost:{port}/api/quit", data=b"{}", headers={"X-MultiChat": "1"}), timeout=5).read()
    except OSError:
        pass


def install(target, update, port, shortcuts=True, show=True):
    target = Path(target) if target else default_dir()
    exe, src = target / "MultiChat.exe", Path(sys.executable)
    target.mkdir(parents=True, exist_ok=True)
    tmp = target / "MultiChat.neu"
    shutil.copyfile(src, tmp)
    _quit_running(port)
    for attempt in range(60):  # die alte EXE ist gesperrt, bis sie sich beendet hat
        try:
            os.replace(tmp, exe)
            break
        except PermissionError:
            _quit_running(port)  # das OBS-Plugin koennte sie inzwischen neu gestartet haben
            if attempt == 59:
                tmp.unlink(missing_ok=True)
                raise OSError(tr("MultiChat läuft noch. Bitte das Fenster schließen und Setup nochmal starten."))
            time.sleep(0.5)
    if target.resolve() == default_dir().resolve():
        import winreg
        with winreg.CreateKey(winreg.HKEY_CURRENT_USER, UNINSTALL_KEY) as k:
            for name, value in (("DisplayName", "MultiChat"), ("DisplayVersion", VERSION),
                                ("Publisher", REPO.split("/")[0]), ("DisplayIcon", str(exe)),
                                ("InstallLocation", str(target)),
                                ("UninstallString", f'"{exe}" --uninstall')):
                winreg.SetValueEx(k, name, 0, winreg.REG_SZ, value)
            for name in ("NoModify", "NoRepair"):
                winreg.SetValueEx(k, name, 0, winreg.REG_DWORD, 1)
        if shortcuts and not update:  # bei Updates geloeschte Verknuepfungen nicht wieder anlegen
            _powershell(SHORTCUTS, exe)
    if show:  # sonst startet das OBS-Plugin MultiChat selbst wieder
        _spawn([str(exe)])


def installed_version():
    import winreg
    try:
        with winreg.OpenKey(winreg.HKEY_CURRENT_USER, UNINSTALL_KEY) as k:
            found = winreg.QueryValueEx(k, "DisplayVersion")[0]
        return _version(found) if (default_dir() / "MultiChat.exe").is_file() else None
    except OSError:
        return None


def install_for_obs(port):
    """MultiChat-OBS-Setup.exe: das Plugin und, falls noetig, MultiChat selbst ohne Verknuepfungen."""
    obs.check()
    have = installed_version()
    if not have or have < _version(VERSION):
        install(None, False, port, shortcuts=False, show=False)
    obs.install()
    message(tr("Fertig. Starte OBS neu, dann erscheint MultiChat dort als eigenes Fenster.\n\nSpäter findest du es im Menü „Docks“."))


def uninstall(port):
    exe = Path(sys.executable)
    if exe.parent.resolve() != default_dir().resolve():
        raise OSError(tr("Diese MultiChat.exe ist nicht installiert. Zum Entfernen einfach löschen."))
    if ctypes.windll.user32.MessageBoxW(
            None, tr("MultiChat mit allen Einstellungen und Anmeldungen entfernen?"), "MultiChat", 0x40124) != 6:
        return
    import winreg
    _quit_running(port)
    _powershell(REMOVE_SHORTCUTS, exe)
    obs.remove()
    try:
        winreg.DeleteKey(winreg.HKEY_CURRENT_USER, UNINSTALL_KEY)
    except FileNotFoundError:
        pass
    for name in ("daten.json", "daten.unlesbar"):
        (exe.parent / name).unlink(missing_ok=True)
    # Eine laufende EXE kann sich nicht selbst loeschen, das uebernimmt cmd kurz danach.
    # rmdir ohne /s: fremde Dateien im Ordner bleiben erhalten.
    subprocess.Popen('cmd /d /c "ping -n 5 127.0.0.1 >nul & del /q "%MC_EXE%" & rmdir "%MC_DIR%""',
                     env={**os.environ, "MC_EXE": str(exe), "MC_DIR": str(exe.parent)},
                     cwd=tempfile.gettempdir(), creationflags=subprocess.CREATE_NO_WINDOW)


def handle(argv, port):
    """Fuehrt Setup-Aufgaben aus. True, wenn die App danach nicht starten soll."""
    if not getattr(sys, "frozen", False):
        return False
    is_setup = Path(sys.executable).stem.lower().startswith(("multichat-setup", "multichat-obs-setup"))
    if not is_setup and not {"--install", "--uninstall", "--nur-obs"} & set(argv):
        return False
    try:
        if "--uninstall" in argv:
            uninstall(port)
        elif Path(sys.executable).stem.lower().startswith("multichat-obs-setup") or "--nur-obs" in argv:
            install_for_obs(port)
        else:
            target = argv[argv.index("--ziel") + 1] if "--ziel" in argv else None
            install(target, "--update" in argv, port, show="--still" not in argv)
    except (OSError, IndexError, subprocess.SubprocessError) as e:
        message(tr("Das hat nicht geklappt: {0}", e), error=True)
    return True
