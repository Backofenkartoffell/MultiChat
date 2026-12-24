# PyInstaller-Beschreibung fuer MultiChat.app, benutzt von bauen.sh
import os
src = os.path.join(os.path.dirname(SPECPATH), "build", "mac")
a = Analysis([os.path.join(src, "start.py")], pathex=[src], datas=[(os.path.join(src, "web"), "web")],
             hiddenimports=["Security", "WebKit", "webview.platforms.cocoa"], excludes=["tkinter", "PIL"])
exe = EXE(PYZ(a.pure), a.scripts, [], exclude_binaries=True, name="MultiChat", console=False)
app = BUNDLE(COLLECT(exe, a.binaries, a.datas, name="MultiChat"), name="MultiChat.app", icon=os.path.join(src, "MultiChat.icns"),
             bundle_identifier="io.github.backofenkartoffell.MultiChat", version=os.environ["MC_VERSION"],
             info_plist={"NSLocalNetworkUsageDescription": "MultiChat selbst braucht das nicht, du kannst es ablehnen. / MultiChat itself does not need this, you can decline.",
                         "NSHighResolutionCapable": True, "LSMinimumSystemVersion": "12.0", "LSApplicationCategoryType": "public.app-category.social-networking",
                         # Das Fenster zeigt eine Seite vom eigenen Rechner, die laeuft ohne https
                         "NSAppTransportSecurity": {"NSAllowsLocalNetworking": True}})
