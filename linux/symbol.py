"""Symbol neben der Uhr unter Linux (StatusNotifierItem mit dem Menue des Desktops).

KDE, Cinnamon, XFCE und andere zeigen es von Haus aus, GNOME nur mit einer Erweiterung, Pantheon gar nicht.
available() sagt, ob gerade jemand zusieht. Ohne Symbol bietet MultiChat das Weiterlaufen im Hintergrund nicht an.
"""
import threading

from webview import APP, ui  # legt die GTK-Fassung fest, darum vor gi.repository
from gi.repository import Gio, GLib

WATCHER = "org.kde.StatusNotifierWatcher"
ITEM_PATH, MENU_PATH = "/StatusNotifierItem", "/MenuBar"
ITEM = """<node><interface name="org.kde.StatusNotifierItem">
<property name="Category" type="s" access="read"/><property name="Id" type="s" access="read"/>
<property name="Title" type="s" access="read"/><property name="Status" type="s" access="read"/>
<property name="IconName" type="s" access="read"/><property name="ItemIsMenu" type="b" access="read"/>
<property name="Menu" type="o" access="read"/>
<method name="Activate"><arg type="i" direction="in"/><arg type="i" direction="in"/></method>
<method name="SecondaryActivate"><arg type="i" direction="in"/><arg type="i" direction="in"/></method>
<method name="ContextMenu"><arg type="i" direction="in"/><arg type="i" direction="in"/></method>
<method name="Scroll"><arg type="i" direction="in"/><arg type="s" direction="in"/></method>
</interface></node>"""
MENU = """<node><interface name="com.canonical.dbusmenu">
<property name="Version" type="u" access="read"/><property name="Status" type="s" access="read"/>
<method name="GetLayout"><arg type="i" direction="in"/><arg type="i" direction="in"/><arg type="as" direction="in"/>
<arg type="u" direction="out"/><arg type="(ia{sv}av)" direction="out"/></method>
<method name="GetGroupProperties"><arg type="ai" direction="in"/><arg type="as" direction="in"/><arg type="a(ia{sv})" direction="out"/></method>
<method name="GetProperty"><arg type="i" direction="in"/><arg type="s" direction="in"/><arg type="v" direction="out"/></method>
<method name="Event"><arg type="i" direction="in"/><arg type="s" direction="in"/><arg type="v" direction="in"/><arg type="u" direction="in"/></method>
<method name="EventGroup"><arg type="a(isvu)" direction="in"/><arg type="ai" direction="out"/></method>
<method name="AboutToShow"><arg type="i" direction="in"/><arg type="b" direction="out"/></method>
<method name="AboutToShowGroup"><arg type="ai" direction="in"/><arg type="ai" direction="out"/><arg type="ai" direction="out"/></method>
<signal name="LayoutUpdated"><arg type="u"/><arg type="i"/></signal>
</interface></node>"""


def available():
    try:
        bus = Gio.bus_get_sync(Gio.BusType.SESSION, None)
        has = bus.call_sync("org.freedesktop.DBus", "/org/freedesktop/DBus", "org.freedesktop.DBus", "NameHasOwner",
                            GLib.Variant("(s)", (WATCHER,)), None, Gio.DBusCallFlags.NONE, 2000, None)
        return has.unpack()[0]
    except GLib.Error:
        return False


def _later(fn):
    threading.Thread(target=fn, daemon=True).start()


