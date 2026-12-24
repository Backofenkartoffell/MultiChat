"""Programmfenster unter macOS. MultiChat benutzt dort die normale Titelleiste mit den drei Punkten, darum ist hier wenig zu tun."""
import os
import subprocess

ending = False  # beim Abmelden beendet das System die App selbst


def _web_processes():
    """WebKit laeuft in eigenen Prozessen, die nicht von MultiChat abstammen. Das Fenster kennt ihre Nummern."""
    out = set()
    try:
        from webview.platforms.cocoa import BrowserView
        for view in list(BrowserView.instances.values()):
            for name in ("_webProcessIdentifier", "_gpuProcessIdentifier", "_networkProcessIdentifier"):
                try:
                    out.add(int(getattr(view.webview, name)()))
                except Exception:  # die Namen koennen sich mit macOS aendern
                    pass
    except Exception as e:
        print("Prozesse:", repr(e))
    return out - {0}


def _seconds(text):
    """"12:34.56", "1:02:03" oder "2-03:04:05" in Sekunden"""
    days, _, rest = text.rpartition("-")
    n = 0.0
    for part in rest.split(":"):
        n = n * 60 + float(part.replace(",", "."))
    return n + int(days or 0) * 86400


def usage():
    """MultiChat samt WebKit: Arbeitsspeicher in MB und bisherige Rechenzeit in Sekunden."""
    found, total, seconds, rows = {os.getpid()} | _web_processes(), 0, 0, []
    text = subprocess.run(["/bin/ps", "-axo", "pid=,ppid=,rss=,time="], capture_output=True, text=True, timeout=10).stdout
    for line in text.splitlines():
        p = line.split()
        if len(p) == 4:
            rows.append((int(p[0]), int(p[1]), int(p[2]), p[3]))
    for pid, parent, rss, spent in rows:
        if pid in found or parent == os.getpid():
            total += rss
            seconds += _seconds(spent)
    return total / 1024, seconds


class Frame:
    native = False  # keine eigene Titelleiste, kein Glas

    def __init__(self):
        self.main = self.blur = self.before = None

    def hook(self):
        pass

    def action(self, name):
        pass

    def glass(self, on, frost):
        return False

    def look(self):
        return None

    def can_frost(self):
        return False

    def pause(self, on):
        pass

    def trim(self):
        return False
