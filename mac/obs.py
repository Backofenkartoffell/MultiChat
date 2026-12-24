"""OBS-Plugin: gibt es nur unter Windows."""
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
    try:
        os.kill(pid, 0)
    except OSError:
        return False
    return bool(pid)
