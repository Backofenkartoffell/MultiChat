#!/bin/sh
# Baut dist/MultiChat-<Version>-mac-<apple|intel>.zip. Laeuft nur auf einem Mac.
# Braucht: python3 -m pip install pyinstaller pywebview pillow
set -e
cd "$(dirname "$0")/.."
V=$(sed -n 's/^VERSION = "\(.*\)"/\1/p' version.py)
ART=$([ "$(uname -m)" = arm64 ] && echo apple || echo intel)
rm -rf build/mac dist/MultiChat.app; mkdir -p build/mac dist
cp server.py sprache.py tiktok.py youtube.py version.py build/mac/
cp mac/ablage.py mac/fenster.py mac/installer.py mac/obs.py mac/start.py mac/symbol.py build/mac/
cp -R web build/mac/web
# MC_TEST=1: Testfassung mit Testmodus und Bericht
if [ "$MC_TEST" = 1 ]; then cp testfassung/testmodus.py build/mac/; cp testfassung/test.js build/mac/web/; fi
python3 mac/symbolbild.py build/mac/MultiChat.iconset
iconutil -c icns build/mac/MultiChat.iconset -o build/mac/MultiChat.icns
MC_VERSION="$V" python3 -m PyInstaller --noconfirm --log-level WARN --workpath build/mac/work --distpath dist mac/multichat.spec
# Ohne Entwicklerkonto nur eine leere Signatur. Apple-Chips starten sonst gar nichts.
codesign --force --deep --sign - dist/MultiChat.app
codesign --verify --deep dist/MultiChat.app
rm -f dist/MultiChat-*-mac-$ART.zip
ditto -c -k --keepParent dist/MultiChat.app "dist/MultiChat-$V-mac-$ART.zip"
# Zum Verschicken kleiner gepackt, Discord nimmt ohne Nitro nur 10 MB
if [ "$MC_TEST" = 1 ]; then
  COPYFILE_DISABLE=1 tar -cf build/mac/app.tar -C dist MultiChat.app
  python3 -c "import lzma,sys; open(sys.argv[2],'wb').write(lzma.compress(open(sys.argv[1],'rb').read(), preset=9 | lzma.PRESET_EXTREME))" build/mac/app.tar "dist/MultiChat-Test-$ART.tar.xz"
fi
ls -la dist
