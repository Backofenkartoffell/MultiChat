"""Updates unter macOS: geprueftes Archiv von GitHub, die App wird an ihrem Platz ausgetauscht."""
import hashlib
import json
import os
import platform
import re
import shutil
import subprocess
import sys
import tempfile
import urllib.error
import urllib.request
from pathlib import Path

from sprache import tr
from version import REPO, VERSION

ASSET = f"MultiChat-{{}}-mac-{'apple' if platform.machine() == 'arm64' else 'intel'}.zip"
MAX_SIZE = 200_000_000


def frozen():
    return bool(getattr(sys, "frozen", False))


def bundle():
    """Ordner der App, z. B. /Applications/MultiChat.app"""
    return next((p for p in Path(sys.executable).parents if p.suffix == ".app"), None)


def handle(_argv, _port):
    return False


def message(text, error=False):
    print(text)
    # Text als Argument uebergeben, nie in das Skript einsetzen
    script = 'on run a\ndisplay dialog (item 1 of a) with title "MultiChat" buttons {"OK"} default button 1 with icon ' + ("stop" if error else "note") + "\nend run"
    subprocess.run(["/usr/bin/osascript", "-e", script, text], capture_output=True)


def _get(url, timeout=20):
    return urllib.request.urlopen(urllib.request.Request(
        url, headers={"User-Agent": "MultiChat", "Accept": "application/vnd.github+json"}), timeout=timeout)


def _version(text):
    m = re.fullmatch(r"v?(\d+)\.(\d+)\.(\d+)", str(text))
    return tuple(map(int, m.groups())) if m else None


def find_update():
    """Neueste Version auf GitHub, oder None wenn diese hier aktuell ist."""
    if not frozen():
        return None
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
    name = ASSET.format(".".join(map(str, new)))
    for a in d.get("assets", []):
        url, digest = str(a.get("browser_download_url")), str(a.get("digest"))
        if (a.get("name") == name and re.fullmatch(r"sha256:[0-9a-f]{64}", digest)
                and url.startswith(f"https://github.com/{REPO}/releases/download/")):
            return {"version": ".".join(map(str, new)), "url": url, "sha256": digest[7:]}
    return None


def relaunch(app):
    """Oeffnet die App, sobald sich diese hier beendet hat. Kurz nach dem Ende haelt macOS sie manchmal noch fuer offen
    und startet dann nichts, darum bis sie wirklich laeuft."""
    script = '''while kill -0 "$1" 2>/dev/null; do sleep 0.3; done
for i in 1 2 3 4 5 6 7 8; do
  sleep 1; /usr/bin/open "$2"; echo "Versuch $i: $?"; sleep 2
  /usr/bin/pgrep -f "$2/Contents/MacOS/" && exit
done'''
    with open(Path(tempfile.gettempdir()) / "multichat-neustart.txt", "w") as log:
        subprocess.Popen(["/bin/sh", "-c", script, "sh", str(os.getpid()), str(app)],
                         start_new_session=True, stdin=subprocess.DEVNULL, stdout=log, stderr=log)


def start_update(update, _show=True):
    """Laedt und prueft die neue Fassung, tauscht die App aus und startet sie. Danach muss sich diese hier beenden."""
    app = bundle()
    if not app:
        raise OSError(tr("Updates gehen nur in der EXE. Im Quellcode bitte 'git pull' benutzen."))
    # Direkt aus "Downloads" gestartet, laeuft die App an einem versteckten, schreibgeschuetzten Ort
    if "/AppTranslocation/" in str(app) or not os.access(app.parent, os.W_OK):
        raise OSError(tr("Zieh MultiChat zuerst in den Ordner „Programme“ und öffne es von dort."))
    work = Path(tempfile.mkdtemp(prefix="multichat-"))
    try:
        path, h, size = work / "neu.zip", hashlib.sha256(), 0
        with _get(update["url"], 60) as r, open(path, "wb") as f:
            while chunk := r.read(1 << 16):
                size += len(chunk)
                if size > MAX_SIZE:
                    raise OSError(tr("Update-Datei ist unerwartet groß"))
                h.update(chunk)
                f.write(chunk)
        if h.hexdigest() != update["sha256"]:
            raise OSError(tr("Update-Datei ist beschädigt und wurde verworfen"))
        # ditto statt zipfile: nur so bleiben Rechte und Verknuepfungen in der App erhalten
        subprocess.run(["/usr/bin/ditto", "-x", "-k", str(path), str(work / "neu")], check=True, capture_output=True)
        new = work / "neu" / "MultiChat.app"
        if not (new / "Contents" / "MacOS" / "MultiChat").is_file():
            raise OSError(tr("Update-Datei ist beschädigt und wurde verworfen"))
        old, ready = app.with_name(".MultiChat-alt.app"), app.with_name(".MultiChat-neu.app")
        for p in (old, ready):
            shutil.rmtree(p, ignore_errors=True)
        subprocess.run(["/usr/bin/ditto", str(new), str(ready)], check=True, capture_output=True)
        os.rename(app, old)
        try:
            os.rename(ready, app)
        except OSError:
            os.rename(old, app)  # lieber die alte Fassung als gar keine
            raise
        shutil.rmtree(old, ignore_errors=True)
    except subprocess.CalledProcessError as e:
        raise OSError((e.stderr or b"").decode("utf-8", "replace").strip()[:200] or "ditto")
    finally:
        shutil.rmtree(work, ignore_errors=True)
    relaunch(app)
