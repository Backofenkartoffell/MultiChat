"""Prueft an der laufenden, fertigen App, ob sie sichere Verbindungen nach draussen aufbauen kann (fuer mac.yml)."""
import json
import sys
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor


def ask(path):
    for _ in range(3):  # die Dienste antworten nicht immer beim ersten Mal
        try:
            with urllib.request.urlopen("http://localhost:8765" + path, timeout=40) as r:
                return json.load(r), ""
        except urllib.error.HTTPError as e:
            error = e.read().decode("utf-8", "replace")[:300]
        except Exception as e:
            error = repr(e)
    return None, error


tests = {**{f"Emotes {n}": (f"/api/extra?from={n}&twitch=&kick=", lambda d: len(d["global"]) > 0) for n in ("7tv", "bttv", "ffz")},
         "Kick": ("/api/kick/channel?slug=kick", lambda d: bool(d["socket"])),
         "Update-Suche": ("/api/update", lambda d: "error" not in d)}
bad = 0
with ThreadPoolExecutor(5) as pool:
    for (name, (_, good)), (data, error) in zip(tests.items(), pool.map(lambda t: ask(t[0]), tests.values())):
        fine = data is not None and good(data)
        bad += not fine
        print("ok    " if fine else "FEHLER", "Netz:", name, "" if fine else error or str(data)[:200])
sys.exit(bool(bad))
