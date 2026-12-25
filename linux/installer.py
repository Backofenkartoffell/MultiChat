"""Updates unter Linux, je nachdem wie MultiChat installiert wurde. Ob es eine neue Version gibt, sagt GitHub.

flatpak  Flatpak holt die neue Fassung selbst, MultiChat stoesst es ueber das Portal an
deb, rpm geprueftes Paket von GitHub, die Paketverwaltung installiert es nach der Passwortabfrage des Systems
tar      geprueftes Archiv von GitHub, wird im Heimordner ausgetauscht
"""
import hashlib
import io
import json
import os
import re
import shutil
import subprocess
import tarfile
import tempfile
import threading
import urllib.error
import urllib.request
from pathlib import Path

from sprache import tr
from version import REPO, VERSION
from webview import ui  # legt die GTK-Fassung fest, darum vor gi.repository
from gi.repository import Gio, GLib, Gtk

HERE = Path(__file__).resolve().parent
KIND = (HERE / "paket").read_text().strip() if (HERE / "paket").exists() else "quelle"
ASSETS = {"deb": r"multichat_[\d.]+_all\.deb", "rpm": r"multichat-[\d.]+-\d+\.noarch\.rpm", "tar": r"MultiChat-[\d.]+-linux\.tar\.gz"}
MAX_SIZE = 50_000_000
PORTAL, PATH = "org.freedesktop.portal.Flatpak", "/org/freedesktop/portal/Flatpak"
MONITOR = PORTAL + ".UpdateMonitor"


def frozen():
    return KIND != "quelle"


def handle(_argv, _port):
    return False


def message(text, error=False):
    def show():
        d = Gtk.MessageDialog(message_type=Gtk.MessageType.ERROR if error else Gtk.MessageType.INFO,
                              buttons=Gtk.ButtonsType.OK, text="MultiChat", secondary_text=text)
        d.run()
        d.destroy()
    print(text)
    ui(show)


# ---------- GitHub ----------

def _get(url, timeout=20):
    return urllib.request.urlopen(urllib.request.Request(
        url, headers={"User-Agent": "MultiChat", "Accept": "application/vnd.github+json"}), timeout=timeout)


def _version(text):
    m = re.fullmatch(r"v?(\d+)\.(\d+)\.(\d+)", str(text))
    return tuple(map(int, m.groups())) if m else None


def _latest():
    try:
        with _get(f"https://api.github.com/repos/{REPO}/releases/latest") as r:
            return json.load(r)
    except urllib.error.HTTPError as e:
        if e.code == 404:
            return {}
        raise OSError(tr("GitHub antwortet mit Fehler {0}", e.code))


def _from_github():
    d = _latest()
    new = _version(d.get("tag_name"))
    if not new or new <= _version(VERSION):
        return None
    if KIND == "flatpak":  # GitHub nennt nur die Version, holen tut sie Flatpak
        return {"version": ".".join(map(str, new))}
    for a in d.get("assets", []):
        url, digest = str(a.get("browser_download_url")), str(a.get("digest"))
        if (re.fullmatch(ASSETS[KIND], str(a.get("name"))) and re.fullmatch(r"sha256:[0-9a-f]{64}", digest)
                and url.startswith(f"https://github.com/{REPO}/releases/download/")):
            return {"version": ".".join(map(str, new)), "url": url, "sha256": digest[7:], "name": a["name"]}
    return None


def _download(update):
    with _get(update["url"], 60) as r:
        data = r.read(MAX_SIZE + 1)
    if len(data) > MAX_SIZE:
        raise OSError(tr("Update-Datei ist unerwartet groß"))
    if hashlib.sha256(data).hexdigest() != update["sha256"]:
        raise OSError(tr("Update-Datei ist beschädigt und wurde verworfen"))
    return data


