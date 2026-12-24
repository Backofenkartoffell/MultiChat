"""Wartet, bis der automatische Test der laufenden, fertigen App durch ist (samt Neustart), und zeigt das Ergebnis (fuer mac.yml)."""
import json
import subprocess
import sys
import time
import urllib.request

end, shots, auto, done = time.time() + 300, 0, {}, False
while time.time() < end:
    time.sleep(3)
    try:
        with urllib.request.urlopen("http://localhost:8765/api/test", timeout=10) as r:
            auto = json.load(r)["auto"]
    except (OSError, ValueError):  # startet gerade neu
        continue
    if time.time() - end + 300 > shots * 25 and shots < 8:
        shots += 1
        subprocess.run(["screencapture", "-x", f"{sys.argv[1]}-auto{shots}.png"])
    if auto.get("stage") == "done":
        done = True
        break
time.sleep(4)
subprocess.run(["screencapture", "-x", f"{sys.argv[1]}-auto-ende.png"])
sign = {"ok": "ok    ", "nein": "FEHLER", "weg": "--    "}
for state, name, info in auto.get("results", []):
    print(sign[state], "Auto:", name, "|", info)
for line in auto.get("problems", []):
    print("Seite:", line)
for line in auto.get("log", []):
    print("Programm:", line)
bad = [x[1] for x in auto.get("results", []) if x[0] == "nein"]
if not done:
    bad.append(f"nicht fertig geworden, Stand: {auto.get('stage')}")
print("Auto fertig:", len(auto.get("results", [])), "Punkte, Fehler:", bad)
sys.exit(bool(bad))
