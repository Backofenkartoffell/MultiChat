"""Stufenlos unscharfes Glas: ein Live-Bild von allem hinter dem Fenster.

Windows selbst kennt nur eine feste Unschaerfe. Darum holt sich diese Datei ueber
DirectComposition den Desktop und die Fenster dahinter und zeichnet sie selbst
unscharf. Die drei Dwmp-Funktionen sind nicht dokumentiert; schlaegt etwas fehl,
nimmt fenster.py die einfache Windows-Unschaerfe. Alles laeuft im Fenster-Thread
und nur auf der Grafikkarte, das Bild selbst bekommt das Programm nie zu sehen.
"""
import ctypes
import uuid
from ctypes import wintypes

P, F, HWND = ctypes.c_void_p, ctypes.c_float, wintypes.HWND
user32 = ctypes.WinDLL("user32")
user32.FindWindowW.restype = HWND
user32.GetWindowRect.argtypes = [HWND, P]
user32.ClientToScreen.argtypes = [HWND, P]
user32.GetClientRect.argtypes = [HWND, P]
for f in (user32.IsWindowVisible, user32.IsIconic):
    f.argtypes = [HWND]
ENUM = ctypes.WINFUNCTYPE(wintypes.BOOL, HWND, wintypes.LPARAM)
user32.EnumWindows.argtypes = [ENUM, wintypes.LPARAM]


class WindowAttribute(ctypes.Structure):
    _fields_ = [("attribute", ctypes.c_int), ("data", P), ("size", ctypes.c_size_t)]


class Thumbnail(ctypes.Structure):
    _fields_ = [("flags", wintypes.DWORD), ("target", wintypes.RECT), ("source", wintypes.RECT),
                ("opacity", ctypes.c_ubyte), ("visible", wintypes.BOOL), ("client_only", wintypes.BOOL)]


user32.SetWindowCompositionAttribute.argtypes = [HWND, P]


def _check(result):
    if result < 0:
        raise OSError(f"Glas: 0x{result & 0xffffffff:08x}")


def _guid(text):
    return (ctypes.c_byte * 16)(*uuid.UUID(text).bytes_le)


def _call(obj, index, *args):
    """Ruft Methode Nr. index eines COM-Objekts auf. args: Paare aus Typ und Wert."""
    table = ctypes.cast(ctypes.cast(obj, ctypes.POINTER(P))[0], ctypes.POINTER(P))
    fn = ctypes.WINFUNCTYPE(ctypes.c_long, P, *[a[0] for a in args])(table[index])
    _check(fn(obj, *[a[1] for a in args]))


def _make(obj, index, *args):
    out = P()
    _call(obj, index, *args, (P, ctypes.addressof(out)))
    return out


def _query(obj, text):
    guid = _guid(text)
    return _make(obj, 0, (P, ctypes.addressof(guid)))


def _release(obj):
    if obj:
        table = ctypes.cast(ctypes.cast(obj, ctypes.POINTER(P))[0], ctypes.POINTER(P))
        ctypes.WINFUNCTYPE(ctypes.c_ulong, P)(table[2])(obj)


