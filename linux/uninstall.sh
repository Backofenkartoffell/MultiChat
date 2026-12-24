#!/bin/sh
# Entfernt MultiChat aus ~/.local. Einstellungen und Anmeldungen bleiben.
# Removes MultiChat from ~/.local. Settings and sign-ins are kept.
set -eu
T="${PREFIX:-${HOME:?}/.local}"
ID=io.github.backofenkartoffell.MultiChat
APP="${T:?}/share/multichat"

# Nur anfassen, was wirklich MultiChat ist
if [ ! -f "$APP/start.py" ] || [ ! -f "$APP/paket" ]; then
  echo "MultiChat ist hier nicht installiert / not installed here: $T"
  exit 1
fi

for f in server sprache tiktok youtube version ablage fenster installer milchglas obs start symbol; do
  rm -f "${APP:?}/${f:?}.py"
done
rm -f "${APP:?}/paket"
rm -f "${APP:?}/web/app.js" "${APP:?}/web/en.json" "${APP:?}/web/index.html" "${APP:?}/web/style.css"
rm -f "${APP:?}/webview/__init__.py" "${APP:?}/webview/errors.py"
rm -f "${T:?}/bin/multichat"
rm -f "${T:?}/share/applications/${ID:?}.desktop"
rm -f "${T:?}/share/icons/hicolor/scalable/apps/${ID:?}.svg"
rm -f "${T:?}/share/metainfo/${ID:?}.metainfo.xml"
# Leere Ordner; in share/multichat koennen noch deine Daten liegen, dann bleibt er
rmdir "$APP/web" "$APP/webview" 2>/dev/null || true

echo "MultiChat ist entfernt / removed."
echo "Einstellungen / settings: ${XDG_DATA_HOME:-$HOME/.local/share}/multichat"
