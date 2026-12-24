"""Programmfenster fuer Linux mit GTK 3 und WebKitGTK.

Bietet genau den Teil von pywebview, den MultiChat benutzt. So bleibt server.py fuer beide Systeme gleich.
"""
import json
import os
import threading
from pathlib import Path

import gi

gi.require_version("Gdk", "3.0")
gi.require_version("Gtk", "3.0")
gi.require_version("WebKit2", "4.1")
from gi.repository import Gdk, GLib, Gtk, WebKit2  # noqa: E402

from .errors import JavascriptException  # noqa: E402

# Mit dem NVIDIA-Treiber bleibt das Fenster von WebKit sonst oft leer
if os.path.exists("/proc/driver/nvidia/version"):
    os.environ.setdefault("WEBKIT_DISABLE_DMABUF_RENDERER", "1")

class FileDialog:
    OPEN, SAVE = 10, 30


APP = "io.github.backofenkartoffell.MultiChat"
windows = []


def ui(fn, wait=True):
    """Fuehrt fn im Fenster-Thread aus und gibt das Ergebnis zurueck."""
    if threading.current_thread() is threading.main_thread():
        return fn()
    done, out = threading.Event(), {}

    def run():
        try:
            out["value"] = fn()
        except Exception as e:
            out["error"] = e
        done.set()
        return False
    GLib.idle_add(run)
    if not wait:
        return None
    if not done.wait(15):
        raise TimeoutError("Fenster antwortet nicht")
    if "error" in out:
        raise out["error"]
    return out.get("value")


class Event:
    def __init__(self):
        self.handlers = []

    def __iadd__(self, fn):
        self.handlers.append(fn)
        return self

    def fire(self):
        return [fn() for fn in self.handlers]


class Events:
    def __init__(self):
        self.closing, self.closed, self.shown = Event(), Event(), Event()


def _open_outside(uri):
    if uri.startswith(("https://", "http://")):
        try:
            Gtk.show_uri_on_window(None, uri, Gdk.CURRENT_TIME)
        except GLib.Error as e:
            print("Browser:", e.message)