def _install_package(update, data):
    """Paketverwaltung mit Administratorrechten. Nach dem Passwort fragt das System selbst, nicht MultiChat."""
    folder = Path(tempfile.mkdtemp(prefix="multichat-"))
    try:
        folder.chmod(0o755)
        path = folder / update["name"]
        path.write_bytes(data)
        path.chmod(0o644)
        tools = ([["apt-get", "install", "-y"]] if KIND == "deb" else
                 [["dnf", "install", "-y"], ["zypper", "--non-interactive", "install", "--allow-unsigned-rpm"]])
        tool = next((t for t in tools if shutil.which(t[0])), None)
        if not tool or not shutil.which("pkexec"):
            raise OSError(tr("Bitte das neue Paket von GitHub laden und selbst installieren."))
        done = subprocess.run(["pkexec", *tool, str(path)], capture_output=True, text=True)
        if done.returncode == 126:
            raise OSError(tr("Abgebrochen"))
        if done.returncode == 127:  # keine Passwortabfrage moeglich, zum Beispiel ohne laufenden Polkit-Agenten
            raise OSError(tr("Das System hat nicht nach dem Passwort gefragt. Bitte das neue Paket von GitHub laden und selbst installieren."))
        if done.returncode:
            raise OSError((done.stderr.strip().splitlines() or [tool[0]])[-1][:200])
    finally:
        shutil.rmtree(folder, ignore_errors=True)


def _install_archive(data):
    """Ersetzt nur die Dateien von MultiChat, Einstellungen bleiben liegen."""
    root = HERE.parent.parent
    with tarfile.open(fileobj=io.BytesIO(data), mode="r:gz") as t:
        files = {}
        for m in t:
            part = m.name.split("/dateien/", 1)
            if m.isfile() and len(part) == 2 and part[1].startswith(("share/multichat/", "bin/multichat")) and ".." not in part[1]:
                files[part[1]] = (t.extractfile(m).read(), m.mode)
    if "share/multichat/start.py" not in files:
        raise OSError(tr("Update-Datei ist beschädigt und wurde verworfen"))
    for name, (content, mode) in files.items():
        target = root / name
        target.parent.mkdir(parents=True, exist_ok=True)
        new = target.with_name(target.name + ".neu")
        new.write_bytes(content)
        new.chmod(mode)
        os.replace(new, target)


# ---------- Flatpak ----------

def _call(path, iface, method, args, kind=None):
    bus = Gio.bus_get_sync(Gio.BusType.SESSION, None)
    return bus.call_sync(PORTAL, path, iface, method, args, GLib.VariantType(kind) if kind else None,
                         Gio.DBusCallFlags.NONE, 20000, None)


def _update_flatpak():
    """Flatpak holt die neue Fassung aus seiner Quelle und meldet den Fortschritt."""
    done, result = threading.Event(), {}

    def progress(*args):
        info = args[5].unpack()[0]
        if info.get("status") != 0:     # 0 laeuft, 1 nichts zu tun, 2 fertig, 3 fehlgeschlagen
            result.update(info)
            done.set()
    # Im Fenster-Thread anmelden, nur dort laeuft die Schleife fuer Signale
    ui(lambda: Gio.bus_get_sync(Gio.BusType.SESSION, None).signal_subscribe(
        PORTAL, MONITOR, "Progress", None, None, Gio.DBusSignalFlags.NONE, progress))
    try:
        monitor = _call(PATH, PORTAL, "CreateUpdateMonitor", GLib.Variant("(a{sv})", ({},)), "(o)").unpack()[0]
        _call(monitor, MONITOR, "Update", GLib.Variant("(sa{sv})", ("", {})))
    except GLib.Error as e:
        raise OSError(e.message)
    if not done.wait(300) or result.get("status") != 2:
        raise OSError(result.get("error_message") or tr("Flatpak hat die neue Version noch nicht. Bitte später noch einmal versuchen."))


# ---------- gemeinsam ----------

def find_update():
    """Neue Version oder None, wenn diese hier aktuell ist."""
    return _from_github() if frozen() else None


def start_update(update, _show=True):
    """Holt und installiert die neue Fassung und startet sie. Danach muss sich die App beenden."""
    if KIND == "flatpak":
        _update_flatpak()
        # Flag 2: die neueste installierte Fassung statt der laufenden
        argv = [b"multichat\0", b"--warten\0"]
        _call(PATH, PORTAL, "Spawn", GLib.Variant("(ayaaya{uh}a{ss}ua{sv})", (b"/\0", argv, {}, {}, 2, {})), "(u)")
        return
    data = _download(update)
    if KIND == "tar":
        _install_archive(data)
    else:
        _install_package(update, data)
    subprocess.Popen([str(HERE.parent.parent / "bin" / "multichat"), "--warten"], start_new_session=True,
                     stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
