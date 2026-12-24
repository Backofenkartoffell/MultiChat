#!/bin/sh
# Installiert MultiChat nur fuer dich nach ~/.local, ohne Administratorrechte.
# Installs MultiChat for your user only into ~/.local, no root needed.
set -eu
cd "$(dirname "$0")"
T="${PREFIX:-${HOME:?}/.local}"

if ! python3 - 2>/dev/null <<'P'
import sys
import gi
for name, version in (("Gtk", "3.0"), ("WebKit2", "4.1"), ("Secret", "1")):
    gi.require_version(name, version)
sys.exit(sys.version_info < (3, 10))
P
then
  cat <<'H'

Es fehlen noch Systempakete / some system packages are missing:

  Debian, Ubuntu, Mint:
    sudo apt install python3-gi gir1.2-gtk-3.0 gir1.2-webkit2-4.1 gir1.2-secret-1 gstreamer1.0-libav gstreamer1.0-plugins-good gstreamer1.0-plugins-bad
  Fedora:
    sudo dnf install python3-gobject gtk3 webkit2gtk4.1 libsecret gstreamer1-plugins-good gstreamer1-plugins-bad-free gstreamer1-plugin-openh264
  Arch, Manjaro:
    sudo pacman -S --needed python-gobject gtk3 webkit2gtk-4.1 libsecret gst-libav gst-plugins-good gst-plugins-bad
  openSUSE:
    sudo zypper install python3-gobject typelib-1_0-Gtk-3_0 typelib-1_0-WebKit2-4_1 typelib-1_0-Secret-1 gstreamer-plugins-good gstreamer-plugins-bad

Danach ./install.sh noch einmal starten / then run ./install.sh again.
H
  exit 1
fi

mkdir -p "$T"
cp -R dateien/. "$T/"
D="$T/share/applications/io.github.backofenkartoffell.MultiChat.desktop"
sed -i "s#^Exec=.*#Exec=\"$T/bin/multichat\"#" "$D"
update-desktop-database "$T/share/applications" 2>/dev/null || true
gtk-update-icon-cache -q "$T/share/icons/hicolor" 2>/dev/null || true
echo "Fertig / done: $T/bin/multichat"
