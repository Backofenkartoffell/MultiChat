"""OBS-Plugin unter Linux: kommt als eigener Schritt."""
import os


def version():
    return ""


def fits(_version):
    return False


def installed():
    return False


def current():
    return False


def install():
    raise OSError("OBS")


remove = install


def alive(pid):
    return bool(pid) and os.path.exists(f"/proc/{pid}")