class Tray:
    def __init__(self, look, on_open, on_update, on_quit):
        self.look, self.on_open, self.on_update, self.on_quit = look, on_open, on_update, on_quit
        self.icon = None        # Nummern der angemeldeten D-Bus-Objekte
        self.text, self.busy, self.rev = "", False, 1

    def show(self, _form):
        if not available():
            raise OSError("Der Desktop zeigt keine Symbole")
        ui(self._show)

    def _show(self):
        if self.icon:
            return
        bus = self.bus = Gio.bus_get_sync(Gio.BusType.SESSION, None)
        self.icon = [bus.register_object(path, Gio.DBusNodeInfo.new_for_xml(xml).interfaces[0], call, get, None)
                     for path, xml, call, get in ((ITEM_PATH, ITEM, self._item, self._item_get), (MENU_PATH, MENU, self._menu, self._menu_get))]
        self._register()
        # Startet die Leiste neu, meldet sich das Symbol wieder an
        self.watch = Gio.bus_watch_name_on_connection(bus, WATCHER, Gio.BusNameWatcherFlags.NONE,
                                                      lambda *_: self._register(), None)

    def _register(self):
        if self.icon:
            self.bus.call(WATCHER, "/StatusNotifierWatcher", WATCHER, "RegisterStatusNotifierItem",
                          GLib.Variant("(s)", (self.bus.get_unique_name(),)), None, Gio.DBusCallFlags.NONE, 5000, None, None)

    def hide(self, _form):
        def drop():
            ids, self.icon = self.icon, None
            if ids:
                Gio.bus_unwatch_name(self.watch)
                for i in ids:
                    self.bus.unregister_object(i)
                # Erst wenn die Verbindung einen neuen Namen hat, vergisst die Leiste das Symbol. Darum abmelden.
                self.bus.emit_signal(None, ITEM_PATH, "org.kde.StatusNotifierItem", "NewStatus", GLib.Variant("(s)", ("Passive",)))
        ui(drop)

    def say(self, text, busy=False):
        def put():
            self.text, self.busy, self.rev = text, busy, self.rev + 1
            if self.icon:
                self.bus.emit_signal(None, MENU_PATH, "com.canonical.dbusmenu", "LayoutUpdated", GLib.Variant("(ui)", (self.rev, 0)))
        ui(put, wait=False)

    def _entries(self):
        look = self.look()
        return {1: (look["open"], True), 2: (self.text or look["update"], not self.busy), 3: (look["quit"], True)}

    def _props(self, i):
        if i == 0:
            return {"children-display": GLib.Variant("s", "submenu")}
        label, on = self._entries().get(i, ("", False))
        return {"label": GLib.Variant("s", label.replace("_", "__")), "enabled": GLib.Variant("b", on), "visible": GLib.Variant("b", True)}

    def _item(self, _bus, _sender, _path, _iface, method, _args, call):
        if method in ("Activate", "SecondaryActivate"):
            _later(self.on_open)
        call.return_value(None)

    def _item_get(self, _bus, _sender, _path, _iface, name):
        return {"Category": GLib.Variant("s", "Communications"), "Id": GLib.Variant("s", "multichat"), "Title": GLib.Variant("s", "MultiChat"),
                "Status": GLib.Variant("s", "Active"), "IconName": GLib.Variant("s", APP), "ItemIsMenu": GLib.Variant("b", False),
                "Menu": GLib.Variant("o", MENU_PATH)}[name]

    def _menu_get(self, _bus, _sender, _path, _iface, name):
        return {"Version": GLib.Variant("u", 3), "Status": GLib.Variant("s", "normal")}[name]

    def _click(self, i, kind):
        if kind != "clicked":
            return
        if i == 2:
            self.say(self.look()["wait"], True)
            _later(lambda: self.on_update(self.say))
        elif i in (1, 3):
            _later(self.on_open if i == 1 else self.on_quit)

    def _menu(self, _bus, _sender, _path, _iface, method, args, call):
        a = args.unpack()
        if method == "GetLayout":
            kids = [] if a[0] else [GLib.Variant("(ia{sv}av)", (i, self._props(i), [])) for i in (1, 2, 3)]
            out = GLib.Variant("(u(ia{sv}av))", (self.rev, (a[0], self._props(a[0]), kids)))
        elif method == "GetGroupProperties":
            out = GLib.Variant("(a(ia{sv}))", ([(i, self._props(i)) for i in (a[0] or [0, 1, 2, 3])],))
        elif method == "GetProperty":
            out = GLib.Variant("(v)", (self._props(a[0]).get(a[1], GLib.Variant("s", "")),))
        elif method == "Event":
            self._click(a[0], a[1])
            out = None
        elif method == "EventGroup":
            for i, kind, _data, _time in a[0]:
                self._click(i, kind)
            out = GLib.Variant("(ai)", ([],))
        elif method == "AboutToShow":
            out = GLib.Variant("(b)", (False,))
        else:
            out = GLib.Variant("(aiai)", ([], []))
        call.return_value(out)
