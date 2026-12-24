"""Eigene Titelleiste und durchsichtiges Glas fuer das Programmfenster (Windows 11).

Der normale Fensterrahmen bleibt erhalten, nur die Titelleiste faellt weg. So
funktionieren Schatten, Andocken und Groesse aendern weiter. Die Leiste selbst
zeichnet die Seite; Ziehen und Doppelklick uebernimmt WebView2 (app-region: drag).
"""
import ctypes
import time
from ctypes import wintypes

import glas

WM_WINDOWPOSCHANGED, WM_DESTROY = 0x47, 0x02
WM_QUERYENDSESSION, WM_ENDSESSION = 0x11, 0x16
WM_NCCALCSIZE, WM_CLOSE, WM_NCLBUTTONDOWN, HTTOP = 0x83, 0x10, 0xA1, 12
FRAME_CHANGED = 0x0020 | 0x0002 | 0x0001 | 0x0004 | 0x0010  # Position, Groesse, Reihenfolge und Fokus bleiben

user32 = ctypes.WinDLL("user32")
dwm = ctypes.WinDLL("dwmapi")
gdi32 = ctypes.WinDLL("gdi32")
comctl = ctypes.WinDLL("comctl32")

LRESULT = ctypes.c_ssize_t
SUBCLASS = ctypes.WINFUNCTYPE(LRESULT, wintypes.HWND, wintypes.UINT, wintypes.WPARAM, wintypes.LPARAM,
                              ctypes.c_size_t, ctypes.c_size_t)
comctl.SetWindowSubclass.argtypes = [wintypes.HWND, SUBCLASS, ctypes.c_size_t, ctypes.c_size_t]
comctl.DefSubclassProc.argtypes = [wintypes.HWND, wintypes.UINT, wintypes.WPARAM, wintypes.LPARAM]
comctl.DefSubclassProc.restype = LRESULT
user32.SetWindowPos.argtypes = [wintypes.HWND, wintypes.HWND] + [ctypes.c_int] * 4 + [wintypes.UINT]
user32.SendMessageW.argtypes = user32.PostMessageW.argtypes = [
    wintypes.HWND, wintypes.UINT, wintypes.WPARAM, wintypes.LPARAM]
for f in (user32.IsWindow, user32.IsZoomed, user32.GetDpiForWindow):
    f.argtypes = [wintypes.HWND]
user32.ShowWindow.argtypes = [wintypes.HWND, ctypes.c_int]
user32.GetWindowPlacement.argtypes = user32.SetWindowPlacement.argtypes = [wintypes.HWND, ctypes.c_void_p]
user32.MonitorFromWindow.argtypes, user32.MonitorFromWindow.restype = [wintypes.HWND, wintypes.DWORD], wintypes.HMONITOR
user32.GetMonitorInfoW.argtypes = [wintypes.HMONITOR, ctypes.c_void_p]
user32.GetWindowLongPtrW.argtypes, user32.GetWindowLongPtrW.restype = [wintypes.HWND, ctypes.c_int], ctypes.c_ssize_t
user32.SetWindowLongPtrW.argtypes = [wintypes.HWND, ctypes.c_int, ctypes.c_ssize_t]
gdi32.CreateRectRgn.restype = wintypes.HRGN
gdi32.DeleteObject.argtypes = [wintypes.HGDIOBJ]
dwm.DwmSetWindowAttribute.argtypes = dwm.DwmGetWindowAttribute.argtypes = [
    wintypes.HWND, wintypes.DWORD, ctypes.c_void_p, wintypes.DWORD]


class AccentPolicy(ctypes.Structure):
    _fields_ = [("state", ctypes.c_int), ("flags", ctypes.c_int), ("color", ctypes.c_uint), ("anim", ctypes.c_int)]


class CompositionData(ctypes.Structure):
    _fields_ = [("attribute", ctypes.c_int), ("data", ctypes.c_void_p), ("size", ctypes.c_size_t)]


class Placement(ctypes.Structure):
    _fields_ = [("length", wintypes.UINT), ("flags", wintypes.UINT), ("show", wintypes.UINT),
                ("min", wintypes.POINT), ("max", wintypes.POINT), ("normal", wintypes.RECT)]


