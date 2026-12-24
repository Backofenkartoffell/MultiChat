"""Programmfenster unter macOS. MultiChat benutzt dort die normale Titelleiste mit den drei Punkten, darum ist hier wenig zu tun."""
import os
import subprocess
import threading
import time

import AppKit
import webview
import webview.window
from PyObjCTools import AppHelper
from webview.errors import JavascriptException
from webview.platforms.cocoa import BrowserView

ending = False  # beim Abmelden beendet das System die App selbst


def _evaluate(window, script, callback=None):
    """Ergebnis eines JavaScript-Ausdrucks. pywebview verpackt ihn in eval(), das verbieten die Sicherheitsregeln der Seite."""
    done, out = threading.Event(), {}

    def ready(value, error):
        if error is not None:
            info = error.userInfo() or {}
            out["error"] = JavascriptException(str(info.get("WKJavaScriptExceptionMessage") or error.localizedDescription()))
        elif isinstance(value, bool) or value is None:
            out["value"] = value
        elif isinstance(value, (int, float)):
            out["value"] = int(value) if float(value).is_integer() else float(value)
        elif isinstance(value, str):
            out["value"] = str(value)
        done.set()

    def run():
        view = BrowserView.instances.get(window.uid)
        if view:
            view.webview.evaluateJavaScript_completionHandler_(script, ready)
        else:
            done.set()
    AppHelper.callAfter(run)
    if not done.wait(10):
        return None
    if "error" in out:
        raise out["error"]
    return out.get("value")


webview.window.Window.evaluate_js = _evaluate


def _web_processes():
    """WebKit laeuft in eigenen Prozessen, die nicht von MultiChat abstammen. Das Fenster kennt ihre Nummern."""
    out = set()
    for view in list(BrowserView.instances.values()):
        for name in ("_webProcessIdentifier", "_gpuProcessIdentifier", "_networkProcessIdentifier"):
            try:
                out.add(int(getattr(view.webview, name)()))
            except Exception:  # die Namen koennen sich mit macOS aendern
                pass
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
        self.main.events.closed += lambda: threading.Thread(target=self._finish, daemon=True).start()

    def _finish(self):
        """Das Fenster ist zu, also Schluss. macOS verlaesst die Schleife der App erst beim naechsten Ereignis, und ohne
        Fenster kommt vielleicht keines mehr. Dann liefe MultiChat unsichtbar weiter."""
        def poke():
            app = AppKit.NSApplication.sharedApplication()
            app.stop_(None)
            app.postEvent_atStart_(AppKit.NSEvent.otherEventWithType_location_modifierFlags_timestamp_windowNumber_context_subtype_data1_data2_(
                AppKit.NSEventTypeApplicationDefined, (0, 0), 0, 0, 0, None, 0, 0, 0), True)
        for _ in range(12):
            time.sleep(0.4)
            AppHelper.callAfter(poke)
        os._exit(0)  # gespeichert ist laengst alles

    def theme(self, color):
        """Titelleiste in der Farbe des Designs, mit heller oder dunkler Schrift"""
        def paint():
            view = self.main and BrowserView.instances.get(self.main.uid)
            if not view:
                return
            r, g, b = (int(color[i:i + 2], 16) / 255 for i in (1, 3, 5))
            name = AppKit.NSAppearanceNameAqua if r + g + b > 1.5 else AppKit.NSAppearanceNameDarkAqua
            view.window.setAppearance_(AppKit.NSAppearance.appearanceNamed_(name))
            view.window.setTitlebarAppearsTransparent_(True)
            view.window.setBackgroundColor_(AppKit.NSColor.colorWithSRGBRed_green_blue_alpha_(r, g, b, 1))
        AppHelper.callAfter(paint)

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
