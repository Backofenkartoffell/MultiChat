"""Wo die Daten liegen und wie sie geschuetzt werden (macOS).

Der Inhalt liegt im Schluesselbund des Nutzers. Weil MultiChat nicht signiert ist, fragt macOS nach einem Update
einmal, ob die neue Fassung darauf zugreifen darf.
"""
import base64
import os
from pathlib import Path

import Security

SAFE = True
MARK = "schluesselbund"
WHERE = {Security.kSecClass: Security.kSecClassGenericPassword, Security.kSecAttrService: "MultiChat", Security.kSecAttrAccount: "daten"}
MISSING, DENIED = -25300, (-128, -25293, -25308)  # kein Eintrag; abgelehnt, falsches Passwort, keine Nachfrage moeglich


class Unavailable(Exception):
    """Zugriff auf den Schluesselbund abgelehnt. Die Daten sind noch da, also nichts anfassen."""


def folder():
    p = Path.home() / "Library" / "Application Support" / "MultiChat"
    p.mkdir(parents=True, exist_ok=True, mode=0o700)
    os.umask(0o077)
    return p


def lock(raw):
    global SAFE
    text = base64.b64encode(raw)
    status = Security.SecItemUpdate(WHERE, {Security.kSecValueData: text})
    if status == MISSING:
        found = Security.SecItemAdd({**WHERE, Security.kSecValueData: text}, None)
        status = found[0] if isinstance(found, tuple) else found
    SAFE = status == 0
    if SAFE:
        return MARK
    print("Schluesselbund:", status)
    return "offen:" + text.decode()


def unlock(text):
    global SAFE
    if text.startswith("offen:"):
        SAFE = False
        return base64.b64decode(text[6:])
    status, data = Security.SecItemCopyMatching({**WHERE, Security.kSecReturnData: True, Security.kSecMatchLimit: Security.kSecMatchLimitOne}, None)
    if status in DENIED:
        raise Unavailable(status)
    if status or data is None:
        raise ValueError(f"kein Eintrag im Schluesselbund ({status})")
    return base64.b64decode(bytes(data))
