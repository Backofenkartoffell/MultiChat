#!/usr/bin/env python3
"""Startet das installierte MultiChat einmal wirklich und prueft Fenster, Seite, Speichern und Beenden.

  python3 linux/test.py /usr/share/multichat [bild.png]
"""
import faulthandler
import json
import os
import sys
import threading
import time

faulthandler.enable()  # zeigt bei einem Absturz die Stelle
faulthandler.dump_traceback_later(90, exit=True)
sys.dont_write_bytecode = True
sys.path.insert(0, sys.argv[1])
import server  # noqa: E402
import installer  # noqa: E402
import webview  # noqa: E402
from gi.repository import Gtk, WebKit2  # noqa: E402

failed = []


def check(name, ok, info=""):
    print("ok    " if ok else "FEHLER", name, info, flush=True)
    if not ok:
        failed.append(name)


def picture(path):
    done = threading.Event()

    def ready(view, result):
        try:
            view.get_snapshot_finish(result).write_to_png(path)
        except Exception as e:
            print("Bild:", e)
        done.set()
    webview.ui(lambda: server.window.view.get_snapshot(
        WebKit2.SnapshotRegion.VISIBLE, WebKit2.SnapshotOptions.NONE, None, ready))
    done.wait(10)


def dialog(fn, answer):
    """Ruft fn auf und beantwortet das Dateifenster, das dabei aufgeht."""
    out = {}

    def call():
        try:
            out["value"] = fn({})
        except Exception as e:
            out["value"] = repr(e)
    t = threading.Thread(target=call, daemon=True)
    t.start()
    time.sleep(3)
    webview.ui(lambda: [w.response(answer) for w in Gtk.Window.list_toplevels() if isinstance(w, Gtk.FileChooserDialog)] and None)
    t.join(8)
    return out.get("value", "keine Antwort")


WINDOWS = '''{"cipher":"AES-256-GCM","kdf":"PBKDF2-SHA256","rounds":1000000,"salt":"T1xyrC/9Lezbwe7dqmqq+w==","iv":"+lwOMwvJyImPtfNe","data":"83Bxykfzj+rvvw6uLw+GAsS6KLU3Q2HtBHe+sq9Gkdz5Ido6xo8+q+U/Bb5sD3YqoBufxK+XmTczW6w0zgbLqrap+6851bsDQiJfiC8HCCSj7jv32xE="}'''


def later(js, code):
    """Ergebnis von JavaScript, auf das man warten muss."""
    js("window.R = '';(async () => {" + code + "})().then((r) => { R = 'ok' + JSON.stringify(r); }, (e) => { R = 'FEHLER ' + e.message; });1")
    for _ in range(120):
        time.sleep(0.25)
        if r := js("window.R"):
            return json.loads(r[2:]) if r.startswith("ok") else r
    return "FEHLER keine Antwort"


def scene():
    for _ in range(60):
        if server.window:
            break
        time.sleep(0.5)
    check("Fenster geht auf", bool(server.window))
    if not server.window:
        return
    js = server.window.evaluate_js
    ready = False
    for _ in range(80):
        time.sleep(0.5)
        try:
            ready = js("typeof state !== 'undefined' && !!state.version")
        except Exception:
            pass
        if ready:
            break
    check("Seite laedt", ready)
    if not ready:
        return
    check("Tour beim ersten Start", js("$('tour').open"))
    version = f"WebKit {WebKit2.get_major_version()}.{WebKit2.get_minor_version()}.{WebKit2.get_micro_version()}"
    check("Paketart", installer.KIND in ("deb", "rpm", "tar", "flatpak"), f"{installer.KIND} {installer.VERSION}, Python {sys.version.split()[0]}, {version}")
    server.post_config({"tour": False, "lang": "de", "streamers": [
        {"id": "", "name": "Test", "twitch": "twitch", "kick": "", "youtube": "", "tiktok": ""}]})
    time.sleep(3)
    check("Daten gespeichert", server.DATA.exists(), "im Schluesselbund" if server.ablage.SAFE else "ohne Schluesselbund, nur fuer den Nutzer lesbar")
    check("Dateirechte", server.DATA.stat().st_mode & 0o077 == 0, oct(server.DATA.stat().st_mode))
    check("Tour zu, Streamer da", js("!$('tour').open && document.querySelectorAll('.conn:not(#stats)').length === 1"))
    codecs = js("['video/mp4; codecs=\"avc1.64001f,mp4a.40.2\"', 'video/webm; codecs=\"vp9\"'].map((t) => MediaSource.isTypeSupported(t)).join()")
    check("Video: H.264 (Twitch, Kick) und VP9", codecs == "true,true", codecs)
    # Verschluesselt wird in der Seite. Der feste Kasten stammt von Windows und muss sich hier genauso oeffnen lassen.
    password = json.dumps("Käse & Brötchen 😀")
    check("Backup von Windows", (d := later(js, f"return (await unlockBackup({WINDOWS}, {password})).theme")) == "oled", str(d))
    check("Backup, falsches Passwort", "FEHLER" in str(later(js, f"return await unlockBackup({WINDOWS}, 'falsch falsch')")))
    box = later(js, f"return await lockBackup((await api('/api/backup/data', {{}})).settings, {password})")
    save = lambda _: server.post_backup_save({"box": box})
    check("Backup abbrechen", (d := dialog(save, Gtk.ResponseType.CANCEL)) == {}, str(d))
    d = dialog(save, Gtk.ResponseType.ACCEPT)
    found = [p for f in (server.Path.home(), server.Path.home() / "Documents", server.Path.cwd()) for p in f.glob("MultiChat-Backup-*.json")]
    check("Backup speichern", isinstance(d, dict) and bool(found) and '"locked"' in (text := found[0].read_text("utf-8")) and "streamers" not in text, str(d))
    server.ask_file = lambda *_: found[0]
    inside = later(js, f"return await unlockBackup({json.dumps(server.post_backup_open({}).get('locked'))}, {password})")
    check("Backup zurueck", server.post_backup_check({"settings": inside}).get("streamers") == 1 and server.post_backup_load({})["version"] == installer.VERSION)
    for p in found:
        p.unlink()
    js("openSetup('design')")
    time.sleep(1)
    if len(sys.argv) > 2:
        picture(sys.argv[2])


def run():
    try:
        scene()
    except Exception as e:
        check("Ablauf", False, repr(e))
    if not server.window:
        os._exit(1)
    server.quitting = True
    server.window.destroy()
    time.sleep(10)
    check("Beenden", False, "haengt")
    os._exit(1)


threading.Thread(target=run, daemon=True).start()
server.main()
check("Beenden", True)
sys.stdout.flush()
os._exit(1 if failed else 0)