class MonitorInfo(ctypes.Structure):
    _fields_ = [("size", wintypes.DWORD), ("monitor", wintypes.RECT), ("work", wintypes.RECT), ("flags", wintypes.DWORD)]


class BlurBehind(ctypes.Structure):
    _fields_ = [("flags", wintypes.DWORD), ("enable", wintypes.BOOL), ("region", wintypes.HRGN),
                ("maximized", wintypes.BOOL)]


user32.SetWindowCompositionAttribute.argtypes = [wintypes.HWND, ctypes.POINTER(CompositionData)]
dwm.DwmEnableBlurBehindWindow.argtypes = [wintypes.HWND, ctypes.POINTER(BlurBehind)]


class ProcessEntry(ctypes.Structure):
    _fields_ = [("size", wintypes.DWORD), ("usage", wintypes.DWORD), ("pid", wintypes.DWORD), ("heap", ctypes.c_size_t),
                ("module", wintypes.DWORD), ("threads", wintypes.DWORD), ("parent", wintypes.DWORD), ("prio", ctypes.c_long),
                ("flags", wintypes.DWORD), ("exe", ctypes.c_wchar * 260)]


class MemoryCounters(ctypes.Structure):
    _fields_ = [("size", wintypes.DWORD), ("faults", wintypes.DWORD)] + [(n, ctypes.c_size_t) for n in (
        "peak", "working", "a", "b", "c", "d", "pagefile", "peakfile", "private", "private_working")] + [("shared", ctypes.c_ulonglong)]


def tree(parents, root):
    """root und alle Prozesse, die von ihm abstammen. parents: Prozess -> Elternprozess"""
    found, more = {root}, True
    while more:
        new = {p for p, q in parents.items() if q in found} - found
        found |= new
        more = bool(new)
    return found


def usage():
    """MultiChat samt eingebautem Browser: Arbeitsspeicher in MB, so wie im Task-Manager, und bisherige Rechenzeit in Sekunden."""
    k = ctypes.WinDLL("kernel32")
    k.CreateToolhelp32Snapshot.restype = k.OpenProcess.restype = wintypes.HANDLE
    k.Process32FirstW.argtypes = k.Process32NextW.argtypes = [wintypes.HANDLE, ctypes.c_void_p]
    k.K32GetProcessMemoryInfo.argtypes = [wintypes.HANDLE, ctypes.c_void_p, wintypes.DWORD]
    k.CloseHandle.argtypes = [wintypes.HANDLE]
    k.GetProcessTimes.argtypes = [wintypes.HANDLE] + [ctypes.c_void_p] * 4
    snap, e, parents = k.CreateToolhelp32Snapshot(2, 0), ProcessEntry(), {}
    e.size = ctypes.sizeof(e)
    ok = k.Process32FirstW(snap, ctypes.byref(e))
    while ok:
        parents[e.pid] = e.parent
        ok = k.Process32NextW(snap, ctypes.byref(e))
    k.CloseHandle(snap)
    total = ticks = 0
    for pid in tree(parents, k.GetCurrentProcessId()):
        h = k.OpenProcess(0x1000, False, pid)
        if not h:
            continue
        m = MemoryCounters()
        # Aeltere Windows-Versionen kennen die letzten zwei Felder nicht
        for size in (ctypes.sizeof(m), MemoryCounters.private_working.offset):
            if k.K32GetProcessMemoryInfo(h, ctypes.byref(m), size):
                total += m.private_working or m.private
                break
        t = [ctypes.c_ulonglong() for _ in range(4)]  # Start, Ende, im System, im Programm
        if k.GetProcessTimes(h, *map(ctypes.byref, t)):
            ticks += t[2].value + t[3].value
        k.CloseHandle(h)
    return total / 1048576, ticks / 1e7


moved = None    # wird aufgerufen, wenn das Fenster bewegt oder vergroessert wurde
closing = None  # ... und bevor es verschwindet
full = False    # Vollbild: kein Rahmen, der abzuziehen waere
ending = False  # Windows faehrt herunter oder meldet ab, dann nie nachfragen


