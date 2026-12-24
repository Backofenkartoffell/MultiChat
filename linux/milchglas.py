"""Echtes Milchglas hinter dem Fenster, wo der Desktop es unter Wayland anbietet.

Pantheon (elementary OS):  io_elementary_pantheon_shell_v1, dieselbe Unschaerfe wie beim Dock
KDE Plasma:                org_kde_kwin_blur_manager

Die Staerke gibt der Desktop vor. GTK kennt beide Schnittstellen nicht, darum spricht dieses Modul
direkt mit libwayland, ueber eine eigene Warteschlange, die GTK nicht in die Quere kommt.
Alles hier muss im Fenster-Thread laufen.
"""
import ctypes as C

from webview import WebKit2  # noqa: F401  legt die GTK-Fassung fest
from gi.repository import Gdk

P = C.c_void_p


class Message(C.Structure):
    _fields_ = [("name", C.c_char_p), ("signature", C.c_char_p), ("types", C.POINTER(P))]


class Interface(C.Structure):
    _fields_ = [("name", C.c_char_p), ("version", C.c_int), ("method_count", C.c_int), ("methods", C.POINTER(Message)),
                ("event_count", C.c_int), ("events", C.POINTER(Message))]


class Argument(C.Union):
    _fields_ = [("i", C.c_int32), ("u", C.c_uint32), ("s", C.c_char_p), ("o", P), ("n", C.c_uint32)]


LISTEN = C.CFUNCTYPE(None, P, P, C.c_uint32, C.c_char_p, C.c_uint32)
GONE = C.CFUNCTYPE(None, P, P, C.c_uint32)
_keep = []      # C-Strukturen, die so lange leben muessen wie das Programm


def _interface(name, *methods):
    """methods: (Name, Signatur). Die Typen der Argumente braucht libwayland nur zur Fehlersuche."""
    empty = (P * 8)()
    table = (Message * len(methods))(*[Message(n, s, empty) for n, s in methods])
    face = Interface(name, 1, len(methods), table, 0, None)
    _keep.extend((empty, table, face))
    return face


PANTHEON = _interface(b"io_elementary_pantheon_shell_v1", (b"get_panel", b"no"), (b"get_widget", b"no"),
                      (b"get_extended_behavior", b"no"), (b"get_greeter", b"no"))
PANEL = _interface(b"io_elementary_pantheon_panel_v1", (b"destroy", b""), (b"set_anchor", b"u"), (b"focus", b""), (b"set_size", b"ii"),
                   (b"set_hide_mode", b"u"), (b"request_visible_in_multitasking_view", b""), (b"add_blur", b"uuuuu"), (b"remove_blur", b""))
KWIN = _interface(b"org_kde_kwin_blur_manager", (b"create", b"no"), (b"unset", b"o"))
KBLUR = _interface(b"org_kde_kwin_blur", (b"commit", b""), (b"set_region", b"?o"), (b"release", b""))