class Window:
    def __init__(self, title, url=None, html=None, hidden=False, width=800, height=600, min_size=(200, 100),
                 background_color="#FFFFFF", x=None, **_):
        self.events, self.native = Events(), self
        self.main, self.gone, self.press = x is None, False, None
        self.home = url if self.main else None
        if self.main:
            data = Path(os.environ.get("XDG_DATA_HOME") or Path.home() / ".local/share") / "multichat"
            cache = Path(os.environ.get("XDG_CACHE_HOME") or Path.home() / ".cache") / "multichat"
            store = WebKit2.WebsiteDataManager(base_data_directory=str(data / "web"), base_cache_directory=str(cache))
            store.get_cookie_manager().set_persistent_storage(str(data / "cookies"), WebKit2.CookiePersistentStorage.SQLITE)
            self.win = Gtk.Window(title=title)
        else:  # Mitleser: ohne sichtbares Fenster, ohne Spuren, ohne Ton
            store = WebKit2.WebsiteDataManager.new_ephemeral()
            self.win = Gtk.OffscreenWindow()
        context = WebKit2.WebContext.new_with_website_data_manager(store)
        if self.main:  # Rechtschreibpruefung mit den Woerterbuechern des Systems, Vorschlaege kommen per Rechtsklick
            context.set_spell_checking_languages([n for n in GLib.get_language_names() if "_" in n and "." not in n] or ["en_US"])
            context.set_spell_checking_enabled(True)
        self.view = WebKit2.WebView.new_with_context(context)
        self.view.set_is_muted(not self.main)
        s = self.view.get_settings()
        s.set_media_playback_requires_user_gesture(False)
        s.set_enable_developer_extras(False)
        if not self.main:  # unsichtbare GTK-Fenster haben keine Grafikbeschleunigung, WebKit braeche sonst ab
            s.set_hardware_acceleration_policy(WebKit2.HardwareAccelerationPolicy.NEVER)
            s.set_auto_load_images(False)   # fuer den Chat unnoetig, spart auf alten Rechnern viel
            s.set_enable_webgl(False)
            s.set_enable_webaudio(False)
        self.color(background_color)
        if self.main:
            width, height = self._fit(width, height)
        self.win.set_default_size(width, height)
        self.view.set_size_request(*(min_size if self.main else (width, height)))
        self.win.add(self.view)
        if self.main:
            self._decorate(background_color)
        self.view.connect("decide-policy", self._policy)
        self.view.connect("context-menu", lambda _v, _m, _e, hit: not (hit.context_is_editable() or hit.context_is_selection()))
        self.view.connect("web-process-terminated", self._crashed)
        self.load_html(html) if html is not None else self.load_url(url)
        if not hidden:
            self.show()
        windows.append(self)

    @staticmethod
    def _fit(width, height):
        """Deutlich kleiner als der Bildschirm starten.

        GNOME und Pantheon maximieren Fenster, die ueber 80 % der Flaeche fuellen, beim Oeffnen selbst.
        Danach hatte das Fenster die volle Groesse, galt aber nicht als maximiert und liess sich verrutschen.
        """
        display = Gdk.Display.get_default()
        monitor = display and (display.get_primary_monitor() or display.get_monitor(0))
        if not monitor:
            return width, height
        room = monitor.get_workarea()
        return max(480, min(width, int(room.width * 0.88))), max(480, min(height, int((room.height - 30) * 0.88)))

    def _decorate(self, color):
        """Ohne Titelleiste des Systems, aber mit Schatten und Raendern zum Ziehen."""
        w = self.win
        dark = sum(int(color[i:i + 2], 16) for i in (1, 3, 5)) < 384
        Gtk.Settings.get_default().set_property("gtk-application-prefer-dark-theme", dark)
        visual = w.get_screen().get_rgba_visual()
        if visual:
            w.set_visual(visual)
        bar = Gtk.Fixed()
        bar.show()
        w.set_titlebar(bar)
        w.set_icon_name(APP)
        w.connect("delete-event", self._closing)
        w.connect("destroy", self._destroyed)
        w.connect("map", lambda *_: threading.Thread(target=self.events.shown.fire, daemon=True).start())
        self.view.connect("button-press-event", self._pressed)

    def _pressed(self, _view, event):
        self.press = (event.button, event.x_root, event.y_root, event.time)
        return False

    def _closing(self, *_):
        return any(r is False for r in self.events.closing.fire())

    def _destroyed(self, *_):
        self.gone = True
        threading.Thread(target=self._after, daemon=True).start()

    def _after(self):
        self.events.closed.fire()
        GLib.timeout_add(300, Gtk.main_quit)

    def _crashed(self, _view, reason):
        print("Webprozess beendet:", reason)
        if self.home and not self.gone:
            GLib.timeout_add(1000, lambda: self.view.load_uri(self.home) and False)

    def _policy(self, _view, decision, kind):
        """In der App bleibt nur MultiChat selbst, alles andere oeffnet der Browser des Nutzers."""
        if not self.main or kind == WebKit2.PolicyDecisionType.RESPONSE:
            return False
        action = decision.get_navigation_action()
        uri = action.get_request().get_uri()
        if kind == WebKit2.PolicyDecisionType.NEW_WINDOW_ACTION:
            _open_outside(uri)
            decision.ignore()
            return True
        # Seiten in eingebetteten Rahmen (die Videoplayer) duerfen laden, das Hauptfenster bleibt bei MultiChat
        if self.home and action.get_frame_name() is None and action.is_user_gesture() and not uri.startswith(self.home) \
                and action.get_navigation_type() == WebKit2.NavigationType.LINK_CLICKED:
            _open_outside(uri)
            decision.ignore()
            return True
        return False

    def color(self, text, alpha=1.0):
        c = Gdk.RGBA()
        c.parse(text)
        c.alpha = alpha
        self.view.set_background_color(c)

    def load_url(self, url):
        self.home = url if self.main else None
        ui(lambda: self.view.load_uri(url))

    def load_html(self, html):
        ui(lambda: self.view.load_html(html, None))

    def show(self):
        ui(lambda: (self.win.show_all(), self.main and self.win.present()) and None)

    def hide(self):
        ui(self.win.hide)

    def minimize(self):
        ui(self.win.iconify)

    def restore(self):
        ui(lambda: (self.win.deiconify(), self.win.present()) and None)

    def destroy(self):
        def end():
            if self in windows:
                windows.remove(self)
                self.win.destroy()
        ui(end, wait=False)

    def create_file_dialog(self, kind, directory="", save_filename="", file_types=()):
        """Dateifenster des Desktops, in Flatpak ueber das Portal. Wartet, bis der Nutzer fertig ist."""
        done, out = threading.Event(), {}

        def show():
            save = kind == FileDialog.SAVE
            box = out["box"] = Gtk.FileChooserNative.new(None, self.win, Gtk.FileChooserAction.SAVE if save else Gtk.FileChooserAction.OPEN, None, None)
            if directory:
                box.set_current_folder(directory)
            if save:
                box.set_do_overwrite_confirmation(True)
                box.set_current_name(save_filename)
            for text in file_types:
                name, _, pattern = text.rstrip(")").rpartition(" (")
                f = Gtk.FileFilter()
                f.set_name(name)
                f.add_pattern(pattern)
                box.add_filter(f)

            def ready(_box, answer):
                if answer == Gtk.ResponseType.ACCEPT:
                    out["path"] = box.get_filename()
                # Erst danach wegraeumen: GTK arbeitet hier noch mit dem Fenster, aeltere Fassungen stuerzen sonst ab
                GLib.idle_add(lambda: box.destroy() and False)
                done.set()
            box.connect("response", ready)
            box.show()
        ui(show)
        done.wait()
        return (out["path"],) if out.get("path") else None

    def evaluate_js(self, code):
        """Ergebnis eines JavaScript-Ausdrucks. Nicht aus dem Fenster-Thread aufrufen."""
        done, out = threading.Event(), {}

        def ready(view, result):
            try:
                value = view.evaluate_javascript_finish(result)
                text = None if value is None or value.is_undefined() else value.to_json(0)
                out["value"] = None if text is None else json.loads(text)
            except GLib.Error as e:
                # Ergebnisse ohne JSON-Form (etwa ein Promise) sind kein Fehler, unter Windows kommt dann auch nichts zurueck
                if not e.matches(WebKit2.JavascriptError.quark(), WebKit2.JavascriptError.INVALID_RESULT):
                    out["error"] = JavascriptException(e.message)
            done.set()
        ui(lambda: self.view.evaluate_javascript(code, -1, None, None, None, ready))
        if not done.wait(10):
            return None
        if "error" in out:
            raise out["error"]
        return out.get("value")


def create_window(title, url=None, html=None, **options):
    return ui(lambda: Window(title, url, html, **options))


def start(**_):
    GLib.set_prgname(APP)
    GLib.set_application_name("MultiChat")
    Gtk.main()
    for w in windows[:]:
        w.win.destroy()