class Blur:
    def __init__(self, hwnd):
        self.hwnd = hwnd
        self.objects, self.thumbs = [], []
        self.sigma = 0
        self.layers, self.waiting, self.seen = [], False, None
        try:
            self._build()
        except Exception:
            self.close()
            raise

    def _keep(self, obj):
        self.objects.append(obj)
        return obj

    def _exclude(self, on):
        """Das eigene Fenster darf nicht in seinem eigenen Hintergrund auftauchen."""
        flag = wintypes.BOOL(on)
        user32.SetWindowCompositionAttribute(self.hwnd, ctypes.byref(WindowAttribute(13, ctypes.addressof(flag), 4)))

    @staticmethod
    def _desktop():
        hwnd, r = user32.FindWindowW("Progman", None), wintypes.RECT()
        user32.GetWindowRect(hwnd, ctypes.byref(r))
        return hwnd, (r.left, r.top, r.right, r.bottom)

    def _build(self):
        self.dwm = ctypes.WinDLL("dwmapi")
        self.dwm.DwmUnregisterThumbnail.argtypes = [P]
        create_thumb, create_windows, self.update_windows = self.dwm[147], self.dwm[163], self.dwm[164]
        create_thumb.argtypes = [HWND, HWND, wintypes.DWORD, P, P, P, P]
        create_windows.argtypes = [HWND, P, P, P]
        self.update_windows.argtypes = [P, P, wintypes.DWORD, P, wintypes.DWORD, P, P, wintypes.DWORD]

        d3d = P()
        _check(ctypes.WinDLL("d3d11").D3D11CreateDevice(None, 1, None, 0x20, None, 0, 7, ctypes.byref(d3d), None, None))
        self._keep(d3d)
        dxgi = self._keep(_query(d3d, "54ec77fa-1377-44e6-8c32-88fd5f44c84c"))
        self.dev, guid = P(), _guid("5f4633fe-1e08-4cb8-8c75-ce24333f5602")
        _check(ctypes.WinDLL("dcomp").DCompositionCreateDevice3(dxgi, ctypes.byref(guid), ctypes.byref(self.dev)))
        self._keep(self.dev)
        effects = self._keep(_query(self.dev, "0987cb06-f916-48bf-8d35-ce7641781bd9"))

        self._exclude(True)
        self.desktop = self._desktop()
        progman, (left, top, right, bottom) = self.desktop
        self.area, self.size = wintypes.RECT(left, top, right, bottom), wintypes.SIZE(right - left, bottom - top)
        full = wintypes.RECT(0, 0, right - left, bottom - top)

        target = self._keep(_make(self.dev, 24, (HWND, self.hwnd), (wintypes.BOOL, 0)))
        self.root = self._keep(_make(self.dev, 6))     # verschoben und unscharf
        self.cut = self._keep(_make(self.dev, 6))      # nur der Ausschnitt hinter dem Fenster
        self.blur = self._keep(_make(effects, 24))
        _call(self.blur, 6, (ctypes.c_uint, 1))        # Raender nicht ausblenden

        wallpaper, thumb = P(), P()
        info = Thumbnail(0x0400001F, full, full, 255, 1, 0)
        _check(create_thumb(self.hwnd, progman, 2, ctypes.byref(info), self.dev, ctypes.byref(wallpaper), ctypes.byref(thumb)))
        self._keep(wallpaper)
        self.thumbs.append(thumb)
        # Zwei gleiche Bilder der Fenster: eins ist zu sehen, das andere wird erneuert.
        for _ in range(2):
            windows, thumb = P(), P()
            _check(create_windows(self.hwnd, self.dev, ctypes.byref(windows), ctypes.byref(thumb)))
            self._keep(windows)
            self.thumbs.append(thumb)
            self.layers.append((windows, thumb))
            self._update(thumb)

        self.wallpaper = wallpaper
        _call(self.cut, 16, (P, wallpaper), (wintypes.BOOL, 0), (P, None))
        _call(self.cut, 16, (P, self.layers[0][0]), (wintypes.BOOL, 1), (P, wallpaper))
        _call(self.root, 16, (P, self.cut), (wintypes.BOOL, 0), (P, None))
        _call(target, 3, (P, self.root))
        self.seen = self._windows()
        self.sync()

    def set(self, sigma):
        self.sigma = sigma
        if sigma >= 0.1:
            _call(self.blur, 5, (F, sigma))
        _call(self.root, 10, (P, self.blur if sigma >= 0.1 else None))
        self.sync()

    def sync(self):
        """Ausschnitt an Lage und Groesse des Fensters anpassen."""
        if user32.IsIconic(self.hwnd):
            return
        p, c = wintypes.POINT(), wintypes.RECT()
        user32.ClientToScreen(self.hwnd, ctypes.byref(p))
        user32.GetClientRect(self.hwnd, ctypes.byref(c))
        x, y, edge = p.x - self.area.left, p.y - self.area.top, self.sigma * 3 + 2
        clip = (F * 4)(x - edge, y - edge, x + c.right + edge, y + c.bottom + edge)
        _call(self.cut, 14, (P, ctypes.addressof(clip)))
        _call(self.root, 4, (F, -x))
        _call(self.root, 6, (F, -y))
        _call(self.dev, 3)

    @staticmethod
    def _windows():
        """Reihenfolge und Lage aller sichtbaren Fenster."""
        found, r = [], wintypes.RECT()

        @ENUM
        def add(hwnd, _):
            if user32.IsWindowVisible(hwnd):
                user32.GetWindowRect(hwnd, ctypes.byref(r))
                found.append((hwnd, r.left, r.top, r.right, r.bottom))
            return True

        user32.EnumWindows(add, 0)
        return found

    def _update(self, thumb):
        own = (HWND * 1)(self.hwnd)
        _check(self.update_windows(thumb, None, 0, own, 1, ctypes.byref(self.area), ctypes.byref(self.size), 1))

    def refresh(self):
        """Regelmaessig aufrufen: zieht nach, wenn sich hinter dem Glas Fenster geaendert haben.

        Beim Erneuern zeigt Windows fuer ein Bild auch minimierte Fenster. Darum wird das
        verdeckte Bild erneuert und erst beim naechsten Aufruf eingetauscht.
        """
        if self.waiting:
            self.waiting = False
            old, new = self.layers
            _call(self.cut, 16, (P, new[0]), (wintypes.BOOL, 1), (P, self.wallpaper))
            _call(self.cut, 17, (P, old[0]))
            _call(self.dev, 3)
            self.layers.reverse()
            return
        now = self._windows()
        if now != self.seen:
            self._update(self.layers[1][1])
            self.seen, self.waiting = now, True

    def outdated(self):
        """Bildschirme geaendert oder Explorer neu gestartet."""
        return self._desktop() != self.desktop

    def close(self):
        for thumb in self.thumbs:
            self.dwm.DwmUnregisterThumbnail(thumb)
        for obj in reversed(self.objects):
            _release(obj)
        self.objects, self.thumbs, self.layers = [], [], []
        self._exclude(False)
