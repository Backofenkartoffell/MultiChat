"""Symbol neben der Uhr und sein kleines Menue im MultiChat-Design.

Alles hier laeuft im Fenster-Thread von pywebview (Windows Forms). Klicks
gehen in eigene Threads, damit eine Update-Suche nichts einfriert.
"""
import ctypes
import threading
from ctypes import wintypes

user32 = ctypes.WinDLL("user32")
user32.MonitorFromPoint.argtypes, user32.MonitorFromPoint.restype = [wintypes.POINT, wintypes.DWORD], wintypes.HMONITOR
OPEN, UPDATE, QUIT = "\ue8a7", "\ue896", "\ue8bb"  # Zeichen aus "Segoe MDL2 Assets"
# Hintergrund, beim Ueberfahren, Rand, Schrift, blasse Schrift: wie in style.css
COLORS = {"dark": ("#1b1e24", "#2d323c", "#3a404c", "#e8eaee", "#9aa1ad"), "light": ("#f3f4f7", "#dfe2e8", "#cfd4dc", "#1b1e24", "#596170"),
          "oled": ("#0b0b0c", "#1f1f22", "#2f2f34", "#e8eaee", "#9aa1ad"), "glass": ("#2a3140", "#3b4456", "#4a5468", "#e8eaee", "#b4bbc8")}


def _scale(x, y):
    dx, dy = wintypes.UINT(), wintypes.UINT()
    try:
        ctypes.WinDLL("shcore").GetDpiForMonitor(user32.MonitorFromPoint(wintypes.POINT(x, y), 2), 0, ctypes.byref(dx), ctypes.byref(dy))
    except OSError:
        pass
    return (dx.value or 96) / 96


def available():
    return True


def _later(fn):
    threading.Thread(target=fn, daemon=True).start()


