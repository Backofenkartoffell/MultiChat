"""OBS-Plugin (Dock) installieren, erneuern und entfernen. Quelltext des Plugins: Repo MultiChat-OBS-Tools."""
import ctypes
import hashlib
import os
import shutil
import sys
import time
from ctypes import wintypes
from pathlib import Path

from sprache import tr

MIN_MAJOR = 32
SOURCE = Path(getattr(sys, "_MEIPASS", Path(__file__).resolve().parent)) / "obs"
# Hier sucht OBS Plugins fuer alle Installationsarten. Schreiben geht dort ohne Administratorrechte.
TARGET = Path(os.environ.get("ProgramData", r"C:\ProgramData")) / "obs-studio" / "plugins" / "multichat-obs"
FILES = {"multichat-obs.dll": TARGET / "bin" / "64bit" / "multichat-obs.dll", "start.html": TARGET / "data" / "start.html"}
# Designs findet OBS nur in seinem eigenen Einstellungsordner
DESIGNS = [f"MultiChat_{n}.obt" for n in ("Dark", "Light", "OLED")]
if os.environ.get("APPDATA"):
    FILES |= {n: Path(os.environ["APPDATA"]) / "obs-studio" / "themes" / n for n in DESIGNS}


def _exe():
    import winreg
    places = []
    for view in (winreg.KEY_WOW64_64KEY, winreg.KEY_WOW64_32KEY):
        try:
            with winreg.OpenKey(winreg.HKEY_LOCAL_MACHINE, r"SOFTWARE\OBS Studio", 0, winreg.KEY_READ | view) as k:
                places.append(winreg.QueryValueEx(k, "")[0])
        except OSError:
            pass
    places += [Path(os.environ.get("ProgramFiles", r"C:\Program Files")) / "obs-studio",
               Path(os.environ.get("ProgramFiles(x86)", r"C:\Program Files (x86)")) / "Steam/steamapps/common/OBS Studio"]
    for p in places:
        exe = Path(p) / "bin" / "64bit" / "obs64.exe"
        if exe.is_file():
            return exe
    return None


def version():
    """Version des installierten OBS als Text, leer wenn keins da ist."""
    exe = _exe()
    if not exe:
        return ""
    dll = ctypes.WinDLL("version")
    size = dll.GetFileVersionInfoSizeW(str(exe), None)
    data, value, length = ctypes.create_string_buffer(size or 1), ctypes.c_void_p(), wintypes.UINT()
    if not size or not dll.GetFileVersionInfoW(str(exe), 0, size, data):
        return "?"
    dll.VerQueryValueW.argtypes = [ctypes.c_void_p, wintypes.LPCWSTR, ctypes.c_void_p, ctypes.c_void_p]
    if not dll.VerQueryValueW(data, "\\", ctypes.byref(value), ctypes.byref(length)):
        return "?"
    hi, lo = ctypes.cast(value, ctypes.POINTER(wintypes.DWORD * 4))[0][2:4]
    return f"{hi >> 16}.{hi & 0xFFFF}.{lo >> 16}"


def fits(v):
    return v.split(".")[0].isdigit() and int(v.split(".")[0]) >= MIN_MAJOR


def installed():
    return FILES["multichat-obs.dll"].is_file()


def current():
    def digest(p):
        return hashlib.sha256(p.read_bytes()).digest() if p.is_file() else None
    return all(digest(p) == digest(SOURCE / name) for name, p in FILES.items())


def check():
    v = version()
    if not v:
        raise OSError(tr("OBS wurde auf diesem PC nicht gefunden."))
    if not fits(v):
        raise OSError(tr("Dein OBS ist Version {0}, das Plugin braucht mindestens Version {1}. Bitte zuerst OBS aktualisieren.", v, MIN_MAJOR))


def install():
    check()
    for name, target in FILES.items():
        target.parent.mkdir(parents=True, exist_ok=True)
        fresh = target.with_name(target.name + ".neu")
        shutil.copyfile(SOURCE / name, fresh)
        try:
            os.replace(fresh, target)
        except PermissionError:  # OBS laeuft: die benutzte Datei laesst sich umbenennen, aber nicht ersetzen
            os.replace(target, target.with_name(f"{target.name}.{int(time.time())}.alt"))
            os.replace(fresh, target)
    _tidy()


def _tidy():
    for old in TARGET.glob("bin/64bit/*.alt"):
        try:
            old.unlink()
        except OSError:
            pass  # noch von OBS benutzt, naechstes Mal


def remove():
    if not TARGET.is_dir():
        return
    dll = FILES["multichat-obs.dll"]
    if dll.is_file():
        try:
            dll.unlink()
        except PermissionError:
            os.replace(dll, dll.with_name(f"{dll.name}.{int(time.time())}.alt"))
    _tidy()
    for name in ("start.html", *DESIGNS):
        if name in FILES:
            FILES[name].unlink(missing_ok=True)
    (TARGET / "bin" / "64bit" / "gezeigt").unlink(missing_ok=True)
    for d in ("bin/64bit", "bin", "data", "."):
        try:
            (TARGET / d).rmdir()  # nur leere Ordner
        except OSError:
            pass


def alive(pid):
    """Laeuft der OBS-Prozess noch?"""
    if not pid:
        return False
    k = ctypes.WinDLL("kernel32")
    k.OpenProcess.restype, k.WaitForSingleObject.argtypes = ctypes.c_void_p, [ctypes.c_void_p, ctypes.c_uint32]
    k.CloseHandle.argtypes = [ctypes.c_void_p]
    h = k.OpenProcess(0x100000, False, pid)
    if not h:
        return False
    running = k.WaitForSingleObject(h, 0) == 0x102
    k.CloseHandle(h)
    return running