@SUBCLASS
def _proc(hwnd, msg, wparam, lparam, _id, _ref):
    global ending
    if msg == WM_QUERYENDSESSION:
        ending = True
    if msg == WM_ENDSESSION:
        ending = bool(wparam)
    if msg == WM_DESTROY and closing:
        closing()
    if msg == WM_WINDOWPOSCHANGED and moved:
        moved()
    if msg == WM_NCCALCSIZE and wparam and full:
        return 0
    if msg == WM_NCCALCSIZE and wparam:
        rect = ctypes.cast(lparam, ctypes.POINTER(wintypes.RECT))[0]
        top = rect.top
        result = comctl.DefSubclassProc(hwnd, msg, wparam, lparam)
        if user32.IsZoomed(hwnd):  # maximiert ragt der Rahmen ueber den Bildschirm hinaus
            dpi = user32.GetDpiForWindow(hwnd)
            top += user32.GetSystemMetricsForDpi(33, dpi) + user32.GetSystemMetricsForDpi(92, dpi)
        rect.top = top
        return result
    return comctl.DefSubclassProc(hwnd, msg, wparam, lparam)


MENU = {"spellcheck", "undo", "redo", "cut", "copy", "paste", "pasteAndMatchStyle", "selectAll", "emoji"}


def _menu(_sender, args):
    """Rechtsklick: nur in Textfeldern und bei markiertem Text, ohne die Eintraege des Browsers (Neu laden, Drucken ...)."""
    try:
        target, items = args.ContextMenuTarget, args.MenuItems
        if not (target.IsEditable or target.HasSelection):
            args.Handled = True
            return
        for item in list(items):
            if item.Kind != item.Kind.Separator and item.Name not in MENU:
                items.Remove(item)
        # Striche, die jetzt am Rand oder doppelt stehen
        last = True
        for item in list(items):
            line = item.Kind == item.Kind.Separator
            if line and last:
                items.Remove(item)
            else:
                last = line
        if items.Count and items[items.Count - 1].Kind == items[0].Kind.Separator:
            items.RemoveAt(items.Count - 1)
    except Exception as e:
        print("Rechtsklick:", repr(e))