class Tray:
    """look() liefert Design und Texte, on_open/on_quit sind die Aktionen, on_update(sagen) sucht oder installiert."""

    def __init__(self, look, on_open, on_update, on_quit):
        self.look, self.on_open, self.on_update, self.on_quit = look, on_open, on_update, on_quit
        self.icon = self.popup = self.update = None
        self.hooked = False

    def show(self, form):
        from System import Action

        def make():
            from System.Drawing import Icon
            from System.Windows.Forms import MouseButtons, MouseEventHandler, NotifyIcon, SystemInformation
            if self.icon:
                return
            icon = NotifyIcon()
            icon.Icon = Icon(form.Icon, SystemInformation.SmallIconSize)
            icon.Text = "MultiChat"

            def click(_, e):
                if e.Button == MouseButtons.Left:
                    _later(self.on_open)
                elif e.Button == MouseButtons.Right:
                    self.menu()
            icon.MouseClick += MouseEventHandler(click)
            icon.Visible = True
            self.icon = icon
            if not self.hooked:  # sonst bliebe nach dem Beenden ein totes Symbol stehen
                self.hooked = True
                form.FormClosed += lambda *_: self._drop()
        form.Invoke(Action(make))

    def hide(self, form):
        from System import Action
        if self.icon:
            form.Invoke(Action(self._drop))

    def _drop(self):
        icon, self.icon = self.icon, None
        if self.popup:
            self.popup.Close()
        if icon:
            icon.Visible = False
            icon.Dispose()

    def say(self, text, busy=False):
        """Neue Beschriftung fuer den Update-Knopf, falls das Menue noch offen ist."""
        from System import Action
        popup, button = self.popup, self.update

        def put():
            if self.popup is popup:
                button.Text = "  " + text
                button.Enabled = not busy
        try:
            if popup:
                popup.BeginInvoke(Action(put))
        except Exception as e:  # inzwischen zugeklappt
            print("Menue am Symbol:", repr(e))

    def menu(self):
        from System import EventHandler
        from System.Drawing import (Bitmap, Color, ColorTranslator, ContentAlignment, Font, FontStyle, Graphics, GraphicsUnit,
                                    PointF, Size, SolidBrush)
        from System.Drawing.Text import TextRenderingHint
        from System.Windows.Forms import (AutoScaleMode, Button, Cursor, FlatStyle, Form, FormBorderStyle, FormStartPosition, Keys,
                                          KeyEventHandler, Label, Padding, Screen, TextImageRelation)
        if self.popup:
            self.popup.Close()
        look, at = self.look(), Cursor.Position
        z = _scale(at.X, at.Y)
        back, over, line, text, dim = (ColorTranslator.FromHtml(c) for c in COLORS.get(look["theme"], COLORS["dark"]))
        accent = ColorTranslator.FromHtml(look["accent"])

        def px(n):
            return round(n * z)

        def glyph(char, color):
            pic = Bitmap(px(18), px(18))
            g = Graphics.FromImage(pic)
            g.TextRenderingHint = TextRenderingHint.AntiAlias
            g.DrawString(char, Font("Segoe MDL2 Assets", 13 * z, FontStyle.Regular, GraphicsUnit.Pixel), SolidBrush(color), PointF(0, 2 * z))
            g.Dispose()
            return pic

        popup = Form()
        popup.AutoScaleMode = getattr(AutoScaleMode, "None")
        popup.FormBorderStyle = getattr(FormBorderStyle, "None")
        popup.StartPosition = FormStartPosition.Manual
        popup.ShowInTaskbar, popup.TopMost, popup.KeyPreview = False, True, True
        popup.Text, popup.BackColor, popup.ForeColor = "MultiChat Menü", back, text

        head = Label()
        head.Text, head.ForeColor = f"MultiChat {look['version']}", dim
        head.Font = Font("Segoe UI", 12 * z, FontStyle.Regular, GraphicsUnit.Pixel)
        head.SetBounds(px(16), px(8), px(220), px(24))
        head.TextAlign = ContentAlignment.MiddleLeft
        popup.Controls.Add(head)
        font = Font("Segoe UI", 14 * z, FontStyle.Regular, GraphicsUnit.Pixel)
        bold = Font("Segoe UI Semibold", 14 * z, FontStyle.Regular, GraphicsUnit.Pixel)

        def close_then(run):
            popup.Close()
            _later(run)

        def update():
            self.say(look["wait"], True)
            _later(lambda: self.on_update(self.say))

        buttons = []
        for i, (char, label, run) in enumerate(((OPEN, look["open"], lambda: close_then(self.on_open)), (UPDATE, look["update"], update),
                                                (QUIT, look["quit"], lambda: close_then(self.on_quit)))):
            b = Button()
            b.Text, b.Font, b.Image = "  " + label, bold if i == 0 else font, glyph(char, accent if i < 2 else text)
            b.FlatStyle, b.FlatAppearance.BorderSize = FlatStyle.Flat, 0
            b.BackColor, b.ForeColor = back, text
            b.FlatAppearance.MouseOverBackColor = b.FlatAppearance.MouseDownBackColor = over
            b.TextImageRelation = TextImageRelation.ImageBeforeText
            b.TextAlign = b.ImageAlign = ContentAlignment.MiddleLeft
            b.Padding = Padding(px(6), 0, 0, 0)
            b.UseMnemonic = False
            b.AutoEllipsis = True
            b.SetBounds(px(6), px(36 + i * 38), px(248), px(36))
            b.Click += EventHandler(lambda *_, run=run: run())
            popup.Controls.Add(b)
            buttons.append(b)
        popup.ClientSize = Size(px(260), px(36 + 3 * 38 + 4))

        area = Screen.FromPoint(at).WorkingArea
        popup.Left = max(area.Left + 8, min(at.X - popup.Width // 2, area.Right - popup.Width - 8))
        popup.Top = max(area.Top + 8, min(at.Y - popup.Height - 8, area.Bottom - popup.Height - 8))
        popup.Deactivate += EventHandler(lambda *_: popup.Close())
        popup.KeyDown += KeyEventHandler(lambda _, e: popup.Close() if e.KeyCode == Keys.Escape else None)

        def closed(*_):
            if self.popup is popup:
                self.popup = self.update = None
        popup.FormClosed += closed
        hwnd, dwm = popup.Handle.ToInt64(), ctypes.WinDLL("dwmapi")
        for key, value in ((33, 2), (34, line.R | line.G << 8 | line.B << 16)):  # runde Ecken, Randfarbe (Windows 11)
            dwm.DwmSetWindowAttribute(wintypes.HWND(hwnd), key, ctypes.byref(ctypes.c_int(value)), 4)
        self.popup, self.update = popup, buttons[1]
        popup.Show()
        popup.Activate()
