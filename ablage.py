"""Wo die Daten liegen und wie sie verschluesselt werden (Windows). Das Gegenstueck fuer Linux ist linux/ablage.py."""
import base64
import ctypes
import sys
from pathlib import Path

from sprache import tr

SAFE = True


def folder():
    """Neben der EXE, im Quellcode neben server.py."""
    return (Path(sys.executable) if getattr(sys, "frozen", False) else Path(__file__)).resolve().parent


class _Blob(ctypes.Structure):
    _fields_ = [("size", ctypes.c_uint32), ("data", ctypes.c_void_p)]


def _dpapi(name, raw):
    """Windows DPAPI, an das Benutzerkonto gebunden."""
    buf = ctypes.create_string_buffer(raw, len(raw))
    src, out = _Blob(len(raw), ctypes.cast(buf, ctypes.c_void_p)), _Blob()
    if not getattr(ctypes.windll.crypt32, name)(
            ctypes.byref(src), None, None, None, None, 1, ctypes.byref(out)):
        raise OSError(tr("Windows konnte die Zugangsdaten nicht ver- oder entschlüsseln"))
    try:
        return ctypes.string_at(out.data, out.size)
    finally:
        ctypes.windll.kernel32.LocalFree(ctypes.c_void_p(out.data))


def lock(raw):
    return base64.b64encode(_dpapi("CryptProtectData", raw)).decode()


def unlock(text):
    return _dpapi("CryptUnprotectData", base64.b64decode(text))