class Frame:
    """Steuert das Fenster von pywebview. Ohne attach() ist alles wirkungslos."""

    def __init__(self):
        self.form = self.view = self.hwnd = None
        self.blur = self.timer = None
        self.before = None  # Lage und Rahmen vor dem Vollbild
        self.main = None  # pywebview-Fenster mit eigener Titelleiste, alle anderen laufen still im Hintergrund
        self.frost = 0
        self.normal = None  # Farben und Hintergrundart vor dem Glas

    @property
    def native(self):
        return self.hwnd is not None

    def hook(self):
        """Klinkt sich in pywebview ein. Muss vor webview.start() laufen."""
        from webview.platforms import edgechromium
        original = edgechromium.EdgeChrome.on_webview_ready
        frame = self

        def ready(browser, sender, args):
            if args.IsSuccess:
                if frame.main and browser.pywebview_window is not frame.main:
                    frame.quiet(browser.form, sender.CoreWebView2)
                    original(browser, sender, args)
                    return
                try:
                    sender.CoreWebView2.ContextMenuRequested += _menu
                    sender.CoreWebView2.Settings.IsNonClientRegionSupportEnabled = True
                    frame.attach(browser.form, browser.webview)
                except Exception as e:  # alte WebView2-Version: dann bleibt die Windows-Titelleiste
                    print("Eigene Titelleiste nicht moeglich:", repr(e))
            original(browser, sender, args)
            if args.IsSuccess:  # pywebview schaltet das Menue ab, _menu laesst nur Passendes uebrig
                sender.CoreWebView2.Settings.AreDefaultContextMenusEnabled = True

        edgechromium.EdgeChrome.on_webview_ready = ready

    @staticmethod
    def quiet(form, core):
        """Hintergrundfenster: stumm, nicht in Taskleiste und Alt+Tab."""
        core.IsMuted = True
        hwnd, get, put = form.Handle.ToInt64(), user32.GetWindowLongPtrW, user32.SetWindowLongPtrW
        get.argtypes, get.restype = [wintypes.HWND, ctypes.c_int], ctypes.c_ssize_t
        put.argtypes = [wintypes.HWND, ctypes.c_int, ctypes.c_ssize_t]
        user32.ShowWindow(hwnd, 0)
        put(hwnd, -20, (get(hwnd, -20) | 0x80 | 0x08000000) & ~0x40000)  # TOOLWINDOW, NOACTIVATE, nicht APPWINDOW
        user32.ShowWindow(hwnd, 4)

    def attach(self, form, view):
        hwnd = form.Handle.ToInt64()
        if not comctl.SetWindowSubclass(hwnd, _proc, 1, 0):
            raise OSError("SetWindowSubclass")
        user32.SetWindowPos(hwnd, None, 0, 0, 0, 0, FRAME_CHANGED)
        self.form, self.view, self.hwnd = form, view, hwnd

    def _ui(self, fn, wait=True):
        from System import Action
        if wait:
            self.form.Invoke(Action(fn))
        else:
            self.form.BeginInvoke(Action(fn))

    def action(self, name):
        if not self.native:
            return
        if name == "min":
            user32.ShowWindow(self.hwnd, 6)
        elif name == "full":
            self._ui(self._full)
        elif name == "max":
            user32.ShowWindow(self.hwnd, 9 if user32.IsZoomed(self.hwnd) else 3)
        elif name == "close":
            user32.PostMessageW(self.hwnd, WM_CLOSE, 0, 0)
        elif name == "resize-top":
            self._ui(self._resize_top, wait=False)

    def _full(self):
        """Vollbild an oder aus. Der Rahmen kommt weg, damit das Fenster auch die Taskleiste verdeckt."""
        global full
        h = self.hwnd
        if self.before:
            place, style = self.before
            self.before, full = None, False
            self._edge(True)
            user32.SetWindowLongPtrW(h, -16, style)
            user32.SetWindowPlacement(h, ctypes.byref(place))
            user32.SetWindowPos(h, None, 0, 0, 0, 0, FRAME_CHANGED)
            return
        place = Placement(ctypes.sizeof(Placement))
        user32.GetWindowPlacement(h, ctypes.byref(place))
        if user32.IsZoomed(h):
            user32.ShowWindow(h, 9)
        style = user32.GetWindowLongPtrW(h, -16)
        info = MonitorInfo(ctypes.sizeof(MonitorInfo))
        user32.GetMonitorInfoW(user32.MonitorFromWindow(h, 2), ctypes.byref(info))
        self.before, full = (place, style), True
        self._edge(False)
        user32.SetWindowLongPtrW(h, -16, style & ~0x00CF0000)  # ohne Titel, Rahmen und Systemknoepfe
        m = info.monitor
        user32.SetWindowPos(h, None, m.left, m.top, m.right - m.left, m.bottom - m.top, 0x0020 | 0x0004)

    def _edge(self, on):
        """Windows 11 zeichnet um das Fenster eine halbdurchsichtige Linie und runde Ecken. Im Vollbild schiene dort
        der Hintergrund durch."""
        self._attr(33, 0 if on else 1)    # Ecken: Vorgabe oder eckig
        self._attr(34, -1 if on else -2)  # Linie: Vorgabe oder keine

    def _resize_top(self):
        if not user32.GetAsyncKeyState(1) & 0x8000 or user32.IsZoomed(self.hwnd):
            return  # Maustaste ist schon wieder los
        p = wintypes.POINT()
        user32.GetCursorPos(ctypes.byref(p))
        user32.ReleaseCapture()
        user32.SendMessageW(self.hwnd, WM_NCLBUTTONDOWN, HTTOP, (p.y & 0xFFFF) << 16 | p.x & 0xFFFF)

    def glass(self, on, frost):
        """Fenster durchsichtig machen, frost 0 bis 100. True, wenn es geklappt hat."""
        if not self.native:
            return False
        done = []
        self._ui(lambda: done.append(self._glass(on, frost)))
        return done[0]

    def _attr(self, key, value=None):
        v = ctypes.c_int(0 if value is None else value)
        call = dwm.DwmGetWindowAttribute if value is None else dwm.DwmSetWindowAttribute
        call(self.hwnd, key, ctypes.byref(v), 4)
        return v.value

    def _accent(self, state):
        p = AccentPolicy(state, 0, 0x01000000 if state else 0, 0)
        d = CompositionData(19, ctypes.cast(ctypes.byref(p), ctypes.c_void_p), ctypes.sizeof(p))
        return bool(user32.SetWindowCompositionAttribute(self.hwnd, ctypes.byref(d)))

    def _see_through(self, on):
        region = gdi32.CreateRectRgn(0, 0, -1, -1)
        dwm.DwmEnableBlurBehindWindow(self.hwnd, ctypes.byref(BlurBehind(3, on, region, 0)))
        gdi32.DeleteObject(region)

    def _start_blur(self):
        global moved, closing
        try:
            self.blur = glas.Blur(self.hwnd)
            self.blur.set(40 * (self.frost / 100) ** 1.5)  # unten feiner, damit der Anfang weich ist
            moved, closing = self._moved, self._stop_blur
            if not self.timer:
                from System import EventHandler
                from System.Windows.Forms import Timer
                self.timer = Timer()
                self.timer.Interval = 50
                self.timer.Tick += EventHandler(self._tick)
            self.timer.Start()
            return True
        except Exception as e:
            print("Stufenloses Glas nicht moeglich:", repr(e))
            self._stop_blur()
            return False

    def _stop_blur(self):
        global moved, closing
        moved = closing = None
        if self.timer:
            self.timer.Stop()
        if self.blur:
            self.blur.close()
            self.blur = None

    def can_frost(self):
        return True

    def look(self):
        """Anordnung der Fensterknoepfe, unter Windows immer gleich."""
        return None

    def pause(self, on):
        """Verstecktes Fenster braucht kein Glas nachzuzeichnen und wenig Speicher."""
        if self.native and self.blur and self.timer:
            self._ui(self.timer.Stop if on else self.timer.Start)
        self._low(on)

    def _low(self, on):
        """Bittet den eingebauten Browser, Zwischenspeicher freizugeben. Seite und Chat laufen dabei weiter."""
        def do():
            from Microsoft.Web.WebView2.Core import CoreWebView2MemoryUsageTargetLevel as Level
            self.view.CoreWebView2.MemoryUsageTargetLevel = Level.Low if on else Level.Normal
        try:
            if self.native:
                self._ui(do)
                return True
        except Exception as e:  # alte WebView2-Version
            print("Speicher:", repr(e))
        return False

    def trim(self):
        """Einmal aufraeumen, danach darf der Browser wieder normal arbeiten."""
        if not self._low(True):
            return False
        time.sleep(2)
        return self._low(False)

    def _simple(self):
        return self._accent(4 if self.frost else 0)

    def _moved(self):
        try:
            self.blur.sync()
        except Exception as e:
            print("Glas:", repr(e))

    def _tick(self, *_):
        if not self.blur or not user32.IsWindow(self.hwnd):
            self.timer.Stop()
            return
        try:
            if not self.blur.outdated():
                self.blur.refresh()
                return
        except Exception as e:
            print("Glas:", repr(e))
        self._stop_blur()
        if not self._start_blur():
            self._simple()

    def _glass(self, on, frost):
        from System.Drawing import Color
        if on:
            self.frost = max(0, min(100, frost))
            if self.blur:
                self.blur.set(40 * (self.frost / 100) ** 1.5)
                return True
            if not self.normal:
                self.normal = (self.form.BackColor, self.view.DefaultBackgroundColor, self._attr(38))
            self.form.BackColor = Color.Black  # Schwarz gilt fuer Windows hier als durchsichtig
            self.view.DefaultBackgroundColor = Color.Transparent
            self._attr(38, 1)
            self._see_through(True)
            self._accent(0)
            ok = self._start_blur() or self._simple()
            self.form.Refresh()
            return ok
        if self.normal:
            self._stop_blur()
            self._accent(0)
            self._see_through(False)
            self.form.BackColor, self.view.DefaultBackgroundColor = self.normal[:2]
            self._attr(38, self.normal[2])
            self.normal = None
            self.form.Refresh()
        return False