class Blur:
    """found sagt, ob der Desktop Milchglas kann. set() darf beliebig oft kommen."""

    def __init__(self, win, view):
        self.win, self.view = win, view
        self.found, self.on, self.last, self.panel, self.kblur, self.surface = None, False, None, None, None, None
        try:
            self._connect()
        except (OSError, AttributeError, TypeError) as e:
            print("Milchglas:", repr(e))

    def _connect(self):
        display = Gdk.Display.get_default()
        if "Wayland" not in type(display).__name__:
            return
        self.gdk, self.wl = C.CDLL("libgdk-3.so.0"), C.CDLL("libwayland-client.so.0")
        gdk, wl = self.gdk, self.wl
        for f in (gdk.gdk_wayland_display_get_wl_display, gdk.gdk_wayland_window_get_wl_surface, gdk.gdk_wayland_display_get_wl_compositor,
                  wl.wl_display_create_queue, wl.wl_proxy_create_wrapper):
            f.argtypes, f.restype = [P], P
        wl.wl_proxy_set_queue.argtypes = wl.wl_display_roundtrip_queue.argtypes = [P, P]
        wl.wl_proxy_wrapper_destroy.argtypes = wl.wl_display_flush.argtypes = wl.wl_proxy_destroy.argtypes = [P]
        wl.wl_proxy_add_listener.argtypes = [P, P, P]
        wl.wl_proxy_marshal_array.argtypes = [P, C.c_uint32, C.POINTER(Argument)]
        make = wl.wl_proxy_marshal_array_constructor_versioned
        make.argtypes, make.restype = [P, C.c_uint32, C.POINTER(Argument), P, C.c_uint32], P
        self.display = gdk.gdk_wayland_display_get_wl_display(hash(display))
        self.compositor = gdk.gdk_wayland_display_get_wl_compositor(hash(display))
        queue = wl.wl_display_create_queue(self.display)
        wrapper = wl.wl_proxy_create_wrapper(self.display)
        wl.wl_proxy_set_queue(wrapper, queue)
        registry = make(wrapper, 1, (Argument * 1)(), C.addressof(Interface.in_dll(wl, "wl_registry_interface")), 1)
        wl.wl_proxy_wrapper_destroy(wrapper)
        names = {}
        listeners = (P * 2)(C.cast(LISTEN(lambda _d, _r, n, face, _v: names.setdefault(face, n)), P), C.cast(GONE(lambda *_: None), P))
        _keep.append(listeners)
        wl.wl_proxy_add_listener(registry, listeners, None)
        wl.wl_display_roundtrip_queue(self.display, queue)
        for face, kind in ((PANTHEON, "pantheon"), (KWIN, "kde")):
            if face.name in names:
                args = (Argument * 4)()
                args[0].u, args[1].s, args[2].u = names[face.name], face.name, 1
                self.manager = make(registry, 0, args, C.addressof(face), 1)
                self.found = kind
                break

    def _new(self, proxy, code, face, *objects):
        args = (Argument * (1 + len(objects)))()
        for i, o in enumerate(objects):
            args[i + 1].o = o
        return self.wl.wl_proxy_marshal_array_constructor_versioned(proxy, code, args, C.addressof(face), 1)

    def _send(self, proxy, code, *values):
        args = (Argument * max(1, len(values)))()
        for i, v in enumerate(values):
            if isinstance(v, tuple):
                args[i].o = v[0]
            else:
                args[i].i = v
        self.wl.wl_proxy_marshal_array(proxy, code, args)

    def _area(self):
        """Sichtbarer Teil des Fensters ohne den Schatten: links, oben, Breite, Hoehe."""
        spot = self.view.translate_coordinates(self.win, 0, 0) or (0, 0)
        size = self.view.get_allocation()
        return spot[0], spot[1], size.width, size.height

    def set(self, on):
        self.on = on
        self.update()

    def update(self):
        """Nach jeder Groessenaenderung, denn die Raender muessen zum Fenster passen."""
        if not self.found or not self.win.get_window() or not self.win.get_mapped():
            return
        surface = self.gdk.gdk_wayland_window_get_wl_surface(hash(self.win.get_window()))
        if surface != self.surface:     # nach dem Verstecken ist es ein neues Fenster
            self.surface, self.panel, self.kblur, self.last = surface, None, None, None
        want = self._area() if self.on else None
        if not surface or want == self.last:
            return
        self.last = want
        (self._pantheon if self.found == "pantheon" else self._kde)(want)
        self.wl.wl_display_flush(self.display)

    def _pantheon(self, area):
        if not self.panel:
            self.panel = self._new(self.manager, 0, PANEL, self.surface)
        if area:
            # Abstaende links, rechts, oben, unten: Den Schatten laesst Pantheon schon selbst weg.
            # Runde Ecken nur, wenn das Fenster einen Schatten hat, also nicht maximiert ist.
            self._send(self.panel, 6, 0, 0, 0, 0, 12 if area[0] else 0)
        else:
            self._send(self.panel, 7)

    def _kde(self, area):
        if not area:
            self._send(self.manager, 1, (self.surface,))
            return
        region = self._new(self.compositor, 1, Interface.in_dll(self.wl, "wl_region_interface"))
        self._send(region, 1, *area)
        self.kblur = self._new(self.manager, 0, KBLUR, self.surface)
        self._send(self.kblur, 1, (region,))
        self._send(self.kblur, 0)
        self._send(region, 0)
        self.wl.wl_proxy_destroy(region)
