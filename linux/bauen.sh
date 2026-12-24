#!/bin/sh
# Baut MultiChat als Flatpak. Braucht nur flatpak und die Laufzeit org.gnome.Platform//50:
#   flatpak install flathub org.gnome.Platform//50
# Aufruf: linux/bauen.sh [Ordner fuer das Flatpak-Repo]
# GNOME 50 mit Absicht: WebKit aus der Laufzeit 51 haengt auf Prozessoren von etwa 2011.
set -e
cd "$(dirname "$0")/.."
ID=io.github.backofenkartoffell.MultiChat
REPO="${1:-dist/flatpak-repo}"
OUT=build/flatpak
VERSION=$(sed -n 's/^VERSION = "\(.*\)"/\1/p' version.py)
rm -rf "$OUT"; mkdir -p build "$REPO"
flatpak build-init "$OUT" $ID org.gnome.Platform//50 org.gnome.Platform//50 stable
python3 linux/pakete.py baum "$OUT/files" flatpak
flatpak build-finish "$OUT" --command=multichat --share=network --share=ipc --socket=wayland --socket=fallback-x11 \
  --socket=pulseaudio --device=dri --talk-name=org.kde.StatusNotifierWatcher
flatpak build-export ${GPG_KEY:+--gpg-sign=$GPG_KEY} -s "MultiChat $VERSION" "$REPO" "$OUT" stable
echo "MultiChat $VERSION liegt in $REPO"
