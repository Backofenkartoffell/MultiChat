"""Testmodus fuer Testfassungen: prueft MultiChat auf neuen Systemen und macht daraus einen Bericht zum Verschicken.

Liegt mit Absicht ausserhalb von MultiChat. Nur wenn der Bau eine Testfassung macht, kommen diese Datei neben server.py
und test.js nach web/. server.py laedt sie dann am Ende. Ohne den Ordner testfassung gibt es ihn nicht.
"""
import collections
import copy
import datetime
import os
import platform
import re
import subprocess
import sys
import tempfile
import threading
import time
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from sprache import tr

S = None  # server.py


class Log:
    """Merkt sich die letzten Ausgaben. In der fertigen App gibt es sonst keine Stelle, an der man sie sieht."""

    def __init__(self, out):
        self.out, self.lines = out, collections.deque(maxlen=120)

    def write(self, text):
        for line in str(text).splitlines():
            if line.strip():
                self.lines.append(f"{datetime.datetime.now():%H:%M:%S} {line[:300]}")
        if self.out:
            self.out.write(text)
        return len(text)

    def flush(self):
        if self.out:
            self.out.flush()

    def __getattr__(self, name):  # alles andere, etwa fileno, kann nur die echte Ausgabe
        return getattr(self.__dict__.get("out"), name)


def clean_test(raw):
    """Antworten: {Frage: "ja" | "nein" | "weg"} und eine Notiz"""
    raw = raw if isinstance(raw, dict) else {}
    found = raw.get("answers") if isinstance(raw.get("answers"), dict) else {}
    return {"answers": {k: v for k, v in list(found.items())[:60] if re.fullmatch(r"[a-z]{1,20}", str(k)) and v in ("ja", "nein", "weg")},
            "note": str(raw.get("note") or "")[:3000]}


def post_test(p):
    S.store.cfg["test"] = clean_test(p)
    S.store.save()
    return {"ok": True}


# ---------- Automatischer Test ----------
# Er laeuft mit eigenen Streamern und Einstellungen. Was vorher galt, liegt so lange in "test_keep" und kommt danach
# zurueck, auch wenn MultiChat mittendrin beendet wird. "test_auto" haelt die Ergebnisse, auch ueber den Neustart hinweg.
OWN = ("test", "test_keep", "test_auto")
backup = None  # solange der Test laeuft: Datei, die statt des Dateifensters benutzt wird
TWITCH = "xqc kaicenat hasanabi jynxzi caseoh_ zackrawrr summit1g lirik loltyler1 papaplatte trymacs montanablack88 eslcs gamesdonequick monstercat".split()
KICK = "xqc asmongold hasanabi adinross trainwreckstv n3on westcol elmariana".split()
SERVERS = {"Twitch": "https://id.twitch.tv/oauth2/validate", "Kick": "https://id.kick.com/", "YouTube": "https://oauth2.googleapis.com/token"}


class Stay(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *a):
        return None


def twitch_live(name):  # ohne Anmeldung: Nur wer live ist, hat ein Vorschaubild
    try:
        with urllib.request.build_opener(Stay).open(f"https://static-cdn.jtvnw.net/previews-ttv/live_user_{name}-80x45.jpg", timeout=10):
            return True
    except OSError:
        return False


def kick_live(name):
    try:
        st, d = S.http("GET", f"https://kick.com/api/v2/channels/{name}")
        return st == 200 and bool(d.get("livestream"))
    except S.ApiError:
        return False


def server_there(url):
    try:
        urllib.request.urlopen(url, timeout=10).close()
    except urllib.error.HTTPError:
        pass  # er antwortet, mehr geht ohne Konto nicht
    except OSError as e:
        return str(e)[:200]
    return ""


def give_back():
    """Einstellungen und Streamer von vor dem Test"""
    global backup
    backup = None
    with S.store.lock:
        c = S.store.cfg
        keep = c.pop("test_keep", None)
        if keep is None:
            return
        for k in [k for k in c if k not in OWN]:
            del c[k]
        c.update(keep)
        S.sprache.lang = c["lang"]
        S.store.save()
    if hasattr(S.frame, "theme"):
        S.frame.theme(S.THEMES[c.get("theme", "dark")])


