"""Wo die Daten liegen und wie sie geschuetzt werden (Linux).

Der Inhalt liegt im Schluesselbund des Systems. In der Flatpak-Sandbox legt libsecret ihn
verschluesselt im Ordner der App ab, der Schluessel dazu kommt vom Schluesselbund des Nutzers.
Gibt es keinen Schluesselbund, bleibt nur eine Datei, die ausser dem Nutzer niemand lesen darf.
"""
import base64
import os
from pathlib import Path

import gi

gi.require_version("Secret", "1")
from gi.repository import GLib, Secret  # noqa: E402

SAFE = True
MARK = "schluesselbund"
SCHEMA = Secret.Schema.new("io.github.backofenkartoffell.MultiChat", Secret.SchemaFlags.NONE,
                           {"art": Secret.SchemaAttributeType.STRING})
KEY = {"art": "daten"}


class Unavailable(Exception):
    """Schluesselbund gerade nicht erreichbar. Die Daten sind noch da, also nichts anfassen."""


def folder():
    p = Path(os.environ.get("XDG_DATA_HOME") or Path.home() / ".local/share") / "multichat"
    p.mkdir(parents=True, exist_ok=True, mode=0o700)
    os.umask(0o077)
    return p


def lock(raw):
    global SAFE
    text = base64.b64encode(raw).decode()
    try:
        if Secret.password_store_sync(SCHEMA, KEY, Secret.COLLECTION_DEFAULT, "MultiChat", text, None):
            SAFE = True
            return MARK
    except GLib.Error as e:
        print("Schluesselbund:", e.message)
    SAFE = False
    return "offen:" + text


def unlock(text):
    global SAFE
    if text.startswith("offen:"):
        SAFE = False
        return base64.b64decode(text[6:])
    try:
        found = Secret.password_lookup_sync(SCHEMA, KEY, None)
    except GLib.Error as e:
        raise Unavailable(e.message)
    if found is None:
        raise ValueError("kein Eintrag im Schluesselbund")
    return base64.b64decode(found)
