#!/usr/bin/env python3
"""Baut die Linux-Pakete aus dem Quellcode. Laeuft auf jedem System, auch unter Windows.

  python linux/pakete.py                      dist/multichat_<Version>_all.deb und dist/MultiChat-<Version>-linux.tar.gz
  python linux/pakete.py baum <Ordner> <Art>  nur den Dateibaum (fuer bauen.sh und multichat.spec)
"""
import datetime
import gzip
import hashlib
import io
import re
import sys
import tarfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
APP = "io.github.backofenkartoffell.MultiChat"
VERSION = re.search(r'VERSION = "(.+?)"', (ROOT / "version.py").read_text("utf-8")).group(1)
SHARED = ("server.py", "sprache.py", "tiktok.py", "youtube.py", "version.py",
          "web/app.js", "web/en.json", "web/index.html", "web/insults.txt", "web/style.css")
LINUX = ("ablage.py", "fenster.py", "installer.py", "milchglas.py", "obs.py", "start.py", "symbol.py", "webview/__init__.py", "webview/errors.py")
DEPENDS = ("python3 (>= 3.10), python3-gi, gir1.2-gtk-3.0, gir1.2-webkit2-4.1, gir1.2-secret-1, "
           "gstreamer1.0-plugins-good, gstreamer1.0-plugins-bad, gstreamer1.0-libav")
CONTROL = """Package: multichat
Version: {version}
Section: net
Priority: optional
Architecture: all
Maintainer: Backofenkartoffell <225600480+Backofenkartoffell@users.noreply.github.com>
Installed-Size: {size}
Depends: {depends}
Recommends: gnome-keyring | kwalletmanager, pkexec | policykit-1
Homepage: https://github.com/Backofenkartoffell/MultiChat
Description: Twitch, Kick, YouTube and TikTok chat in one window
 Shows the chats of a streamer in one window and lets you write and
 moderate on Twitch, Kick and YouTube.
"""
WHEN = int(datetime.datetime.now().timestamp())


def text(path):
    """Immer mit Linux-Zeilenenden, auch wenn das Repo unter Windows liegt."""
    return (ROOT / path).read_bytes().replace(b"\r\n", b"\n")


def tree(kind):
    """Relativer Pfad -> (Inhalt, Rechte), unterhalb von /usr, /app oder ~/.local."""
    out = {f"share/multichat/{n}": (text(n), 0o644) for n in SHARED}
    out.update({f"share/multichat/{n}": (text(f"linux/{n}"), 0o644) for n in LINUX})
    out["share/multichat/paket"] = (kind.encode() + b"\n", 0o644)
    out["bin/multichat"] = (text("linux/multichat"), 0o755)
    out[f"share/applications/{APP}.desktop"] = (text(f"linux/{APP}.desktop"), 0o644)
    out[f"share/icons/hicolor/scalable/apps/{APP}.svg"] = (text("docs/logo.svg"), 0o644)
    info = text(f"linux/{APP}.metainfo.xml").decode()
    info = info.replace("@VERSION@", VERSION).replace("@DATUM@", str(datetime.date.today()))
    out[f"share/metainfo/{APP}.metainfo.xml"] = (info.encode(), 0o644)
    return out


def entry(name, mode, size=0, folder=False):
    t = tarfile.TarInfo(name)
    t.type = tarfile.DIRTYPE if folder else tarfile.REGTYPE
    t.size, t.mode, t.mtime, t.uname, t.gname = size, mode, WHEN, "root", "root"
    return t


def pack(files, prefix):
    """tar.gz im Speicher, mit Ordnern und Besitzer root."""
    raw, seen = io.BytesIO(), set()
    with tarfile.open(fileobj=raw, mode="w", format=tarfile.GNU_FORMAT) as t:
        for name, (data, mode) in sorted(files.items()):
            parts = (prefix + name).split("/")
            for i in range(1, len(parts)):
                folder = "/".join(parts[:i])
                if folder not in seen:
                    seen.add(folder)
                    t.addfile(entry(folder + "/", 0o755, folder=True))
            t.addfile(entry(prefix + name, mode, len(data)), io.BytesIO(data))
    return gzip.compress(raw.getvalue(), mtime=WHEN)


def deb():
    files = tree("deb")
    sums = "".join(f"{hashlib.md5(d).hexdigest()}  usr/{n}\n" for n, (d, _) in sorted(files.items()))
    control = CONTROL.format(version=VERSION, depends=DEPENDS, size=sum(len(d) for d, _ in files.values()) // 1024 + 1)
    parts = (("debian-binary", b"2.0\n"),
             ("control.tar.gz", pack({"control": (control.encode(), 0o644), "md5sums": (sums.encode(), 0o644)}, "./")),
             ("data.tar.gz", pack(files, "./usr/")))
    out = b"!<arch>\n"
    for name, data in parts:
        head = f"{name:<16}{WHEN:<12}{0:<6}{0:<6}{'100644':<8}{len(data):<10}`\n"
        out += head.encode() + data + (b"\n" if len(data) % 2 else b"")
    return f"multichat_{VERSION}_all.deb", out


def tar():
    files = {f"dateien/{n}": v for n, v in tree("tar").items()}
    for name, mode in (("install.sh", 0o755), ("uninstall.sh", 0o755), ("README.txt", 0o644)):
        files[name] = (text(f"linux/{name}"), mode)
    return f"MultiChat-{VERSION}-linux.tar.gz", pack(files, f"MultiChat-{VERSION}/")


if __name__ == "__main__":
    if sys.argv[1:2] == ["baum"]:
        for rel, (content, rights) in tree(sys.argv[3]).items():
            target = Path(sys.argv[2]) / rel
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_bytes(content)
            target.chmod(rights)
    else:
        (ROOT / "dist").mkdir(exist_ok=True)
        for filename, content in (deb(), tar()):
            (ROOT / "dist" / filename).write_bytes(content)
            print(filename, len(content) // 1024, "KB", hashlib.sha256(content).hexdigest())
