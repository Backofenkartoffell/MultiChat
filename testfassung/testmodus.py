"""Testmodus fuer Testfassungen: prueft MultiChat auf neuen Systemen und macht daraus einen Bericht zum Verschicken.

Liegt mit Absicht ausserhalb von MultiChat. Nur wenn der Bau eine Testfassung macht, kommen diese Datei neben server.py
und test.js nach web/. server.py laedt sie dann am Ende. Ohne den Ordner testfassung gibt es ihn nicht.
"""
import collections
import datetime
import os
import platform
import re
import sys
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
    return {"name": path.name}


def install(server):
    global S
    S = server
    sys.stdout, sys.stderr = Log(sys.stdout), Log(sys.stderr)
    S.FILES["/test.js"] = ("test.js", "text/javascript")
    S.POST.update({"/api/test": post_test, "/api/report/save": post_report_save,
                   "/api/report/clean": lambda p: {"text": scrub(str(p.get("text") or "")[:60000])}})
    get, reply = S.Handler.get, S.Handler.reply

    def my_get(self):
        if self.path == "/api/report":
            self.reply(200, report_system())
        elif self.path == "/api/test":
            self.reply(200, clean_test(S.store.cfg.get("test")))
        else:
            get(self)

    def my_reply(self, code, body, ctype="application/json", extra=()):
        if ctype == "text/html" and isinstance(body, bytes):
            body = body.replace(b'<script src="/app.js">', b'<script src="/test.js"></script>\n<script src="/app.js">')
        reply(self, code, body, ctype, extra)
    S.Handler.get, S.Handler.reply = my_get, my_reply