def auto_begin(p):
    global backup
    give_back()
    with ThreadPoolExecutor(12) as pool:
        tw, ki = pool.map(twitch_live, TWITCH), pool.map(kick_live, KICK)
        found = {"twitch": next((n for n, on in zip(TWITCH, tw) if on), ""), "kick": next((n for n, on in zip(KICK, ki) if on), "")}
    with S.store.lock:
        c = S.store.cfg
        c["test_keep"] = copy.deepcopy({k: v for k, v in c.items() if k not in OWN})
        c.pop("test_auto", None)
        for k in ("streamer", "words", "people", "muted", "anim_off", "video", "head_hidden", "side_hidden", "stream", "ram", "chat_pos", "hover"):
            c.pop(k, None)
        c.update(streamers=[], tour=False, seen=S.installer.VERSION, mod=True, theme="dark", font=14)
        S.store.save()
    backup = Path(tempfile.mkdtemp(prefix="multichat-test-")) / "MultiChat-Backup.json"
    return {"live": found, "status": S.status()}


def clean_auto(p):
    rows = [[x[0] if x[0] in ("ok", "nein", "weg") else "nein", str(x[1])[:100], str(x[2])[:400]]
            for x in p.get("results", [])[:60] if isinstance(x, list) and len(x) == 3]
    return {"stage": "", "results": rows, "problems": [str(x)[:330] for x in p.get("problems", [])[:60]], "log": report_system()["log"]}


