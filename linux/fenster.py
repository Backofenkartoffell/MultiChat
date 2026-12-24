"""Steuert das Programmfenster unter Linux. Gegenstueck zu fenster.py fuer Windows."""
import json
import os
import threading
from pathlib import Path

import milchglas
from webview import WebKit2, ui  # legt die GTK-Fassung fest, darum vor gi.repository
from gi.repository import Gdk, GLib, Gtk

# GTK malt sonst hinter die Seite noch den Fenstergrund des Desktop-Designs. Der Schatten folgt den runden Ecken der Seite.
CLEAR = b"""window.klar { background: none; }
window.klar decoration { border-radius: 12px; }
window.klar.maximized decoration, window.klar.fullscreen decoration, window.klar.tiled decoration { border-radius: 0; }"""
ending = False  # beim Abmelden beendet das System die App selbst


def usage():
    """MultiChat samt WebKit: Arbeitsspeicher in MB und bisherige Rechenzeit in Sekunden."""
    parents, ticks = {}, {}
    for p in Path("/proc").glob("[0-9]*"):
        try:
            x = (p / "stat").read_text().rpartition(")")[2].split()
            parents[int(p.name)], ticks[int(p.name)] = int(x[1]), int(x[11]) + int(x[12])
        except (OSError, ValueError, IndexError):
            pass
    found, more = {os.getpid()}, True
    while more:
        new = {p for p, q in parents.items() if q in found} - found
        found |= new
        more = bool(new)
    total = 0
    for pid in found:
        try:  # Pss: gemeinsam genutzter Speicher zaehlt anteilig
            total += next(int(x.split()[1]) for x in Path(f"/proc/{pid}/smaps_rollup").read_text().splitlines() if x.startswith("Pss:"))
        except (OSError, StopIteration, ValueError):
            pass
    return total / 1024, sum(ticks[p] for p in found if p in ticks) / os.sysconf("SC_CLK_TCK")


class Frame:
    native = True

    def trim(self):
        return False  # WebKit raeumt selbst auf

    def __init__(self):
        self.main = self.blur = None
        self.before = None  # wahr im Vollbild, wie unter Windows
        self.big = False
        self.telling = threading.Lock()

    def hook(self):
        css = Gtk.CssProvider()
        css.load_from_data(CLEAR)
        Gtk.StyleContext.add_provider_for_screen(self.main.win.get_screen(), css, Gtk.STYLE_PROVIDER_PRIORITY_USER)
        self.main.win.connect("window-state-event", self._state)
        self.main.view.connect("load-changed", self._loaded)
        Gtk.Settings.get_default().connect("notify::gtk-decoration-layout", lambda *_: self._tell_later("windowStyle(%s)" % json.dumps(self.look())))
        self.blur = milchglas.Blur(self.main.win, self.main.view)
        if self.blur.found:
            # Der Desktop kennt das Fenster erst kurz nach dem Zeigen
            self.main.win.connect("map-event", lambda *_: GLib.timeout_add(250, self.blur.update) and False)
            self.main.view.connect("size-allocate", lambda *_: GLib.idle_add(self.blur.update) and False)

    def _state(self, _w, event):
        s = event.new_window_state
        self.before = bool(s & Gdk.WindowState.FULLSCREEN) or None
        self.big = bool(s & Gdk.WindowState.MAXIMIZED)
        threading.Thread(target=self._report, daemon=True).start()
        return False

    def _report(self):
        """Immer den neuesten Stand melden, auch wenn mehrere Aenderungen kurz hintereinander kommen."""
        with self.telling:
            self._tell("typeof windowState === 'function' && windowState(%s)" % json.dumps({"full": bool(self.before), "max": self.big}))

    def _tell_later(self, code):
        threading.Thread(target=self._tell, args=(code,), daemon=True).start()

    def _tell(self, code):
        try:
            self.main.evaluate_js(code)
        except Exception as e:
            print("Fensterzustand:", repr(e))

    def pause(self, on):
        pass

    def action(self, name):
        w = self.main and self.main.win
        if not w:
            return
        if name == "min":
            ui(w.iconify)
        elif name == "max":
            ui(w.unmaximize if self.big else w.maximize)
        elif name == "close":
            ui(w.close, wait=False)
        elif name == "full":
            on = not self.before
            self.before = on or None
            ui(w.fullscreen if on else w.unfullscreen)
        elif name == "drag" and self.main.press:
            ui(lambda: w.begin_move_drag(*[int(v) for v in self.main.press]))

    def _see_through(self):
        win = self.main.win
        return win.get_screen().is_composited() and win.get_visual().get_depth() == 32

    def _loaded(self, _view, event):
        """Erst wenn die Seite steht, wird der Grund durchsichtig. Ihre Ecken sind rund, dort soll man den Desktop sehen."""
        if event == WebKit2.LoadEvent.FINISHED and self._see_through():
            self.main.win.get_style_context().add_class("klar")
            self.main.color("#000000", 0.0)

    def look(self):
        """Knoepfe so anordnen, wie der Desktop es vorgibt, etwa "close,minimize,maximize:" oder "appmenu:close"."""
        settings = Gtk.Settings.get_default()
        names = {"close": "close", "minimize": "min", "maximize": "max"}
        sides = (settings.get_property("gtk-decoration-layout") or ":minimize,maximize,close").partition(":")
        left, right = ([names[n] for n in side.split(",") if n in names] for side in (sides[0], sides[2]))
        if "close" not in left + right:
            right.append("close")
        theme = (settings.get_property("gtk-theme-name") or "").lower()
        mac = any(n in theme for n in ("whitesur", "mcmojave", "mojave", "catalina", "bigsur", "macos", "mac-os"))
        return {"left": left, "right": right, "mac": mac, "round": bool(self.main and self._see_through())}

    def glass(self, on, frost):
        """Durchsichtig geht ueberall, wo der Desktop Transparenz kann. Milchglas (frost > 0) nur, wo er es anbietet."""
        def paint():
            clear = bool(on and self._see_through())
            if self.blur:
                self.blur.set(clear and frost > 0)
            return clear
        return ui(paint)

    def can_frost(self):
        return bool(self.blur and self.blur.found)
