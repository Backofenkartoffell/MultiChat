"""Startet MultiChat aus build/mac einmal wirklich und prueft Fenster, Seite, Speichern und Beenden.

  python3 mac/test.py build/mac bild.png
"""
import faulthandler
import os
import subprocess
import sys
import threading
import time

faulthandler.enable(file=sys.__stderr__)
faulthandler.dump_traceback_later(230, exit=True, file=sys.__stderr__)
start = time.time()
sys.dont_write_bytecode = True
sys.path.insert(0, sys.argv[1])
import server  # noqa: E402
server.store.cfg["test_auto"] = {"stage": "done", "saved": True, "results": [], "problems": [], "log": []}  # der automatische Test kommt erst in der fertigen App dran
print(f"Server geladen nach {time.time() - start:.1f} s", flush=True)
import webview  # noqa: E402
print(f"Fensterbaukasten geladen nach {time.time() - start:.1f} s", flush=True)
import fenster  # noqa: E402
import installer  # noqa: E402

failed = []


def check(name, ok, info=""):
    print("ok    " if ok else "FEHLER", name, info, flush=True)
    if not ok:
        failed.append(name)


def scene():
    for i in range(240):
        if server.window:
            break
        if i in (30, 100, 180):  # woran haengt es?
            faulthandler.dump_traceback(file=sys.__stderr__, all_threads=True)
        time.sleep(0.5)
    check("Fenster geht auf", bool(server.window), f"nach {time.time() - start:.0f} s")
    if not server.window:
        return
    js, ready = server.window.evaluate_js, False
    for _ in range(80):
        time.sleep(0.5)
        try:
            ready = js("typeof state !== 'undefined' && !!state.version")
        except Exception as e:
            if _ % 10 == 0:
                print("wartet:", repr(e)[:150], flush=True)
        if ready:
            break
    check("Seite laedt", ready)
    if not ready:
        return
    check("Browser", True, js("navigator.userAgent"))
    check("Tour beim ersten Start", js("$('tour').open"))
    check("ohne eigene Titelleiste", js("$('titlebar').hidden && document.body.classList.contains('darwin')"))
    server.post_config({"tour": False, "lang": "de", "stats": True, "streamers": [
        {"id": "", "name": "Test", "twitch": "twitch", "kick": "", "youtube": "", "tiktok": ""}]})
    time.sleep(4)
    check("Daten im Schluesselbund", server.ablage.SAFE and server.DATA.exists(), str(server.DATA))
    check("wieder lesbar", server.Store(server.DATA).cfg.get("lang") == "de")
    check("Dateirechte", server.DATA.stat().st_mode & 0o077 == 0, oct(server.DATA.stat().st_mode))
    check("Tour zu, Streamer da", js("!$('tour').open && document.querySelectorAll('.conn:not(#stats)').length === 1"))
    mb, cpu = fenster.usage()
    check("Auslastung", mb > 60 and cpu > 0, f"{mb:.0f} MB, {cpu:.1f} s, {len(fenster._web_processes())} WebKit-Prozesse")
    codecs = js("['video/mp4; codecs=\"avc1.64001f,mp4a.40.2\"'].map((t) => (window.MediaSource || window.ManagedMediaSource).isTypeSupported(t)).join()")
    check("Video H.264", codecs == "true", codecs)
    for text in ("CSS.supports('selector(:has(a))')", "'popover' in HTMLElement.prototype", "CSS.supports('width', 'round(1.5px, 1px)')", "!!document.startViewTransition"):
        check("Browser kann " + text, True, str(js(text)))
    js("window.fehler='';addEventListener('error',e=>{window.fehler+=(e.message||e.target.src)+' '},true);1")
    js("(()=>{for(let i=0;i<30;i++)push({room:rooms.twitch,id:'t'+i,userId:'u',name:'nutzer'+i,badges:i%5?[]:['Mod'],color:'',text:'x',parts:['Hallo vom Mac, Nachricht '+i],time:Date.now()});return 1})()")
    time.sleep(1.5)
    check("Chat folgt", js("messages.length >= 30 && atBottom()"), str(js("log.scrollHeight-log.scrollTop-log.clientHeight")))
    subprocess.run(["screencapture", "-x", sys.argv[2]])
    server.post_config({"theme": "light", "streamers": [{"id": "", "name": "Test", "twitch": "twitch", "kick": "xqc", "youtube": "", "tiktok": ""}]})
    js("refresh();1")
    time.sleep(3)
    subprocess.run(["screencapture", "-x", sys.argv[2].replace(".png", "-hell.png")])
    server.post_config({"theme": "oled"})
    js("refresh();1")
    time.sleep(1.5)
    js("openOptions($('filter'));1")
    time.sleep(0.8)
    subprocess.run(["screencapture", "-x", sys.argv[2].replace(".png", "-liste.png")])
    js("closeOptions();openSetup('general')")
    time.sleep(1)
    check("OBS ausgeblendet", js("getComputedStyle(document.querySelector('[data-tab=obs]')).display === 'none'"))
    subprocess.run(["screencapture", "-x", sys.argv[2].replace(".png", "-2.png")])
    errors = js("window.fehler || ''")
    check("keine Fehler", not errors, str(errors))


def run():
    try:
        scene()
    except Exception as e:
        check("Ablauf", False, repr(e))
    if not server.window:
        os._exit(1)
    server.quitting = True
    server.window.destroy()
    time.sleep(10)
    check("Beenden", False, "haengt")
    os._exit(1)


threading.Thread(target=run, daemon=True).start()
server.main()
check("Beenden", True, installer.ASSET)
sys.stdout.flush()
os._exit(1 if failed else 0)