def auto_restart(p):
    """Merkt sich den Stand, beendet MultiChat und oeffnet es neu. Der Rest des Tests laeuft danach weiter."""
    app = S.installer.bundle() if sys.platform == "darwin" and S.installer.frozen() else None
    if not app:
        return {"ok": False, "why": tr("nur in der fertigen Mac-App")}
    if "/AppTranslocation/" in str(app):  # diesen versteckten Ort gibt es nach dem Beenden nicht mehr
        return {"ok": False, "why": tr("MultiChat liegt nicht im Ordner „Programme“")}
    S.store.cfg["test_auto"] = {**clean_auto(p), "stage": "restart", "pid": os.getpid()}
    S.store.save()
    subprocess.Popen(["/bin/sh", "-c", 'while kill -0 "$1" 2>/dev/null; do sleep 0.3; done; exec /usr/bin/open "$2"', "sh", str(os.getpid()), str(app)],
                     start_new_session=True, stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    S.stop_soon()
    return {"ok": True}


def auto_end(p):
    old = (S.store.cfg.get("test_auto") or {}).get("log", [])
    give_back()
    done = clean_auto(p)
    S.store.cfg["test_auto"] = {**done, "stage": "done", "log": [*old, *[x for x in done["log"] if x not in old]][-60:]}
    S.store.save()
    return {"ok": True}


def auto_window(p):
    w = S.window
    if not w:
        raise S.ApiError(400, tr("Das geht nur im Fenster von MultiChat"))
    if p.get("full"):
        w.toggle_fullscreen()
    else:
        w.resize(max(480, min(4000, int(p["w"]))), max(480, min(3000, int(p["h"]))))
    return {"ok": True}


def auto_hidden(p):
    """Liegt das Fenster, das bei TikTok mitliest, wirklich ausserhalb des Bildschirms?"""
    if sys.platform != "darwin":
        return {"seen": False, "there": False}
    import AppKit
    from PyObjCTools import AppHelper
    out, ready = {"seen": False, "there": False}, threading.Event()

    def look():
        try:
            for win in AppKit.NSApplication.sharedApplication().windows():
                if "TikTok" in str(win.title()):
                    out["there"] = True
                    out["seen"] = out["seen"] or bool(win.isVisible()) and any(AppKit.NSIntersectsRect(win.frame(), s.frame()) for s in AppKit.NSScreen.screens())
        finally:
            ready.set()
    AppHelper.callAfter(look)
    ready.wait(5)
    return out


def auto_logins(p):
    with ThreadPoolExecutor(3) as pool:
        return dict(zip(SERVERS, pool.map(server_there, SERVERS.values())))


AUTO = {"begin": auto_begin, "restart": auto_restart, "end": auto_end, "window": auto_window, "hidden": auto_hidden, "logins": auto_logins}


def post_auto(p):
    if p.get("do") not in AUTO:
        raise S.ApiError(400, tr("Ungültige Anfrage"))
    return AUTO[p["do"]](p)


def private():
    """Alles, was in einem Bericht nichts verloren hat: Konten, Streamer, eigene Woerter, Zugangsdaten, Benutzername."""
    c, out = S.store.cfg, {Path.home().name}
    out.update(str((p.auth or {}).get(k) or "") for p in S.platforms.values() for k in ("user", "handle", "id", "access_token", "refresh_token"))
    out.update(str(v) for v in S.store.secret.values() if isinstance(v, str))
    out.update(str(c.get(k) or "") for k in S.CLIENT_IDS)
    out.update(str(x.get(k) or "") for x in S.streamers() for k in ("name", *S.CHANNELS))
    out.update(w.strip() for k in ("words", "people") for w in c.get(k, "").split(","))
    out.update(str(x["name"]) for x in c.get("muted", []))
    return sorted((x for x in out if len(x) > 2), key=len, reverse=True)


def scrub(text):
    text = text.replace(str(Path.home()), "~")
    for x in private():
        text = re.sub(r"(?<!\w)" + re.escape(x) + r"(?!\w)", "***", text, flags=re.I)
    return re.sub(r"[\w.+-]+@[\w-]+\.[\w.]+", "***", text)


def report_system():
    mb, cpu = S.fenster.usage()
    return {"system": platform.platform(), "machine": platform.machine(), "python": platform.python_version(), "cores": os.cpu_count(),
            "mac": platform.mac_ver()[0], "safe": S.ablage.SAFE, "frozen": S.installer.frozen(), "mb": round(mb), "cpu": round(cpu, 1),
            "log": [scrub(x) for x in [*sys.stdout.lines, *sys.stderr.lines]][-60:]}


def post_report_save(p):
    """Der fertige Bericht. Zur Sicherheit laeuft auch hier noch einmal alles durch scrub()."""
    text = scrub(str(p.get("text") or "")[:60000])
    import webview
    if not S.window:
        raise S.ApiError(400, tr("Das geht nur im Fenster von MultiChat"))
    folder = Path.home() / "Desktop"
    found = S.window.create_file_dialog(webview.FileDialog.SAVE, directory=str(folder) if folder.is_dir() else "",
                                        save_filename=f"MultiChat-Test-{datetime.datetime.now():%Y-%m-%d-%H%M}.txt", file_types=("Text (*.txt)",))
    if not found:
        return {}
    path = Path(found if isinstance(found, str) else found[0])
    if path.suffix.lower() != ".txt":
        path = path.with_name(path.name + ".txt")
    try:
        path.write_text(text, "utf-8")
    except OSError as e:
        raise S.ApiError(400, tr("Die Datei ließ sich nicht speichern: {0}", e.strerror or e))
    if S.store.cfg.get("test_auto"):
        S.store.cfg["test_auto"]["saved"] = True  # dann geht das Fenster beim naechsten Start nicht mehr von selbst auf
        S.store.save()
    return {"name": path.name}


def install(server):
    global S
    S = server
    sys.stdout, sys.stderr = Log(sys.stdout), Log(sys.stderr)
    S.sprache.EN.update({"nur in der fertigen Mac-App": "only in the finished Mac app", "MultiChat liegt nicht im Ordner „Programme“": "MultiChat is not in the Applications folder"})
    if "test_keep" in S.store.cfg:
        if (S.store.cfg.get("test_auto") or {}).get("stage") != "restart":  # mitten im Test beendet
            give_back()
    ask = S.ask_file
    S.ask_file = lambda save_name="": backup or ask(save_name)
    S.FILES["/test.js"] = ("test.js", "text/javascript")
    S.POST.update({"/api/test": post_test, "/api/test/auto": post_auto, "/api/report/save": post_report_save,
                   "/api/report/clean": lambda p: {"text": scrub(str(p.get("text") or "")[:60000])}})
    get, reply = S.Handler.get, S.Handler.reply

    def my_get(self):
        if self.path == "/api/report":
            self.reply(200, report_system())
        elif self.path == "/api/test":
            self.reply(200, {**clean_test(S.store.cfg.get("test")), "auto": S.store.cfg.get("test_auto") or {}, "pid": os.getpid()})
        else:
            get(self)

    def my_reply(self, code, body, ctype="application/json", extra=()):
        if ctype == "text/html" and isinstance(body, bytes):
            body = body.replace(b'<script src="/app.js">', b'<script src="/test.js"></script>\n<script src="/app.js">')
        reply(self, code, body, ctype, extra)
    S.Handler.get, S.Handler.reply = my_get, my_reply
